package cn.liutalk.thai;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.*;
import android.hardware.display.*;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.*;
import android.os.*;
import android.util.DisplayMetrics;
import android.view.Display;
import java.nio.ByteBuffer;

/** One grant, one display. No reader or output surface between explicit taps.
 * All session operations, including the system stop callback, use the main looper. */
final class ProjectionSession {
    interface Target {
        void captured(Bitmap image,int displayWidth,int displayHeight);
        void captureFailed(String message);
    }
    static Intent consent(Context ctx){
        MediaProjectionManager mgr=ctx.getSystemService(MediaProjectionManager.class);
        return Build.VERSION.SDK_INT>=34
            ?mgr.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay())
            :mgr.createScreenCaptureIntent();
    }
    static DisplayMetrics metrics(Context ctx){
        DisplayMetrics m=new DisplayMetrics();
        ctx.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m);
        return m;
    }
    private final Context context;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final Runnable stopped;
    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private Target target;
    private int w,h,dpi,realWidth,realHeight;
    private final MediaProjection.Callback callback=new MediaProjection.Callback(){
        @Override public void onStop(){
            if(projection!=null){close();stopped.run();}
        }
    };
    ProjectionSession(Context context,Intent grant,Runnable stopped){
        this.context=context;this.stopped=stopped;
        try{
            projection=context.getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,grant);
            if(projection==null)throw new IllegalStateException();
            projection.registerCallback(callback,handler);
            size();
            display=projection.createVirtualDisplay("ThaiFrame",w,h,dpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,null,null,handler);
            if(display==null)throw new IllegalStateException();
        }catch(RuntimeException e){close();throw e;}
    }
    private void size(){
        DisplayMetrics m=metrics(context);
        realWidth=m.widthPixels;realHeight=m.heightPixels;
        float scale=Math.min(1,2688f/Math.max(realWidth,realHeight));
        int width=Math.round(realWidth*scale),height=Math.round(realHeight*scale);
        if(display!=null&&(width!=w||height!=h||dpi!=m.densityDpi))display.resize(width,height,m.densityDpi);
        w=width;h=height;dpi=m.densityDpi;
    }
    void request(Target next,int delay){
        if(display==null||target!=null){next.captureFailed("扫屏暂不可用，请重试");return;}
        target=next;
        handler.postDelayed(begin,delay);
    }
    private final Runnable timeout=()->fail("未能取得画面，请重试或分享截图");
    private final Runnable begin=()->{
        try{
            size();
            reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);
            reader.setOnImageAvailableListener(this::frame,handler);
            display.setSurface(reader.getSurface());
            handler.postDelayed(timeout,4000);
        }catch(RuntimeException e){fail("无法读取当前页面，可尝试分享截图");}
    };
    private void frame(ImageReader source){
        if(source!=reader||target==null)return;
        Bitmap captured;
        try(Image img=source.acquireLatestImage()){
            if(img==null)return;
            Image.Plane p=img.getPlanes()[0];
            int width=img.getWidth(),height=img.getHeight(),stride=p.getRowStride();
            if(p.getPixelStride()!=4||width<2||height<2)throw new IllegalStateException();
            ByteBuffer buf=p.getBuffer();
            captured=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
            if(stride==width*4)captured.copyPixelsFromBuffer(buf);
            else{
                ByteBuffer tight=ByteBuffer.allocateDirect(width*height*4);
                for(int y=0;y<height;y++){
                    buf.limit(y*stride+width*4);buf.position(y*stride);
                    tight.put(buf);
                }
                tight.flip();captured.copyPixelsFromBuffer(tight);
            }
        }catch(RuntimeException e){fail("未能取得画面，请改用截图");return;}
        Target to=target;
        cancel();
        if(display!=null)to.captured(captured,realWidth,realHeight);
        else captured.recycle();
    }
    private void fail(String reason){
        Target to=target;
        cancel();
        if(to!=null&&display!=null)to.captureFailed(reason);
    }
    void cancel(){
        handler.removeCallbacks(begin);handler.removeCallbacks(timeout);
        target=null;
        if(reader==null)return;
        ImageReader old=reader;reader=null;
        try{
            if(display!=null)display.setSurface(null);
        }catch(RuntimeException e){
            // A failed detach must never leave a live reader in the background.
            close();stopped.run();
        }finally{old.close();}
    }
    void close(){
        VirtualDisplay vd=display;display=null;
        if(vd!=null)try{vd.release();}catch(RuntimeException ignored){}
        cancel();
        MediaProjection mp=projection;projection=null;
        if(mp!=null){
            mp.unregisterCallback(callback);
            try{mp.stop();}catch(RuntimeException ignored){}
        }
    }
}
