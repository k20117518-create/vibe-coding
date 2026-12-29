// In-process, CPU-only inference. The signed APK owns the uncompressed weights.
// A single worker owns each Engine. Cancellation only changes the request ticket.
#include "llama.h"
#include <atomic>
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <memory>
#include <mutex>
#include <string>
#include <vector>
#include <stdexcept>
#include <unistd.h>
#ifdef __ANDROID__
#include <jni.h>
#endif

namespace {
using Clock = std::chrono::steady_clock;
constexpr int window = 2048;
constexpr int batchSize = 128;
using File = std::unique_ptr<FILE, decltype(&fclose)>;
using Model = std::unique_ptr<llama_model, decltype(&llama_model_free)>;
using Context = std::unique_ptr<llama_context, decltype(&llama_free)>;
using Batch = std::unique_ptr<llama_batch_ext, decltype(&llama_batch_ext_free)>;
using Sampler = std::unique_ptr<llama_sampler, decltype(&llama_sampler_free)>;

struct Engine {
    std::atomic<int> ticket{0};
    int current = 0;
    Model model{nullptr,llama_model_free};
    Context ctx{nullptr,llama_free};
    Clock::time_point deadline;
    static bool stopped(void *data) {
        Engine *e=static_cast<Engine*>(data);
        return e->ticket.load()!=e->current || Clock::now()>e->deadline;
    }
    static bool progress(float,void *data) { return !stopped(data); }
    void load(FILE *file, long offset) {
        static std::once_flag once;
        std::call_once(once,[]{
#ifdef __ANDROID__
            llama_log_set([](ggml_log_level,const char*,void*){},nullptr);
#endif
            llama_backend_init();
        });
        if (!file || offset<0 || offset%32!=0 || fseek(file,offset,SEEK_SET)) throw std::runtime_error("asset");
        auto params=llama_model_default_params();
        params.n_gpu_layers=0;
        params.load_mode=LLAMA_LOAD_MODE_MMAP;
        params.use_extra_bufts=false;
        params.progress_callback=progress;
        params.progress_callback_user_data=this;
        model.reset(llama_model_load_from_file_ptr(file,params));
        if (!model) throw std::runtime_error("weights");
        auto c=llama_context_default_params();
        c.n_ctx=window;
        c.n_batch=batchSize;
        c.n_ubatch=batchSize;
        c.n_threads=c.n_threads_batch=std::max(1L,std::min(4L,sysconf(_SC_NPROCESSORS_ONLN)));
        c.abort_callback=stopped;
        c.abort_callback_data=this;
        ctx.reset(llama_init_from_model(model.get(),c));
        if (!ctx) throw std::runtime_error("context");
    }
    std::string translate(FILE *file,long offset,int job,const std::string &prompt,int limit) {
        current=job;
        deadline=Clock::now()+std::chrono::seconds(75);
        if (stopped(this))return {};
        if (!ctx)load(file,offset);
        auto vocab=llama_model_get_vocab(model.get());
        std::vector<llama_token> input(window);
        int used=0;
        // Use the model's own chat template. User content never parses as special tokens.
        auto append=[&](const std::string &text,bool special) {
            int n=llama_tokenize(vocab,text.data(),text.size(),input.data()+used,window-used,false,special);
            if(n<=0)throw std::runtime_error("prompt");
            used+=n;
        };
        append("<｜hy_begin▁of▁sentence｜><｜hy_User｜>",true);
        append(prompt,false);
        append("<｜hy_Assistant｜>",true);
        if(used+limit>window)throw std::runtime_error("length");
        llama_memory_clear(llama_get_memory(ctx.get()),false);
        Batch b(llama_batch_ext_init(ctx.get()),llama_batch_ext_free);
        Sampler sampler(llama_sampler_chain_init(llama_sampler_chain_default_params()),llama_sampler_free);
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_top_k(20));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_penalties(llama_vocab_n_tokens(vocab),64,1.05f,0,0));
        llama_sampler_chain_add(sampler.get(),llama_sampler_init_greedy());
        int pos=0;
        auto decode=[&](const llama_token *tokens,int count){
            if(stopped(this))throw std::runtime_error("stopped");
            llama_batch_ext_clear(b.get());
            for(int j=0;j<count;j++){
                int idx=llama_batch_ext_add_token(b.get(),0,tokens[j]);
                llama_pos p=pos++;
                if(idx<0 || !llama_batch_ext_set_pos(b.get(),idx,&p))throw std::runtime_error("position");
            }
            llama_batch_ext_set_output_logits(b.get(),count-1,true);
            if(llama_process(ctx.get(),LLAMA_PROCESS_TYPE_DECODE,b.get()))throw std::runtime_error("decode");
        };
        while(pos<used)decode(input.data()+pos,std::min(batchSize,used-pos));
        std::string output;
        for(int i=0;i<limit;i++){
            llama_token token=llama_sampler_sample(sampler.get(),ctx.get(),-1);
            if(llama_vocab_is_eog(vocab,token))return output;
            char part[1024];
            int n=llama_token_to_piece(vocab,token,part,sizeof(part),0,false);
            if(n<=0)throw std::runtime_error("text");
            output.append(part,n);
            decode(&token,1);
        }
        return {}; // Never show a truncated translation.
    }
};
}

#ifdef __ANDROID__
extern "C" JNIEXPORT jlong JNICALL Java_cn_liutalk_thai_LocalMT_create(JNIEnv*,jclass) {
    return reinterpret_cast<jlong>(new (std::nothrow) Engine());
}
extern "C" JNIEXPORT void JNICALL Java_cn_liutalk_thai_LocalMT_selectJob(JNIEnv*,jclass,jlong handle,jint job) {
    reinterpret_cast<Engine*>(handle)->ticket.store(job);
}
extern "C" JNIEXPORT void JNICALL Java_cn_liutalk_thai_LocalMT_destroy(JNIEnv*,jclass,jlong handle){
    delete reinterpret_cast<Engine*>(handle);
}
extern "C" JNIEXPORT jbyteArray JNICALL Java_cn_liutalk_thai_LocalMT_generate(
 JNIEnv *env,jclass,jlong handle,jint fd,jlong offset,jint job,jbyteArray bytes,jint limit) {
    try{
        int copy=dup(fd);
        if(copy<0)return nullptr;
        File file(fdopen(copy,"rb"),fclose);
        if(!file){close(copy);return nullptr;}
        std::string prompt(env->GetArrayLength(bytes),' ');
        env->GetByteArrayRegion(bytes,0,prompt.size(),reinterpret_cast<jbyte*>(prompt.data()));
        if(env->ExceptionCheck())return nullptr;
        std::string out=reinterpret_cast<Engine*>(handle)->translate(file.get(),offset,job,prompt,limit);
        if(out.empty())return nullptr;
        auto result=env->NewByteArray(out.size());
        if(result)env->SetByteArrayRegion(result,0,out.size(),reinterpret_cast<const jbyte*>(out.data()));
        return result;
    }catch(...){return nullptr;}
}
#else
#include <iostream>
int main(int argc,char **argv){
    if(argc<2)return 1;
    File f(fopen(argv[1],"rb"),fclose);
    Engine e;
    for(int i=2;i<argc;i++){
        auto start=Clock::now();
        auto out=e.translate(f.get(),0,0,argv[i],384);
        auto ms=std::chrono::duration_cast<std::chrono::milliseconds>(Clock::now()-start).count();
        std::cout<<ms<<" ms  "<<out<<std::endl;
    }
}
#endif
