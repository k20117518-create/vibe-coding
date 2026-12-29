package cn.liutalk.thai;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

/** Installed Thai voices only. Never ask an engine to fetch a missing language automatically. */
final class PhoneVoice {
    static final String GOOGLE="com.google.android.tts";
    private TextToSpeech tts;
    private String selected;
    static boolean hasGoogle(Context context){
        Intent service=new Intent(TextToSpeech.Engine.INTENT_ACTION_TTS_SERVICE).setPackage(GOOGLE);
        // Use the same service filter as Android's TTS engine selector.
        return context.getPackageManager().queryIntentServices(service,PackageManager.MATCH_DEFAULT_ONLY).size()==1;
    }
    private void prepare(Context context,String profile,float speed)throws Exception{
        if(!profile.equals(selected)){
            close();
            boolean google=profile.equals("google");
            if(google&&!hasGoogle(context))throw new IOException();
            CountDownLatch ready=new CountDownLatch(1);
            AtomicBoolean ok=new AtomicBoolean();
            TextToSpeech.OnInitListener init=status->{ok.set(status==TextToSpeech.SUCCESS);ready.countDown();};
            tts=google?new TextToSpeech(context,init,GOOGLE):new TextToSpeech(context,init);
            if(!ready.await(5,TimeUnit.SECONDS)||!ok.get())throw new IOException();
            Set<Voice> voices=tts.getVoices();
            Voice best=null;
            if(voices!=null)for(Voice v:voices){
                if(v==null||!"th".equals(v.getLocale().getLanguage())||v.isNetworkConnectionRequired())continue;
                if(v.getFeatures()!=null&&v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))continue;
                if(best==null||v.getQuality()>best.getQuality()||
                   v.getQuality()==best.getQuality()&&v.getName().compareTo(best.getName())<0)best=v;
            }
            if(best==null||tts.setVoice(best)!=TextToSpeech.SUCCESS)throw new IOException();
            tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            selected=profile;
        }
        if(tts.setSpeechRate(speed)!=TextToSpeech.SUCCESS)throw new IOException();
    }

    void speak(MainActivity owner,int id,String profile,VoicePlan plan,float speed)throws Exception{
        try{
            prepare(owner.getApplicationContext(),profile,speed);
            int count=plan.practice?plan.words.length:1;
            for(int i=0;i<count;i++){
                Models.check();
                final int index=i;
                final String tag="thai-"+id+"-"+i;
                CountDownLatch done=new CountDownLatch(1);
                AtomicBoolean ok=new AtomicBoolean();
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    @Override public void onStart(String token){
                        if(!tag.equals(token))return;
                        if(index==0)owner.event("playing",id,true);
                        owner.event("word",id,plan.practice||plan.words.length==1?plan.first+index:-1);
                    }
                    @Override public void onRangeStart(String token,int from,int to,int frame){
                        if(tag.equals(token)&&!plan.practice)owner.event("word",id,plan.wordAt(from));
                    }
                    @Override public void onDone(String token){
                        if(tag.equals(token)){ok.set(true);done.countDown();}
                    }
                    @Override public void onError(String token){if(tag.equals(token))done.countDown();}
                    @Override public void onStop(String token,boolean interrupted){onError(token);}
                });
                String text=plan.practice?plan.words[i]:plan.text;
                if(tts.speak(text,TextToSpeech.QUEUE_FLUSH,new Bundle(),tag)!=TextToSpeech.SUCCESS)
                    throw new IOException();
                if(!done.await(6500L+text.length()*450L,TimeUnit.MILLISECONDS)||!ok.get())throw new IOException();
                if(i+1<count)Thread.sleep(plan.pauses[i]);
            }
        }catch(Exception e){close();throw e;}
    }
    void close(){
        if(tts!=null){
            try{tts.stop();tts.shutdown();}catch(RuntimeException ignored){}
            tts=null;selected=null;
        }
    }
}
