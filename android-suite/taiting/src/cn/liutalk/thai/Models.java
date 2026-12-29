package cn.liutalk.thai;

import java.io.*;
import java.nio.*;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.*;
import ai.onnxruntime.*;

final class Models implements AutoCloseable {
    interface Files {
        InputStream read(String name) throws IOException;
        ByteBuffer map(String name) throws IOException;
    }

    private final Files files;
    private final OrtEnvironment env = OrtEnvironment.getEnvironment();
    private OrtSession encoder, decoder, voice;
    private final ArrayList<String> pieces = new ArrayList<>();
    private final Map<String,Integer> ids = new HashMap<>();
    private final String symbols;
    private String voiceName;
    private static final String[] COMPONENTS = {"decoder.key","decoder.value","encoder.key","encoder.value"};
    private static final int LAYERS=12;

    Models(Files files) throws IOException {
        this.files=files;
        try (BufferedReader r=reader("pieces.txt")) {
            String line;
            while ((line=r.readLine())!=null) {
                ids.put(line,pieces.size());
                pieces.add(line);
            }
        }
        try (BufferedReader r=reader("vachana.txt")) { symbols=r.readLine(); }
    }

    private BufferedReader reader(String name) throws IOException {
        return new BufferedReader(new InputStreamReader(files.read(name),StandardCharsets.UTF_8));
    }

    private OrtSession open(String name) throws Exception {
        try (OrtSession.SessionOptions options=new OrtSession.SessionOptions()) {
            options.setIntraOpNumThreads(Math.min(4,Runtime.getRuntime().availableProcessors()));
            options.setInterOpNumThreads(1);
            options.addConfigEntry("session.intra_op.allow_spinning","0");
            options.setCPUArenaAllocator(false);
            return env.createSession(files.map(name+".onnx"),options);
        }
    }

    // SentencePiece BPE merges the pair with the best score. Pruning preserves rank order.
    long[] tokenize(String text, boolean thaiSource) {
        ArrayList<Long> sequence=new ArrayList<>();
        sequence.add((long)ids.get(thaiSource?"tha_Thai":"zho_Hans"));
        text=Normalizer.normalize(text,Normalizer.Form.NFKC).trim().replaceAll("[\\s\\u200b]+"," ");
        for (String word:text.split(" ")) {
            ArrayList<String> tokens=new ArrayList<>();
            tokens.add("▁");
            for (int i=0;i<word.length();) {
                int end=i+Character.charCount(word.codePointAt(i));
                tokens.add(word.substring(i,end));
                i=end;
            }
            for (;;) {
                int rank=Integer.MAX_VALUE,index=-1;
                for (int i=0;i+1<tokens.size();i++) {
                    Integer id=ids.get(tokens.get(i)+tokens.get(i+1));
                    if (id!=null && id>=4 && id<rank) {rank=id;index=i;}
                }
                if (index<0) break;
                tokens.set(index,pieces.get(rank));
                tokens.remove(index+1);
            }
            for (String token:tokens) {
                Integer id=ids.get(token);
                if (id!=null) sequence.add((long)id);
                else if (sequence.get(sequence.size()-1)!=3L) sequence.add(3L);
            }
        }
        sequence.add(2L);
        long[] out=new long[sequence.size()];
        for(int i=0;i<out.length;i++) out[i]=sequence.get(i);
        return out;
    }

    private OnnxTensor row(long... input) throws OrtException {
        return OnnxTensor.createTensor(env,LongBuffer.wrap(input),new long[]{1,input.length});
    }

    static void check() throws InterruptedException {
        if(Thread.currentThread().isInterrupted()) throw new InterruptedException();
    }

    private static final int WIDTH=3;

    private static final class Path {
        final String text;
        final int last,prev,parent;
        final double score;
        Path(String text,int last,int prev,int parent,double score) {
            this.text=text; this.last=last; this.prev=prev; this.parent=parent; this.score=score;
        }
    }

