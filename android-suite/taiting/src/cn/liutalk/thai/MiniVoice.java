package cn.liutalk.thai;

import android.content.Context;
import java.io.*;
import java.net.URL;
import java.nio.*;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/** Optional mainland MiniMax endpoint. Only a play or preview tap can request speech. */
final class MiniVoice {
    final ServiceKey key;
    private volatile HttpsURLConnection active;
    private volatile Models.Clip last;
    private String lastRequest;
    MiniVoice(Context context){
        key=new ServiceKey(context,"thai-minimax-voice","ThaiTalk-MiniMax-Voice-1");
    }
    void cancel(){
        HttpsURLConnection c=active;
        if(c!=null)new Thread(c::disconnect,"StopThaiVoice").start();
    }
    void forget(){last=null;lastRequest=null;}
    static JSONObject request(String profile,String text,float speed)throws JSONException{
        String id;
        if("mmFemale".equals(profile))id="Thai_female_1_sample1";
        else if("mmMale".equals(profile))id="Thai_male_2_sample2";
        else throw new IllegalArgumentException();
        return new JSONObject().put("model","speech-2.8-hd").put("text",text)
                .put("stream",false).put("output_format","hex").put("language_boost","Thai")
                .put("voice_setting",new JSONObject().put("voice_id",id)
                    .put("speed",Math.min(1,Math.max(.6f,speed))).put("vol",1).put("pitch",0))
                .put("audio_setting",new JSONObject().put("sample_rate",24000)
                    .put("format","wav").put("channel",1));
    }
    Models.Clip render(String profile,VoicePlan plan,float speed)throws Exception{
        if(!key.ready())throw new IOException();
        String request=request(profile,plan.cloudText(),speed).toString();
        Models.Clip cached=last;
        if(cached!=null&&request.equals(lastRequest)&&cached.starts.length==plan.words.length)return cached;
        byte[] body=request.getBytes(StandardCharsets.UTF_8);
        HttpsURLConnection c=(HttpsURLConnection)new URL("https://api.minimax.cn/v1/t2a_v2").openConnection();
        try{
            active=c;Models.check();
            c.setConnectTimeout(4500);c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(false);c.setRequestMethod("POST");
            c.setUseCaches(false);c.setDoOutput(true);
            c.setRequestProperty("Authorization","Bearer "+key.secret());
            c.setRequestProperty("Content-Type","application/json");
            c.setFixedLengthStreamingMode(body.length);
            try(OutputStream out=c.getOutputStream()){Models.check();out.write(body);}
            if(c.getResponseCode()!=200)throw new IOException();
            StringBuilder result=new StringBuilder();
            try(Reader in=new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8)){
                char[] buf=new char[8192];
                int count;
                while((count=in.read(buf))!=-1){
                    Models.check();
                    if(result.length()+count>13000000)throw new IOException();
                    result.append(buf,0,count);
                }
            }
            short[] pcm=unpack(new JSONObject(result.toString()));
            Models.check();
            Models.Clip clip=new Models.Clip(pcm,plan.timing(pcm));
            lastRequest=request;last=clip;
            return clip;
        }finally{active=null;c.disconnect();}
    }
    static short[] unpack(JSONObject response)throws Exception{
        if(response.getJSONObject("base_resp").getInt("status_code")!=0)throw new IOException();
        String hex=response.getJSONObject("data").getString("audio");
        if(hex.length()<90||hex.length()%2!=0||hex.length()>12999999)throw new IOException();
        byte[] bytes=new byte[hex.length()/2];
        for(int i=0;i<bytes.length;i++){
            int a=Character.digit(hex.charAt(i*2),16),b=Character.digit(hex.charAt(i*2+1),16);
            if((a|b)<0)throw new IOException();
            bytes[i]=(byte)(a*16+b);
        }
        // Decode only mono 24 kHz integer PCM, skipping optional WAV metadata.
        ByteBuffer wav=ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        if(wav.getInt(0)!=0x46464952||wav.getInt(8)!=0x45564157)throw new IOException();
        boolean format=false;
        for(int i=12;i+8<=bytes.length;){
            int type=wav.getInt(i),len=wav.getInt(i+4);
            i+=8;
            if(len<0||len>bytes.length-i)throw new IOException();
            if(type==0x20746d66&&len>=16){
                format=wav.getShort(i)==1&&wav.getShort(i+2)==1&&wav.getInt(i+4)==24000&&wav.getShort(i+14)==16;
            }else if(type==0x61746164&&format&&len>=480&&len%2==0){
                short[] pcm=new short[len/2];wav.position(i);wav.asShortBuffer().get(pcm);
                return pcm;
            }
            i+=len+(len&1);
        }
        throw new IOException();
    }
}
