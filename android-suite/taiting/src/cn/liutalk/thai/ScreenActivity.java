package cn.liutalk.thai;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.util.concurrent.Future;

/** A separate, transient task. Keep the window transparent until the output surface is detached. */
public final class ScreenActivity extends MainActivity implements ProjectionSession.Target {
    static final String PICK="cn.liutalk.thai.PICK", CAPTURE="cn.liutalk.thai.CAPTURE";
    static final String BUBBLE="cn.liutalk.thai.BUBBLE";
    private static final int SCREEN=81,PHOTO=82;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private boolean bound,started,scanning,ready;
    private boolean instant;
    private int displayWidth,displayHeight;
    private ProjectionSession single;
    private volatile String bubbleMode="";
    private boolean attached,awaitingResume;
    private Intent grant;
    private volatile byte[] jpeg;
    private JSONObject preview,result;
    private Future<?> recognition;

    static Intent intent(Context ctx,String action){
        return new Intent(ctx,ScreenActivity.class).setAction(action)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK|Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS|Intent.FLAG_ACTIVITY_NO_ANIMATION);
    }
    @Override protected void startView(Bundle saved){
        if(saved!=null){finish();return;}
        if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
        Intent in=getIntent();
        boolean shared=Intent.ACTION_SEND.equals(in.getAction());
        if(!shared&&!new ComponentName(this,ScreenActivity.class).equals(in.getComponent())){finish();return;}
        try{
            if(shared){
                Uri uri=in.getParcelableExtra(Intent.EXTRA_STREAM);
                if(uri==null&&in.getClipData()!=null&&in.getClipData().getItemCount()>0)uri=in.getClipData().getItemAt(0).getUri();
                startRead(null,uri);
            }else if(PICK.equals(in.getAction())){
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*")
                    .addCategory(Intent.CATEGORY_OPENABLE),PHOTO);
            }else if((CAPTURE.equals(in.getAction())||BUBBLE.equals(in.getAction()))&&!getSystemService(KeyguardManager.class).isKeyguardLocked()){
                instant=true;
                if(Build.VERSION.SDK_INT>=34){
                    overrideActivityTransition(OVERRIDE_TRANSITION_OPEN,0,0);
                    overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE,0,0);
                }else overridePendingTransition(0,0);
                boolean ball=BUBBLE.equals(in.getAction());
                if(ball||!BubbleService.currentMode().isEmpty()){
                    bubbleMode=BubbleService.attach(this,ball);
                    if(bubbleMode.isEmpty()){finish();return;}
                    attached=awaitingResume=true;
                }else startActivityForResult(ProjectionSession.consent(this),SCREEN);
            }else finish();
        }catch(RuntimeException e){fail("无法打开扫屏，请尝试从相册分享一张截图给泰听");}
    }
    @Override protected void onResume(){
        super.onResume();
        if(awaitingResume&&!isFinishing()){
            awaitingResume=false;
            BubbleService.request(this,BUBBLE.equals(getIntent().getAction()));
        }
    }
    @Override protected String tapMode(){return bubbleMode;}
    @Override public void onActivityResult(int request,int code,Intent data){
        super.onActivityResult(request,code,data);
        if(code!=RESULT_OK||data==null){finish();return;}
        if(request==PHOTO){startRead(null,data.getData());return;}
        if(request!=SCREEN)return;
        grant=data;
        // Let the system consent dialog and quick settings shade disappear first.
        handler.postDelayed(()->{
            if(isFinishing()||done)return;
            try{
                Intent i=new Intent(this,FrameService.class);
                startForegroundService(i);started=true;
                bound=bindService(i,connection,BIND_AUTO_CREATE);
                if(!bound){fail("无法开始扫屏，请改用分享截图");return;}
                handler.postDelayed(()->fail("扫屏超时，请重新点快捷开关"),6000);
            }catch(RuntimeException e){fail("系统未允许扫屏，请尝试分享截图");}
        },450);
    }
    private final ServiceConnection connection=new ServiceConnection(){
        @Override public void onServiceDisconnected(ComponentName name){if(!scanning)fail("扫屏已停止");}
        @Override public void onServiceConnected(ComponentName name,IBinder binder){
            if(!bound||grant==null||isFinishing()||done)return;
            try{
                single=new ProjectionSession(ScreenActivity.this,grant,()->fail("已停止扫屏"));
                grant=null;
                single.request(ScreenActivity.this,0);
            }catch(RuntimeException e){fail("无法读取当前页面，可尝试分享截图");}
        }
    };
    @Override public void captureFailed(String reason){fail(reason);}
    @Override public void captured(Bitmap captured,int width,int height){
        if(isFinishing()||done||scanning){captured.recycle();return;}
        displayWidth=width;displayHeight=height;
        endCapture();
        // The transparent system bars are over the previous app, which may be dark.
        View decor=getWindow().getDecorView();
        int flags=decor.getSystemUiVisibility();
        if(darkEdge(captured,0))flags&=~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if(darkEdge(captured,captured.getHeight()-1))flags&=~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(flags);
        startRead(captured,null);
    }
    private boolean darkEdge(Bitmap image,int y){
        double sum=0;
        for(int i=0;i<12;i++)sum+=Color.luminance(image.getPixel(i*image.getWidth()/12,y));
        return sum/12<.42;
    }
    private void endCapture(){
        handler.removeCallbacksAndMessages(null);
        grant=null;
        if(single!=null){single.close();single=null;}
        if(bound){unbindService(connection);bound=false;}
        if(started){stopService(new Intent(this,FrameService.class));started=false;}
    }
    private void fail(String message){
        endCapture();
        if(done||isFinishing())return;
        Toast.makeText(this,message,Toast.LENGTH_LONG).show();finish();
    }
    private Bitmap photo(Uri uri)throws IOException{
        if(uri==null||!"content".equals(uri.getScheme()))throw new IOException();
        BitmapFactory.Options o=new BitmapFactory.Options();
        o.inJustDecodeBounds=true;
        try(InputStream in=getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,o);}
        if(o.outWidth<2||o.outHeight<2||o.outWidth>64000||o.outHeight>64000)throw new IOException();
        o.inJustDecodeBounds=false;
        o.inSampleSize=1;
        while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>16000||
              ((long)o.outWidth*o.outHeight)/(o.inSampleSize*o.inSampleSize)>9000000)o.inSampleSize*=2;
        try(InputStream in=getContentResolver().openInputStream(uri)){
            return BitmapFactory.decodeStream(in,null,o);
        }
    }
    private void startRead(Bitmap frame,Uri uri){
        scanning=true;
        if(!instant)getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xfff6f7f2));
        initView();
        recognition=cpu.submit(()->{
            try{
                Bitmap img=frame==null?photo(uri):frame;
                if(img==null||img.getWidth()<2||img.getHeight()<2)throw new IOException();
                int w=img.getWidth(),h=img.getHeight();
                int[] pixels=new int[w*h];
                img.getPixels(pixels,0,w,0,0,w,h);
                try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    if(!img.compress(Bitmap.CompressFormat.JPEG,94,out))throw new IOException();
                    jpeg=out.toByteArray();
                }finally{img.recycle();}
                Models.check();
                JSONObject size=new JSONObject().put("width",w).put("height",h);
                runOnUiThread(()->{if(!done){preview=size;deliver();}});
                JSONArray lines=new JSONArray();
                for(ThaiOcr.Line l:new ThaiOcr(modelFiles(),pixels,w,h).run()){
                    if(l.isThai())lines.put(new JSONObject().put("x",l.left).put("y",l.top).put("w",l.width())
                       .put("h",l.height()).put("text",l.text).put("score",(double)l.confidence));
                }
                JSONObject data=new JSONObject().put("width",w).put("height",h).put("lines",lines);
                runOnUiThread(()->{if(!done){result=data;deliver();}});
            }catch(InterruptedException ignored){}
            catch(Exception e){runOnUiThread(()->{if(!done)fail("未能读取或识别图片，请在泰听里重新选图");});}
        });
    }
    private void deliver(){
        if(!ready||isFinishing()||done)return;
        if(preview!=null){
            if(instant&&web.getWidth()>0&&web.getHeight()>0){
                int[] pos=new int[2];
                web.getLocationOnScreen(pos);
                try{
                    // The captured display includes system bars. Position it underneath
                    // the inset WebView without rescaling the app's original viewport.
                    preview.put("viewport",new JSONObject()
                        .put("x",pos[0]).put("y",pos[1]).put("w",web.getWidth()).put("h",web.getHeight())
                        .put("displayW",displayWidth).put("displayH",displayHeight));
                }catch(JSONException ignored){}
            }
            event("scanPreview",0,preview);preview=null;
        }
        if(result!=null){event("scan",0,result);result=null;}
    }
    @Override protected void viewReady(){ready=true;deliver();}
    @Override protected boolean quickScan(){return instant;}
    @Override public void finish(){
        super.finish();
        if(instant&&Build.VERSION.SDK_INT<34)overridePendingTransition(0,0);
    }
    @Override protected byte[] screenImage(){return jpeg;}
    @Override protected void onPause(){
        super.onPause();
        // A tap must not capture some other app if the user leaves during the delay.
        if(attached&&!scanning){
            attached=false;BubbleService.detach(this);finish();
        }
    }
    @Override protected void onStop(){
        super.onStop();
        if(attached||scanning||grant!=null||started){endCapture();finish();}
    }
    @Override protected void onDestroy(){
        endCapture();
        if(attached){attached=false;BubbleService.detach(this);}
        if(recognition!=null)recognition.cancel(true);
        jpeg=null;result=null;
        super.onDestroy();
    }
}