    // Gather rows in beam order. The cross-attention cache is shared across all continuations.
    private OnnxTensor gather(OnnxTensor tensor,List<Path> paths) throws OrtException {
        long[] dims=tensor.getInfo().getShape();
        FloatBuffer src=tensor.getFloatBuffer();
        int size=src.remaining()/(int)dims[0];
        FloatBuffer dest=ByteBuffer.allocateDirect(4*size*paths.size()).order(ByteOrder.nativeOrder()).asFloatBuffer();
        for(Path path:paths) {
            src.clear();
            src.position(size*path.parent);
            src.limit(src.position()+size);
            dest.put(src);
        }
        dims[0]=paths.size();
        dest.flip();
        return OnnxTensor.createTensor(env,dest,dims);
    }

    private void expand(List<Path> candidates,List<Path> paths,FloatBuffer logits,boolean initial) {
        int count=pieces.size();
        for (int b=0;b<paths.size();b++) {
            Path path=paths.get(b);
            int start=initial?count:count*b;
            int[] top=new int[WIDTH+1];
            float[] scores=new float[top.length];
            Arrays.fill(scores,Float.NEGATIVE_INFINITY);
            for (int i=2;i<count-2;i++) {
                if(i==3 || (path.last==i && path.prev==i)) continue;
                float f=logits.get(start+i);
                if(f<=scores[WIDTH]) continue;
                int j=WIDTH;
                while(j>0 && f>scores[j-1]) {
                    scores[j]=scores[j-1];top[j]=top[j-1]; j--;
                }
                scores[j]=f;top[j]=i;
            }
            double sum=0;
            for(int i=0;i<count;i++) sum+=Math.exp(logits.get(start+i)-scores[0]);
            double norm=Math.log(sum)+scores[0];
            for(int j=0;j<=WIDTH;j++) {
                int i=top[j];
                String text=path.text+(i==2?"":pieces.get(i));
                int n=text.length();
                boolean loop=false;
                for(int w=2;w<=Math.min(30,n/4);w++)
                    if(text.regionMatches(n-4*w,text,n-3*w,3*w)) {loop=true;break;}
                if(!loop) candidates.add(new Path(text,i,path.last,b,path.score+scores[j]-norm));
            }
        }
        candidates.sort((a,b)->Double.compare(b.score,a.score));
    }

    String translate(String src, boolean thaiSource) throws Exception {
        String result=decode(src,thaiSource);
        // A changed sentence boundary can recover a dropped date. Keep only a more faithful candidate.
        if (!thaiSource && src.length()<150) {
            int loss=dateMismatch(src,result);
            if(loss>0) {
                String retry=decode(src.replaceFirst("[。！!?？]+$","")+"。",false);
                if(dateMismatch(src,retry)<loss)result=retry;
            }
        }
        return result;
    }

    static int dateMismatch(String cn,String th) {
        int errors=0;
        if(cn.matches("(?s).*(明天|明早|明晚).*")!=th.contains("พรุ่งนี้"))errors++;
        if(cn.contains("今天")!=th.contains("วันนี้"))errors++;
        if(cn.contains("昨天")!=th.contains("เมื่อวาน"))errors++;
        return errors;
    }

