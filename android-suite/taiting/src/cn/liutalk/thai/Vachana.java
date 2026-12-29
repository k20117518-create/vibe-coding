package cn.liutalk.thai;

import ai.onnxruntime.*;
import java.io.IOException;
import java.nio.FloatBuffer;
import java.util.HashMap;
import java.util.Map;

/** Native-rate VachanaTTS inference for the two packaged Thai voices. */
final class Vachana {
    static final String FEMALE="th_f_2", MALE="th_m_1";
    static final int RATE=22050;
    private static final int HOP=256;

    static boolean supports(String name) {
        return FEMALE.equals(name)||MALE.equals(name);
    }

    // FastThaiG2P writes a tone arrow at the end of every syllable. Vachana
    // needs a separate combining tone ID immediately after its first vowel.
    static String convert(String phone) throws IOException {
        String text=phone.replace("ʨ","tɕ").replace('ɤ','ə')
            .replace("ia","iə").replace("ua","uə").replace("ɯa","ɯə");
        StringBuilder out=new StringBuilder();
        int vowel=-1;
        for(int i=0;i<text.length();i++){
            char c=text.charAt(i);
            int tone="→↓↘↑↗".indexOf(c);
            if(tone>=0){
                if(vowel<0)throw new IOException("音节缺少元音");
                if(tone>0)out.insert(vowel+1," \u0300\u0302\u0301\u030c".charAt(tone));
                vowel=-1;
            }else if(c!='.'){
                if(vowel<0&&"aeiouəɯɔɛ".indexOf(c)>=0)vowel=out.length();
                out.append(c);
            }
        }
        if(vowel!=-1||out.length()==0)throw new IOException("读音不完整");
        return out.toString();
    }

    static long[] encode(String symbols,String[] phones,int[] offsets) throws IOException {
        // A bare syllable can decode to silence, especially with the female
        // voice. Give very short fragments a closed-syllable lead-in ("คำแรก")
        // and use the model's own durations to discard it before playback.
        int syllables=0;
        for(String word:phones)for(int j=0;j<word.length();j++)
            if("→↓↘↑↗".indexOf(word.charAt(j))>=0)syllables++;
        StringBuilder seq=new StringBuilder();
        if(syllables<=2)seq.append(convert("kʰam→ rɛːk↘")).append("  ");
        for(int i=0;i<phones.length;i++){
            if(i>0)seq.append(' ');
            offsets[i]=2+2*seq.length();
            seq.append(convert(phones[i]));
        }
        if(seq.length()==0||seq.length()>490)throw new IOException("请缩短朗读片段");
        // BOS, blank, then each symbol followed by a blank, then EOS.
        long[] ids=new long[3+2*seq.length()];
        ids[0]=1;
        for(int j=0;j<seq.length();j++){
            int id=symbols.indexOf(seq.charAt(j));
            if(id<3)throw new IOException("不支持的音素");
            ids[2+2*j]=id;
        }
        ids[ids.length-1]=2;
        return ids;
    }

    static Models.Clip render(OrtEnvironment env,OrtSession session,String symbols,String[] phones,
                              float speed,int gapMs)throws Exception {
        Models.check();
        int[] offsets=new int[phones.length];
        long[] ids=encode(symbols,phones,offsets);
        float[] scales={.42f,1f/Math.min(1f,Math.max(.6f,speed)),.28f};
        try(OnnxTensor tokens=OnnxTensor.createTensor(env,new long[][]{ids});
            OnnxTensor lengths=OnnxTensor.createTensor(env,new long[]{ids.length});
            OnnxTensor rate=OnnxTensor.createTensor(env,scales)){
            Map<String,OnnxTensor> feed=new HashMap<>();
            feed.put("input",tokens);
            feed.put("input_lengths",lengths);
            feed.put("scales",rate);
            try(OrtSession.Result r=session.run(feed)){
                Models.check();
                FloatBuffer samples=((OnnxTensor)r.get(0)).getFloatBuffer();
                FloatBuffer frames=((OnnxTensor)r.get(1)).getFloatBuffer();
                if(frames.limit()!=ids.length)throw new IOException("音素长度异常");
                int[] times=new int[ids.length+1];
                for(int i=0;i<ids.length;i++)times[i+1]=times[i]+HOP*(int)frames.get(i);
                if(times[ids.length]!=samples.limit())throw new IOException("语音长度异常");
                return makeClip(samples,times,offsets,gapMs);
            }
        }
    }

    private static Models.Clip makeClip(FloatBuffer samples,int[] times,int[] offsets,int gapMs)
            throws IOException {
        int from=offsets[0]==2?0:Math.max(0,times[offsets[0]]-RATE/50);
        float peak=0;
        for(int i=from;i<samples.limit();i++)peak=Math.max(peak,Math.abs(samples.get(i)));
        if(!Float.isFinite(peak)||peak<.02f)throw new IOException("无有效语音");
        // Short words can have a long quiet pad. Keep room for aspiration and final consonants.
        float threshold=peak*.012f;
        int start=from,end=samples.limit();
        while(start<end&&Math.abs(samples.get(start))<threshold)start++;
        while(end>start&&Math.abs(samples.get(end-1))<threshold)end--;
        start=Math.max(from,start-RATE*45/1000);
        end=Math.min(samples.limit(),end+RATE*75/1000);
        int size=end-start;
        short[] pcm=new short[size+Math.round(gapMs*RATE/1000f)];
        float gain=Math.min(90000f,26000f/peak);
        for(int i=0;i<size;i++){
            float fade=Math.min(1f,Math.min(i/110f,(size-1-i)/220f));
            pcm[i]=(short)(samples.get(i+start)*gain*fade);
        }
        for(int i=0;i<offsets.length;i++)
            offsets[i]=i==0?0:Math.max(0,Math.min(size-1,times[offsets[i]]-start));
        return new Models.Clip(pcm,offsets);
    }
}
