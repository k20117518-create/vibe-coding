package cn.liutalk.thai;

import android.app.*;
import android.os.*;
import android.content.*;
import android.content.res.*;
import android.graphics.Color;
import android.media.*;
import android.net.Uri;
import android.provider.Settings;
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
    protected WebView web;
    private Online online,doubao;
    private final PhoneVoice phoneVoice=new PhoneVoice();
    private MiniVoice miniVoice;
    private final LocalMT local=new LocalMT();
    private Models models;
    protected final ExecutorService cpu=Executors.newSingleThreadExecutor(), network=Executors.newSingleThreadExecutor();
    private Future<?> speech, translation, glossTask;
    protected volatile boolean done;
    private boolean ready;
    private String incoming="";
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private static final String[] PAGES={"index.html","style.css","chat.js","lexicon.js","terms.js","reader.js","meanings.js","gloss.js","geo.js","name-model.js","names.js","register.js","usage-data.js","usage.js","article.js","app.js","scan.js","logo.svg"};

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        startView(b);
    }
    protected void startView(Bundle b){initView();}
    protected void viewReady(){}
    protected boolean quickScan(){return false;}
    protected String tapMode(){return "";}
    protected byte[] screenImage(){return null;}
    protected final void initView(){
        miniVoice=new MiniVoice(this);
        online=new Online(this,false);
        doubao=new Online(this,true);
        if(!quickScan())getWindow().setStatusBarColor(Color.rgb(246,247,242));
        web=new WebView(this);
        if(this instanceof ScreenActivity)web.setAlpha(0);
        web.setSaveEnabled(false);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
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
        web.setBackgroundColor(quickScan()?Color.TRANSPARENT:Color.rgb(246,247,242));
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
                if(url.equals(ORIGIN+"screen.jpg")){
                    byte[] jpeg=screenImage();
                    if(jpeg!=null)return new WebResourceResponse("image/jpeg",null,200,"OK",
                        Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(jpeg));
                }
                for(String file:PAGES) if(url.equals(ORIGIN+file)) {
                    String type=file.endsWith(".html")?"text/html":file.endsWith(".css")?"text/css":file.endsWith(".svg")?"image/svg+xml":"application/javascript";
                    try {return new WebResourceResponse(type,"utf-8",getAssets().open(file));}catch(Exception ignored){}
                }
                return new WebResourceResponse("text/plain","utf-8",null);
            }
            @Override public void onPageFinished(WebView v,String url) {
                ready=true;sendInput();viewReady();
                if(!(MainActivity.this instanceof ScreenActivity))event("bubble",0,BubbleService.currentMode());
                // Never draw the translator home page while the scanner JS is loading.
                if(MainActivity.this instanceof ScreenActivity)v.postVisualStateCallback(1,new WebView.VisualStateCallback(){
                    @Override public void onComplete(long id){if(!done)v.setAlpha(1);}
                });
            }
        });
        web.addJavascriptInterface(new Bridge(),"Native");
        if(!(this instanceof ScreenActivity))accept(getIntent());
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
    protected void event(String type,int id,Object value) {
        if(done||web==null)return;
        String args=new JSONArray().put(type).put(id).put(value).toString();
        runOnUiThread(()->{if(!done&&ready)web.evaluateJavascript("window.receive.apply(null,"+args+")",null);});
    }
    protected Models.Files modelFiles(){
        return new Models.Files(){
            public InputStream read(String name)throws IOException{return getAssets().open("models/"+name);}
            public ByteBuffer map(String name)throws IOException {
                try(AssetFileDescriptor fd=getAssets().openFd("models/"+name);
                    FileInputStream s=fd.createInputStream()){
                    return s.getChannel().map(FileChannel.MapMode.READ_ONLY,fd.getStartOffset(),fd.getLength());
                }
            }
        };
    }
    private Models load()throws Exception{
        if(models==null)models=new Models(modelFiles());
        return models;
    }

    private void configure(boolean ark,boolean activate) {
        Online service=ark?doubao:online;
        String provider=ark?"doubao":"deepseek";
        EditText field=new EditText(this);
        field.setHint(ark?"火山方舟 API Key":"sk-…");
        field.setSingleLine();
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        AlertDialog.Builder dialog=new AlertDialog.Builder(this).setTitle((ark?"豆包 · 火山方舟":"DeepSeek")+" API 密钥")
            .setMessage("密钥加密保存在本机。启用联网模式后，点翻译会发送本句、手填上文、匹配的专名、语体和口吻。启用扫屏联网点译后，会发送选中文字和匹配专名。服务方为"+service.name+"，可能产生 API 费用。随时可切回本机。")
            .setView(field).setNegativeButton("取消",null)
            .setPositiveButton(activate?"保存并启用":"保存",(d,i)->{
                String text=field.getText().toString().trim();
                if(!text.matches(ark?"[a-zA-Z0-9_.-]{12,256}":"sk-[a-zA-Z0-9_-]{12,240}")){event("notice",0,"密钥格式有误");return;}
                try{service.save(text);event("key",activate?1:0,provider);}catch(Exception e){event("notice",0,"保存失败，请检查系统密钥库");}
            });
        if(service.ready())dialog.setNeutralButton("移除",(d,i)->{service.clear();event("key",-1,provider);});
        AlertDialog dlg=dialog.create();
        dlg.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dlg.show();
    }

    private void configureVoice(){
        stopSpeech();
        EditText field=new EditText(this);
        field.setHint("MiniMax 国内平台 API Key");
        field.setSingleLine();
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        AlertDialog.Builder dialog=new AlertDialog.Builder(this).setTitle("MiniMax 泰语配音")
            .setMessage("使用 MiniMax 国内开放平台的独立密钥，保存在本机。选择它后，点试听、发音或跟读会发送要读的文字，可能收费。保存密钥不会切换音色。")
            .setView(field).setNegativeButton("取消",null)
            .setPositiveButton("保存",(d,i)->{
                String token=field.getText().toString().trim();
                if(!token.matches("[A-Za-z0-9._~-]{12,2048}")){event("notice",0,"密钥格式有误");return;}
                try{miniVoice.key.save(token);miniVoice.forget();event("voiceKey",1,true);}
                catch(Exception e){event("notice",0,"保存失败，请检查系统密钥库");}
            });
        if(miniVoice.key.ready())dialog.setNeutralButton("移除",(d,i)->{
            miniVoice.key.clear();miniVoice.forget();event("voiceKey",0,false);
        });
        AlertDialog dlg=dialog.create();
        dlg.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dlg.show();
    }
    private void play(int id,String plan,float speed,String profile,boolean practice,boolean preview) {
        AudioTrack track=null;
        Thread monitor=null;
        try {
            JSONArray groups=new JSONArray(plan);
            if(groups.length()==0 || groups.length()>1800)throw new IOException();
            Models.Clip remote=null;
            int firstWord=0;
            if(!Vachana.supports(profile)){
                if(models!=null)models.releaseVoice();
                VoicePlan reading=new VoicePlan(groups,practice);
                firstWord=reading.first;
                try{
                    if("system".equals(profile)||"google".equals(profile)){
                        phoneVoice.speak(this,id,profile,reading,speed);
                        return;
                    }
                    remote=miniVoice.render(profile,reading,speed);
                }catch(InterruptedException e){throw e;}
                catch(Exception e){
                    Models.check();
                    String msg=profile.startsWith("mm")?"MiniMax 未能合成，请检查网络、密钥和余额":
                        "google".equals(profile)?"未能使用 Google 泰语，请检查泰语语音包":"手机未提供可用的离线泰语声音";
                    if(preview){event("voiceError",id,msg);return;}
                    profile=Vachana.FEMALE;
                    event("voiceFallback",id,msg+"。本次改用泰语女声 2");
                }
            }
            Models.check();
            Models model=remote==null?load():null;
            int sampleRate=remote==null?Vachana.RATE:24000;
            int min=AudioTrack.getMinBufferSize(sampleRate,AudioFormat.CHANNEL_OUT_MONO,AudioFormat.ENCODING_PCM_16BIT);
            track=new AudioTrack.Builder().setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(sampleRate).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setBufferSizeInBytes(Math.max(sampleRate,min)).build();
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
            for(int g=0;g<(remote==null?groups.length():1);g++){
                Models.check();
                Models.Clip clip=remote;
                if(clip==null){
                    JSONObject item=groups.getJSONObject(g);
                    firstWord=item.getInt("first");
                    JSONArray units=item.getJSONArray("units");
                    int n=units.length();
                    if(n<1||n>10)throw new IOException();
                    String[] phones=new String[n];
                    for(int k=0;k<n;k++){
                        JSONArray pair=units.getJSONArray(k);
                        phones[k]=pair.getString(1);
                        if(pair.getString(0).length()>100||phones[k].length()>400)throw new IOException();
                    }
                    int gap=Math.max(0,Math.min(1200,item.getInt("gap")));
                    clip=model.render(profile,phones,speed,gap);
                }
                Models.check();
                for(int k=0;k<clip.starts.length;k++)cues.add(new int[]{count+clip.starts[k],firstWord+k});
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

    private static final int OVERLAY_ACCESS=91,BUBBLE_CONSENT=92;
    private String pendingBubble;
    private void startBubble(String mode){
        if(done||isFinishing()||pendingBubble!=null||!BubbleService.validMode(mode))return;
        if(BubbleService.switchMode(mode)){
            event("notice",0,"悬浮球方式已更新，无需重新授权");return;
        }
        pendingBubble=mode;
        try{
            if(Settings.canDrawOverlays(this))askForSharing();
            else startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:"+getPackageName())),OVERLAY_ACCESS);
        }catch(RuntimeException e){
            pendingBubble=null;
            event("notice",0,"请在系统设置中允许泰听显示悬浮窗，再试一次");
        }
    }
    private void askForSharing(){
        startActivityForResult(ProjectionSession.consent(this),BUBBLE_CONSENT);
    }
    @Override protected void onActivityResult(int request,int code,Intent data){
        super.onActivityResult(request,code,data);
        if(pendingBubble==null||done||isFinishing())return;
        try{
            if(request==OVERLAY_ACCESS){
                if(Settings.canDrawOverlays(this)){askForSharing();return;}
                event("notice",0,"未开启悬浮窗，仍可以使用单次扫屏");
            }else if(request==BUBBLE_CONSENT){
                if(code==RESULT_OK&&data!=null&&Settings.canDrawOverlays(this))
                    BubbleService.begin(this,pendingBubble,data);
                else event("notice",0,"已取消，未开启悬浮球");
            }else return;
        }catch(RuntimeException e){event("notice",0,"系统未能开启悬浮球，请尝试单次扫屏");}
        pendingBubble=null;
    }

    public final class Bridge {
        @JavascriptInterface public boolean configured(){return online.ready();}
        private boolean asset(String key){
            try(AssetFileDescriptor fd=getAssets().openFd(key)){return fd.getLength()>0;}
            catch(IOException e){return false;}
        }
        @JavascriptInterface public boolean hasLocal(){return asset("mt3.gguf");}
        @JavascriptInterface public boolean hasLite(){return asset("models/enc.onnx")&&asset("models/dec.onnx");}
        @JavascriptInterface public boolean scanning(){return MainActivity.this instanceof ScreenActivity;}
        @JavascriptInterface public boolean instant(){return quickScan();}
        @JavascriptInterface public String tapMode(){return MainActivity.this.tapMode();}
        @JavascriptInterface public void manualNext(){
            if(!MainActivity.this.tapMode().isEmpty())runOnUiThread(()->BubbleService.switchMode("pick"));
        }
        @JavascriptInterface public boolean canOverlay(){return Settings.canDrawOverlays(MainActivity.this);}
        @JavascriptInterface public String bubbleMode(){return BubbleService.currentMode();}
        @JavascriptInterface public void startBubble(String mode){
            if(!scanning())runOnUiThread(()->MainActivity.this.startBubble(mode));
        }
        @JavascriptInterface public void stopBubble(){
            runOnUiThread(()->{
                if(done||isFinishing())return;
                if(scanning())BubbleService.stopFromViewer((ScreenActivity)MainActivity.this);
                else BubbleService.stopActive();
            });
        }
        @JavascriptInterface public boolean needsNotification(){
            return Build.VERSION.SDK_INT>=33&&!getSystemService(NotificationManager.class).areNotificationsEnabled();
        }
        @JavascriptInterface public void bubbleNotification(){
            if(!scanning()&&needsNotification())runOnUiThread(()->
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},93));
        }
        @JavascriptInterface public void scanPhoto(){
            if(!scanning())runOnUiThread(()->startActivity(ScreenActivity.intent(MainActivity.this,ScreenActivity.PICK)));
        }
        @JavascriptInterface public void addTile(){
            if(!scanning())runOnUiThread(()->ScreenTile.add(MainActivity.this));
        }
        @JavascriptInterface public void exitScan(){if(scanning())runOnUiThread(MainActivity.this::finish);}
        @JavascriptInterface public boolean doubaoConfigured(){return doubao.ready();}
        @JavascriptInterface public void settings(){runOnUiThread(()->configure(false,false));}
        @JavascriptInterface public void keySettings(boolean ark,boolean activate){runOnUiThread(()->configure(ark,activate));}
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
        @JavascriptInterface public void releaseLocal(){
            runOnUiThread(()->{if(!done)cpu.submit(local::release);});
        }
        @JavascriptInterface public void contextGloss(int id,String text,String words){
            if(id<=0||text.length()>360||words.length()>240||!words.matches("[ก-๎]{2,36}( [|] [ก-๎]{2,36}){0,5}")){
                event("gloss",id,"");return;
            }
            runOnUiThread(()->{
                if(done)return;
                stopGloss();
                glossTask=cpu.submit(()->{
                    try{
                        JSONObject q=new JSONObject().put("wordHelp",true).put("text",words).put("context",text).put("thai",true);
                        event("gloss",id,local.translate(MainActivity.this,-id,q).getString("translation"));
                    }catch(InterruptedException ignored){}
                    catch(Exception e){event("gloss",id,"");}
                });
            });
        }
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
        @JavascriptInterface public boolean hasGoogleVoice(){return PhoneVoice.hasGoogle(MainActivity.this);}
        @JavascriptInterface public boolean hasMiniVoice(){return miniVoice.key.ready();}
        @JavascriptInterface public void voiceKey(){runOnUiThread(MainActivity.this::configureVoice);}
        @JavascriptInterface public void installThai(){
            runOnUiThread(()->{
                try{
                    startActivity(new Intent(android.speech.tts.TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)
                            .setPackage(PhoneVoice.GOOGLE));
                }catch(RuntimeException e){
                    event("notice",0,"请在系统的文字转语音设置中安装泰语数据");
                }
            });
        }
        @JavascriptInterface public void speak(int id,String text,float speed){
            speakVoice(id,text,speed,Vachana.FEMALE,false,false);
        }
        @JavascriptInterface public void speakVoice(int id,String text,float speed,String profile,boolean practice,boolean preview){
            if(text.length()>180000||profile==null||(!Vachana.supports(profile)&&!profile.matches("google|system|mmFemale|mmMale"))){
                event("voiceError",id,"请检查声音设置或分段朗读");event("ended",id,false);return;
            }
            runOnUiThread(()->{
                if(done||isFinishing())return;
                stopGloss();stopSpeech();
                speech=cpu.submit(()->play(id,text,Math.min(1f,Math.max(.6f,speed)),profile,practice,preview));
            });
        }
        @JavascriptInterface public void cancel(){runOnUiThread(MainActivity.this::stopTranslation);}
        @JavascriptInterface public void translate(int id,String payload,boolean cloud) {
            runOnUiThread(()->{
                if(done||isFinishing())return;
                stopGloss();
                stopTranslation();
                translation=(cloud?network:cpu).submit(()->{
                    try {
                        JSONObject input=new JSONObject(payload);
                        if(input.getString("text").length()>360||input.optString("context").length()>600)throw new IOException("请缩短消息");
                        JSONObject reply;
                        if(cloud){
                            String provider=input.optString("provider","deepseek");
                            if(!provider.equals("doubao")&&!provider.equals("deepseek"))throw new IOException("未知服务");
                            reply=(provider.equals("doubao")?doubao:online).translate(input);
                        }else if(input.optBoolean("large")){
                            if(models!=null)models.releaseTranslation();
                            reply=local.translate(MainActivity.this,id,input);
                        }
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
    private void stopTranslation(){
        if(translation==null)return;
        translation.cancel(true);
        translation=null;
        local.cancel();
        online.cancel();doubao.cancel();
    }
    private void stopSpeech(){
        if(speech!=null){speech.cancel(true);speech=null;}
        if(miniVoice!=null)miniVoice.cancel();
    }
    private void stopGloss(){
        if(glossTask!=null&&glossTask.cancel(true))local.cancelLookup();
        glossTask=null;
    }
    @Override public void onBackPressed(){
        if(web==null){finish();return;}
        web.evaluateJavascript("window.goBack && window.goBack()",v->{if(!"true".equals(v)){if(this instanceof ScreenActivity)finish();else moveTaskToBack(true);}});
    }
    @Override protected void onStart(){
        super.onStart();
        if(!(this instanceof ScreenActivity))BubbleService.observe(this);
    }
    @Override protected void onStop(){BubbleService.unobserve(this);super.onStop();stopGloss();stopSpeech();cpu.submit(()->{phoneVoice.close();if(models!=null)models.releaseVoice();if(miniVoice!=null)miniVoice.forget();local.release();});event("stopped",0,false);}
    @Override protected void onDestroy(){
        done=true;
        stopGloss();
        stopSpeech();
        stopTranslation();
        cpu.submit(()->{phoneVoice.close();local.release();try{if(models!=null)models.close();}catch(Exception ignored){}});
        cpu.shutdown();network.shutdownNow();
        if(web!=null)web.destroy();super.onDestroy();
    }
}