    private String decode(String src, boolean thaiSource) throws Exception {
        if(encoder==null) encoder=open("enc");
        check();
        if(decoder==null) decoder=open("dec");
        check();
        long[] input=tokenize(src,thaiSource);
        if(input.length>256) throw new IOException("句子过长，请分成两条消息翻译");
        long[] ones=new long[input.length];
        Arrays.fill(ones,1L);
        try (OnnxTensor tokens=row(input); OnnxTensor mask=row(ones)) {
            Map<String,OnnxTensor> enc=new HashMap<>();
            enc.put("input_ids",tokens);
            enc.put("attention_mask",mask);
            try (OrtSession.Result states=encoder.run(enc);
                 OnnxTensor noPast=OnnxTensor.createTensor(env,new boolean[]{false});
                 OnnxTensor cached=OnnxTensor.createTensor(env,new boolean[]{true});
                 OnnxTensor empty=OnnxTensor.createTensor(env,FloatBuffer.allocate(0),new long[]{1,16,0,64})) {
                OnnxTensor hidden=(OnnxTensor)states.get(0);
                Map<String,OnnxTensor> dec=new HashMap<>();
                dec.put("encoder_hidden_states",hidden);
                dec.put("encoder_attention_mask",mask);
                int target=ids.get(thaiSource?"zho_Hans":"tha_Thai");
                int limit=Math.min(280,Math.max(24,input.length*3+8));
                List<Path> paths=Collections.singletonList(new Path("",target,2,0,0));
                String best=null;
                double bestScore=Double.NEGATIVE_INFINITY;
                int finished=0;
                List<OnnxTensor> cross=new ArrayList<>();
                OrtSession.Result past=null;
                try {
                    for(int step=0;step<limit;step++) {
                        check();
                        boolean initial=step==0;
                        List<OnnxTensor> temp=new ArrayList<>();
                        try {
                            if(step==1) {
                                OnnxTensor h=gather(hidden,paths);
                                cross.add(h);
                                dec.put("encoder_hidden_states",h);
                                long[] all=new long[WIDTH*input.length];
                                Arrays.fill(all,1L);
                                OnnxTensor m=OnnxTensor.createTensor(env,LongBuffer.wrap(all),new long[]{WIDTH,input.length});
                                cross.add(m);
                                dec.put("encoder_attention_mask",m);
                            }
                            dec.put("use_cache_branch",initial?noPast:cached);
                            for(int layer=0;layer<LAYERS;layer++) {
                                for(int k=0;k<4;k++) {
                                    if(step>1 && k>=2) continue;
                                    String name=layer+"."+COMPONENTS[k];
                                    OnnxTensor value=empty;
                                    if(!initial) {
                                        value=gather((OnnxTensor)past.get("present."+name).get(),paths);
                                        (k<2?temp:cross).add(value);
                                    }
                                    dec.put("past_key_values."+name,value);
                                }
                            }
                            long[] next=new long[paths.size()];
                            for(int i=0;i<next.length;i++) next[i]=paths.get(i).last;
                            OnnxTensor feed=initial?row(2L,target):
                                OnnxTensor.createTensor(env,LongBuffer.wrap(next),new long[]{WIDTH,1});
                            temp.add(feed);
                            dec.put("input_ids",feed);
                            if(past!=null) {past.close();past=null;}
                            past=decoder.run(dec);
                        } finally {for(OnnxTensor t:temp)t.close();}
                        List<Path> choices=new ArrayList<>();
                        expand(choices,paths,((OnnxTensor)past.get(0)).getFloatBuffer(),initial);
                        paths=new ArrayList<>();
                        for(int i=0;i<choices.size() && paths.size()<WIDTH;i++) {
                            Path p=choices.get(i);
                            if(p.last!=2) paths.add(p);
                            else if(i<WIDTH && !p.text.trim().isEmpty()) {
                                finished++;
                                double score=p.score/(step+1);
                                if(score>bestScore) {bestScore=score;best=p.text;}
                            }
                        }
                        if(paths.size()<WIDTH || finished>=WIDTH ||
                            (best!=null && paths.get(0).score/(step+1)<bestScore-0.55)) break;
                    }
                    if(best==null) throw new IOException("没能可靠翻译，请缩短句子或使用联网精译");
                    return best.replace('▁',' ').trim().replaceAll("ํ([่้๊๋]?)า","$1ำ");
                } finally {
                    if(past!=null) past.close();
                    for(OnnxTensor t:cross)t.close();
                }
            }
        }
    }

    static final class Clip {
        final short[] pcm;
        final int[] starts;
        Clip(short[] pcm,int[] starts) {this.pcm=pcm;this.starts=starts;}
    }

    Clip render(String profile,String[] phones,float speed,int gapMs) throws Exception {
        check();
        if(!Vachana.supports(profile))throw new IOException("未知本地声音");
        if(!profile.equals(voiceName)){
            releaseVoice();
            voice=open(profile);
            voiceName=profile;
        }
        return Vachana.render(env,voice,symbols,phones,speed,gapMs);
    }

    void releaseVoice(){
        if(voice!=null)try{voice.close();}catch(OrtException ignored){}
        voice=null;
        voiceName=null;
    }

    void releaseTranslation() throws OrtException {
        if(encoder!=null){encoder.close();encoder=null;}
        if(decoder!=null){decoder.close();decoder=null;}
    }
    public void close() throws OrtException {
        releaseTranslation();
        releaseVoice();
    }
}
