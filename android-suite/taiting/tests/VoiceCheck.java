package cn.liutalk.thai;

import java.io.IOException;
import java.nio.*;
import org.json.*;

/** Run on Android with app_process, with no keys and no network connection. */
public class VoiceCheck {
    static void check(boolean condition){if(!condition)throw new AssertionError();}
    static JSONArray group(int first,String word,String phones,int gap)throws JSONException{
        JSONArray item=new JSONArray().put(word).put(phones).put(gap);
        return new JSONArray().put(new JSONObject().put("first",first).put("units",new JSONArray().put(item)));
    }
    static JSONObject wav(int rate,int status)throws Exception{
        int bytes=4800;
        ByteBuffer audio=ByteBuffer.allocate(44+bytes).order(ByteOrder.LITTLE_ENDIAN);
        audio.putInt(0x46464952).putInt(bytes+36).putInt(0x45564157).putInt(0x20746d66)
                .putInt(16).putShort((short)1).putShort((short)1).putInt(rate).putInt(rate*2)
                .putShort((short)2).putShort((short)16).putInt(0x61746164).putInt(bytes)
                .putShort((short)-1024).putShort((short)32760);
        StringBuilder hex=new StringBuilder();
        for(byte b:audio.array())hex.append(Integer.toHexString(256|(b&255)).substring(1));
        return new JSONObject().put("base_resp",new JSONObject().put("status_code",status))
                .put("data",new JSONObject().put("audio",hex.toString()));
    }
    public static void main(String[] args)throws Exception{
        JSONArray groups=group(3,"สวัสดี","sa↓.wat↓.diː→",0);
        groups.put(group(4,"ค่ะ","kʰaʔ↘",180).getJSONObject(0));
        groups.put(group(5,"วันนี้","wan→.niː↑",0).getJSONObject(0));
        VoicePlan line=new VoicePlan(groups,false);
        check(line.text.equals("สวัสดีค่ะ วันนี้")&&line.wordAt(0)==3&&line.wordAt(6)==4&&line.wordAt(10)==5);
        VoicePlan repeat=new VoicePlan(groups,true);
        check(repeat.cloudText().equals("สวัสดี<#0.51#>ค่ะ<#0.51#>วันนี้"));
        int[] cues=repeat.timing(new short[72000]);
        check(cues.length==3&&cues[0]==0&&cues[1]>0&&cues[2]>cues[1]&&cues[2]<72000);
        check(new VoicePlan(group(7,"555","haː↘ haː↘ haː↘",0),false).text.equals("ฮ่า ฮ่า ฮ่า"));
        check(new VoicePlan(group(7,"555","haː↘ rɔːj↑ haː↘ sip↓ haː↘",0),false).text.equals("555"));
        JSONObject body=MiniVoice.request("mmFemale",line.cloudText(),.75f);
        check(body.getString("text").equals(line.text)&&body.getString("language_boost").equals("Thai"));
        check(body.getJSONObject("voice_setting").getString("voice_id").equals("Thai_female_1_sample1"));
        check(!body.has("context")&&!body.has("translation")&&!body.has("key")&&!body.has("image"));
        check(MiniVoice.request("mmMale","ค่ะ",1).getJSONObject("voice_setting").getString("voice_id").equals("Thai_male_2_sample2"));
        try{MiniVoice.request("google","ค่ะ",1);throw new AssertionError();}catch(IllegalArgumentException expected){}
        short[] pcm=MiniVoice.unpack(wav(24000,0));
        check(pcm.length==2400&&pcm[0]==-1024&&pcm[1]==32760);
        try{MiniVoice.unpack(wav(22050,0));throw new AssertionError();}catch(IOException expected){}
        try{MiniVoice.unpack(wav(24000,1001));throw new AssertionError();}catch(IOException expected){}
        System.out.println("Passed Thai utterances, timings, practice pauses, numbers, isolated requests and WAV decoding.");
    }
}
