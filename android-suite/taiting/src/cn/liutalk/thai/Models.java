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
    private OrtSession encoder, decoder, speaker;
    private final ArrayList<String> pieces = new ArrayList<>();
    private final Map<String,Integer> ids = new HashMap<>();
    private final String alphabet;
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
        try (BufferedReader r=reader("chars.txt")) { alphabet=r.readLine(); }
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
    private OrtSession tonal;
    private String phonemes;

    // Each predicted frame is 25 ms (600 samples at 24 kHz). Model timings follow the selected rate.
    Clip render(String[] words,String[] phones,float speed,int gapMs) throws Exception {
        check();
        speed=Math.min(1f,Math.max(.58f,speed));
        if(phones.length==1 && phones[0].isEmpty()) {
            short[] input=speak(ThaiSpeech.expand(words[0]),speed<.89f);
            int n=(int)(input.length*(24000.0/22050));
            short[] output=new short[n+gapMs*24];
            for(int i=0;i<n;i++){
                double src=i*(22050.0/24000);
                int j=(int)src;
                output[i]=(short)(input[j]+(input[Math.min(input.length-1,j+1)]-input[j])*(src-j));
            }
            return new Clip(output,new int[]{0});
        }
        if(tonal==null) {
            try(BufferedReader r=reader("phonemes.txt")){phonemes=r.readLine();}
            tonal=open("thai24");
        }
        StringBuilder seq=new StringBuilder();
        int[] offsets=new int[phones.length];
        for(int i=0;i<phones.length;i++) {
            if(i>0)seq.append(' ');
            offsets[i]=1+seq.length();
            seq.append(phones[i]);
        }
        if(seq.length()>490||seq.length()==0)throw new IOException("请缩短朗读片段");
        long[] input=new long[seq.length()+2];
        for(int i=0;i<seq.length();i++){
            int token=phonemes.indexOf(seq.charAt(i));
            if(token<1) throw new IOException("不支持的读音");
            input[i+1]=token;
        }
        try(OnnxTensor tokens=row(input); OnnxTensor rate=OnnxTensor.createTensor(env,new float[]{speed})) {
            Map<String,OnnxTensor> feed=new HashMap<>();
            feed.put("input_ids",tokens);
            feed.put("speed",rate);
            try(OrtSession.Result r=tonal.run(feed)){
                check();
                FloatBuffer samples=((OnnxTensor)r.get(0)).getFloatBuffer();
                LongBuffer frames=((OnnxTensor)r.get(1)).getLongBuffer();
                int[] times=new int[input.length+1];
                for(int i=0;i<input.length;i++)times[i+1]=times[i]+600*(int)frames.get(i);
                if(times[input.length]!=samples.limit())throw new IOException("语音长度异常");
                // Retain consonant attack while removing the model's initial synthetic intake of breath.
                int start=Math.max(0,times[1]-2400);
                // Thai final /p t k/ are unreleased. Some isolated tokens generate an extra voiced
                // tail after closure. Find the quietest 12.5 ms inside the predicted closure,
                // leaving the original articulation and its tone intact.
                int last=times.length-1;
                boolean closure=seq.length()>1 && "ptk".indexOf(seq.charAt(seq.length()-2))>=0;
                int end=samples.limit();
                if(closure){
                    int anchor=times[last-3];
                    int lo=Math.max(start+2400,anchor-900);
                    int hi=Math.min(end-300,anchor+Math.max(900,(times[last-2]-anchor)/2));
                    float min=Float.MAX_VALUE;
                    for(int at=lo;at<hi;at+=120){
                        float energy=0;
                        for(int i=at;i<at+300;i++)energy+=Math.abs(samples.get(i));
                        if(energy<min){min=energy;end=at+250;}
                    }
                }else{
                    // Keep the start of the final tone frame, taper before the closing breath.
                    int anchor=times[last-2];
                    end=Math.min(end,anchor+Math.max(1200,Math.round((times[last-1]-anchor)*.27f)));
                }
                int size=end-start;
                if(size<=0)throw new IOException("语音片段过短");
                float peak=.06f;
                for(int j=start;j<end;j++)peak=Math.max(peak,Math.abs(samples.get(j)));
                short[] pcm=new short[size+24*gapMs];
                float gain=Math.min(87500f,26900f/peak);
                int fadeLength=Math.min(size/3,closure?460:1950);
                for(int j=0;j<size;j++){
                    float fade=Math.min(1f,j/360f);
                    if(j>=size-fadeLength)fade*=.5f-.5f*(float)Math.cos(Math.PI*(size-1-j)/fadeLength);
                    pcm[j]=(short)(gain*fade*samples.get(j+start));
                }
                for(int i=0;i<offsets.length;i++)offsets[i]=i==0?0:
                    Math.max(0,Math.min(size-1,times[offsets[i]]-start-600));
                return new Clip(pcm,offsets);
            }
        }
    }

    short[] speak(String text,boolean slow) throws Exception {
        if(speaker==null) speaker=open("voice");
        check();
        String clean=ThaiSpeech.clean(text);
        long[] sequence=new long[2*clean.length()+1];
        int n=1;
        for (int i=0;i<clean.length();i++) {
            int id=alphabet.indexOf(clean.charAt(i));
            if(id>=0) {sequence[n]=id;n+=2;}
        }
        if(n<3) throw new IOException("没有可朗读的泰语");
        try(OnnxTensor input=row(Arrays.copyOf(sequence,n));
            OnnxTensor lengths=OnnxTensor.createTensor(env,new long[]{n});
            OnnxTensor scales=OnnxTensor.createTensor(env,new float[]{.45f,slow?1.38f:1.03f,.38f})) {
            Map<String,OnnxTensor> feed=new HashMap<>();
            feed.put("input",input);
            feed.put("input_lengths",lengths);
            feed.put("scales",scales);
            try (OrtSession.Result result=speaker.run(feed)) {
                FloatBuffer raw=((OnnxTensor)result.get(0)).getFloatBuffer();
                short[] data=new short[raw.limit()+2205];
                float peak=.025f;
                for(int i=0;i<raw.limit();i++) peak=Math.max(peak,Math.abs(raw.get(i)));
                for(int i=0;i<raw.limit();i++) data[i]=(short)(raw.get(i)*29000/peak);
                return data;
            }
        }
    }

    public void close() throws OrtException {
        if(encoder!=null) encoder.close();
        if(decoder!=null) decoder.close();
        if(speaker!=null) speaker.close();
        if(tonal!=null) tonal.close();
    }
}
