package cn.liutalk.thai;

import android.app.*;
import android.os.*;
import android.content.*;
import android.content.res.*;
import android.graphics.Color;
import android.media.*;
import android.text.InputType;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.util.*;
import java.util.concurrent.*;


public class MainActivity extends Activity {
    private WebView web;
    private Online online;
    private Models models;
    private final ExecutorService cpu=Executors.newSingleThreadExecutor(), network=Executors.newSingleThreadExecutor();
    private Future<?> speech, translation, glossTask;
    private volatile boolean done;
    private boolean ready;
    private String incoming="";
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private static final String[] PAGES={"index.html","style.css","chat.js","lexicon.js","terms.js","reader.js","meanings.js","gloss.js","geo.js","name-model.js","names.js","app.js","logo.svg"};

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        online=new Online(this);
        getWindow().setStatusBarColor(Color.rgb(246,247,242));
        web=new WebView(this);
        FrameLayout container=new FrameLayout(this);
        container.addView(web);
        setContentView(container);
        if(Build.VERSION.SDK_INT>=35) {
            container.setOnApplyWindowInsetsListener((view,insets)->{
                android.graphics.Insets p=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime()|WindowInsets.Type.displayCutout());
                view.setPadding(p.left,p.top,p.right,p.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web.setBackgroundColor(Color.rgb(246,247,242));
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request) {return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req) {
                String url=req.getUrl().toString();
                for(String file:PAGES) if(url.equals(ORIGIN+file)) {
                    String type=file.endsWith(".html")?"text/html":file.endsWith(".css")?"text/css":file.endsWith(".svg")?"image/svg+xml":"application/javascript";
                    try {return new WebResourceResponse(type,"utf-8",getAssets().open(file));}catch(Exception ignored){}
                }
                return new WebResourceResponse("text/plain","utf-8",null);
            }
            @Override public void onPageFinished(WebView v,String url) {ready=true;sendInput();}
        });
        web.addJavascriptInterface(new Bridge(),"Native");
        accept(getIntent());
        web.loadUrl(ORIGIN+"index.html");
    }
    @Override protected void onNewIntent(Intent intent) {super.onNewIntent(intent);accept(intent);}
    private void accept(Intent in) {
        String action=in.getAction();
        if(!Intent.ACTION_SEND.equals(action)&&!Intent.ACTION_PROCESS_TEXT.equals(action))return;
        CharSequence s=in.getCharSequenceExtra(Intent.ACTION_SEND.equals(action)?Intent.EXTRA_TEXT:Intent.EXTRA_PROCESS_TEXT);
        if(s!=null) {incoming=s.toString();sendInput();}
    }
    private void sendInput(){if(ready&&!incoming.isEmpty()){event("input",0,incoming);incoming="";}}
    private void event(String type,int id,Object value) {
        if(done)return;
        String args=new JSONArray().put(type).put(id).put(value).toString();
        runOnUiThread(()->{if(!done)web.evaluateJavascript("window.receive.apply(null,"+args+")",null);});
    }
    private Models load() throws Exception {
        if(models==null)models=new Models(new Models.Files(){
            public InputStream read(String name)throws IOException{return getAssets().open("models/"+name);}
            public ByteBuffer map(String name)throws IOException {
                try(AssetFileDescriptor fd=getAssets().openFd("models/"+name);
                    FileInputStream s=fd.createInputStream()){
                    return s.getChannel().map(FileChannel.MapMode.READ_ONLY,fd.getStartOffset(),fd.getLength());
                }
            }
        });
        return models;
    }

    private void configure() {
        EditText field=new EditText(this);
        field.setHint("sk-…");
        field.setSingleLine();
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        AlertDialog.Builder dialog=new AlertDialog.Builder(this).setTitle("DeepSeek API 密钥")
            .setMessage("密钥加密保存在本机。只有点「联网精译」才将本句、填写的上文、匹配的专名和口吻发给 DeepSeek，可能产生 API 费用。")
            .setView(field).setNegativeButton("取消",null)
            .setPositiveButton("保存",(d,i)->{
                String text=field.getText().toString().trim();
                if(!text.matches("sk-[a-zA-Z0-9_-]{12,240}")){event("notice",0,"密钥格式有误");return;}
                try{online.save(text);event("key",0,true);}catch(Exception e){event("notice",0,"保存失败，请检查系统密钥库");}
            });
        if(online.ready())dialog.setNeutralButton("移除",(d,i)->{online.clear();event("key",0,false);});
        AlertDialog dlg=dialog.create();
        dlg.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dlg.show();
    }

    private void play(int id,String plan,float speed) {
        AudioTrack track=null;
        Thread monitor=null;
        try {
            JSONArray groups=new JSONArray(plan);
            if(groups.length()==0 || groups.length()>1800)throw new IOException();
            Models model=load();
            int min=AudioTrack.getMinBufferSize(24000,AudioFormat.CHANNEL_OUT_MONO,AudioFormat.ENCODING_PCM_16BIT);
            track=new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(24000).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setBufferSizeInBytes(Math.max(24000,min)).build();
            final AudioTrack playing=track;
            // Hardware playback time, never the moment a chunk is generated or enqueued.
            ConcurrentLinkedQueue<int[]> cues=new ConcurrentLinkedQueue<>();
            monitor=new Thread(()->{
                try{
                    while(!Thread.currentThread().isInterrupted()){
                        int frame=playing.getPlaybackHeadPosition();
                        while(cues.peek()!=null && cues.peek()[0]<=frame){
                            int[] cue=cues.poll();
                            event("word",id,cue[1]);
                        }
                        Thread.sleep(16);
                    }
                }catch(InterruptedException stop){Thread.currentThread().interrupt();}
            },"ThaiVoiceTiming");
            int count=0;
            for(int g=0;g<groups.length();g++){
                Models.check();
                JSONObject item=groups.getJSONObject(g);
                JSONArray units=item.getJSONArray("units");
                int n=units.length();
                if(n<1 || n>10)throw new IOException();
                String[] words=new String[n],phones=new String[n];
                for(int k=0;k<n;k++){
                    JSONArray pair=units.getJSONArray(k);
                    words[k]=pair.getString(0);
                    phones[k]=pair.getString(1);
                    if(words[k].length()>100 || phones[k].length()>400)throw new IOException();
                }
                int gap=Math.max(0,Math.min(1200,item.getInt("gap")));
                Models.Clip clip=model.render(words,phones,speed,gap);
                Models.check();
                for(int k=0;k<n;k++)cues.add(new int[]{count+clip.starts[k],item.getInt("first")+k});
                if(count==0){
                    track.play();
                    event("playing",id,true);
                    monitor.start();
                }
                int i=0;
                while(i<clip.pcm.length){
                    Models.check();
                    int wrote=track.write(clip.pcm,i,Math.min(768,clip.pcm.length-i));
                    if(wrote<=0)throw new IOException();
                    count+=wrote;
                    i+=wrote;
                }
            }
            long limit=SystemClock.elapsedRealtime()+4000;
            while(track.getPlaybackHeadPosition()<count && SystemClock.elapsedRealtime()<limit)Thread.sleep(15);
        }catch(InterruptedException ignored){
        }catch(Exception e){
            android.util.Log.w("ThaiVoice","Playback error: "+e.getClass().getName());
            event("voiceError",id,"无法朗读这一段，请单独点选泰语词语重试");
        }finally{
            if(monitor!=null){
                monitor.interrupt();
                try{monitor.join(250);}catch(InterruptedException ignored){}
            }
            if(track!=null){try{track.pause();track.flush();}catch(Exception ignored){}track.release();}
            event("ended",id,false);
        }
    }

    public final class Bridge {
        @JavascriptInterface public boolean configured(){return online.ready();}
        @JavascriptInterface public void settings(){runOnUiThread(MainActivity.this::configure);}
        @JavascriptInterface public void paste(){
            runOnUiThread(()->{
                ClipboardManager cb=getSystemService(ClipboardManager.class);
                ClipData data=cb.getPrimaryClip();
                CharSequence text=data!=null && data.getItemCount()>0?data.getItemAt(0).getText():null;
                if(text==null)event("notice",0,"剪贴板里没有文字");
                else event("paste",0,text.toString());
            });
        }
        @JavascriptInterface public void copy(String text){
            runOnUiThread(()->{
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("泰听",text));
                if(Build.VERSION.SDK_INT<33)event("notice",0,"已复制");
            });
        }
        @JavascriptInterface public void stop(){runOnUiThread(MainActivity.this::stopSpeech);}
        @JavascriptInterface public void cancelGloss(){runOnUiThread(MainActivity.this::stopGloss);}
        @JavascriptInterface public void gloss(int id,String word){
            if(!word.matches("[ก-๎]{2,36}")){event("gloss",id,"");return;}
            // One short lookup at a time, preempted by the next translation or playback.
            runOnUiThread(()->{
                if(done)return;
                stopGloss();
                glossTask=cpu.submit(()->{
                    try{event("gloss",id,load().translate(word,true));}
                    catch(InterruptedException ignored){}
                    catch(Exception e){event("gloss",id,"");}
                });
            });
        }
        @JavascriptInterface public void speak(int id,String text,float speed) {
            if(text.length()>180000){event("voiceError",id,"请分段朗读");return;}
            runOnUiThread(()->{stopGloss();stopSpeech();speech=cpu.submit(()->play(id,text,speed));});
        }
        @JavascriptInterface public void cancel(){runOnUiThread(()->{if(translation!=null)translation.cancel(true);});}
        @JavascriptInterface public void translate(int id,String payload,boolean cloud) {
            runOnUiThread(()->{
                stopGloss();
                if(translation!=null)translation.cancel(true);
                translation=(cloud?network:cpu).submit(()->{
                    try {
                        JSONObject input=new JSONObject(payload);
                        if(input.getString("text").length()>360||input.optString("context").length()>600)throw new IOException("请缩短消息");
                        JSONObject reply;
                        if(cloud)reply=online.translate(input);
                        else {
                            String value=load().translate(input.getString("text"),input.getBoolean("thai"));
                            reply=new JSONObject().put("translation",value);
                        }
                        event("result",id,reply);
                    }catch(InterruptedException ignored){
                    }catch(Exception e){
                        String msg=e.getClass()==IOException.class?e.getMessage():null;
                        if(msg==null||msg.length()>55||!msg.matches(".*[一-龥].*"))msg=cloud?"联网精译失败，请检查网络和密钥":"本机翻译失败，请缩短句子后重试";
                        event("error",id,msg);
                    }
                });
            });
        }
    }
    private void stopSpeech(){if(speech!=null)speech.cancel(true);}
    private void stopGloss(){if(glossTask!=null)glossTask.cancel(true);}
    @Override public void onBackPressed(){
        web.evaluateJavascript("window.goBack && window.goBack()",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onStop(){super.onStop();stopGloss();stopSpeech();event("stopped",0,false);}
    @Override protected void onDestroy(){
        done=true;
        stopGloss();
        stopSpeech();
        if(translation!=null)translation.cancel(true);
        cpu.submit(()->{try{if(models!=null)models.close();}catch(Exception ignored){}});
        cpu.shutdown();network.shutdownNow();
        web.destroy();super.onDestroy();
    }
}
