package cn.liutalk.thai;

import java.io.IOException;
import java.util.*;
import org.json.*;

/** Text and word indices for an explicitly requested playback. No chat context or translation. */
final class VoicePlan {
    final String[] words;
    final int[] positions,weights,pauses;
    final int first;
    final String text;
    final boolean practice;

    VoicePlan(JSONArray groups,boolean practice)throws Exception{
        if(groups.length()<1||groups.length()>400)throw new IOException();
        this.practice=practice;
        first=groups.getJSONObject(0).getInt("first");
        ArrayList<JSONArray> list=new ArrayList<>();
        for(int i=0;i<groups.length();i++){
            JSONObject group=groups.getJSONObject(i);
            if(group.getInt("first")!=first+list.size())throw new IOException();
            JSONArray units=group.getJSONArray("units");
            for(int j=0;j<units.length();j++)list.add(units.getJSONArray(j));
        }
        int n=list.size();
        if(n<1||n>500)throw new IOException();
        words=new String[n];positions=new int[n];weights=new int[n];pauses=new int[n];
        StringBuilder raw=new StringBuilder();
        for(int i=0;i<n;i++){
            JSONArray pair=list.get(i);
            String word=pair.getString(0).replaceAll("[^ก-๙0-9.,: ]","").trim();
            if(word.isEmpty()||word.length()>100)throw new IOException();
            // Keep numeric amounts intact even when replaying a single word without
            // its neighbours. The reader has already disambiguated chat laughter.
            String phones=pair.getString(1);
            if(word.matches("[5๕]{3,}")&&phones.equals("haː↘ haː↘ haː↘"))word="ฮ่า ฮ่า ฮ่า";
            if(i>0&&pauses[i-1]>0)raw.append(pauses[i-1]>=420?". ":pauses[i-1]>=280?", ":" ");
            positions[i]=raw.length();
            raw.append(word);words[i]=word;
            int gap=Math.min(600,Math.max(0,pair.optInt(2,0)));
            pauses[i]=practice?Math.max(510,gap+120):gap;
            int tones=0;
            for(int j=0;j<phones.length();j++)if("↑↓↘↗→".indexOf(phones.charAt(j))>=0)tones++;
            weights[i]=Math.max(1,tones>0?tones:Math.round(word.length()/4f));
        }
        text=raw.toString();
        if(text.length()>1200)throw new IOException();
    }
    int wordAt(int character){
        int i=Arrays.binarySearch(positions,character);
        return first+Math.max(0,i<0?-i-2:i);
    }
    String cloudText(){
        if(!practice)return text;
        StringBuilder s=new StringBuilder();
        for(int i=0;i<words.length;i++){
            if(i>0)s.append(String.format(Locale.ROOT,"<#%.2f#>",pauses[i-1]/1000.0));
            s.append(words[i]);
        }
        return s.toString();
    }
    // Cloud voices do not guarantee word timestamps. Estimate the next cue by
    // syllable count, then search nearby for a natural gap in the actual audio.
    int[] timing(short[] pcm){
        int[] starts=new int[words.length];
        int quiet=0,total=0;
        for(int i=0;i<weights.length;i++){
            total+=weights[i];
            if(i>0)quiet+=pauses[i-1]*24;
        }
        double factor=quiet==0?1:Math.min(1,pcm.length*(practice?.75:.38)/quiet);
        double per=(pcm.length-quiet*factor)/total,at=0;
        for(int i=1;i<starts.length;i++){
            at+=per*weights[i-1]+factor*24*pauses[i-1];
            int target=(int)at;
            int search=Math.min(4800,Math.max(240,(int)per/2));
            int lo=Math.max(starts[i-1]+1,target-search);
            int hi=Math.min(pcm.length-1,target+search);
            double best=Double.MAX_VALUE;
            int next=target;
            for(int t=lo;t<hi;t+=120){
                long energy=0;
                for(int j=Math.max(0,t-480);j<t;j+=4)energy+=Math.abs((int)pcm[j]);
                double score=energy+(double)Math.abs(t-target)/search*50000;
                if(score<best){best=score;next=t;}
            }
            starts[i]=Math.min(pcm.length-1,Math.max(starts[i-1]+1,next));
        }
        return starts;
    }
}
