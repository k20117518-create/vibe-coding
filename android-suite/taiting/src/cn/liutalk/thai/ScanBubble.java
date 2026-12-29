package cn.liutalk.thai;

import android.content.*;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.util.DisplayMetrics;
import android.view.*;
import android.widget.*;

/** One circular control. No extra touch area below it while reading other apps. */
final class ScanBubble {
    private final WindowManager manager;
    private final WindowManager.LayoutParams params;
    private final ImageView view;
    private final SharedPreferences placement;
    private final Runnable failed;
    private final int slop;
    private final float density;
    private float downX,downY;
    private int originX,originY,minY,maxX,maxY;
    private boolean attached,dragging,held;
    private final Runnable hold=new Runnable(){
        @Override public void run(){
            if(!attached||!view.isPressed()||dragging)return;
            held=true;
            view.performLongClick();
        }
    };
    ScanBubble(Context service,Runnable click,Runnable close,Runnable failed){
        this.failed=failed;
        Context ctx=service;
        if(Build.VERSION.SDK_INT>=30){
            Display display=service.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
            ctx=service.createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,null);
        }
        manager=ctx.getSystemService(WindowManager.class);
        density=ctx.getResources().getDisplayMetrics().density;
        slop=ViewConfiguration.get(ctx).getScaledTouchSlop();
        placement=service.getSharedPreferences("bubble-position",Context.MODE_PRIVATE);
        int size=dp(48);
        params=new WindowManager.LayoutParams(size,size,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE|WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL|
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,PixelFormat.TRANSLUCENT);
        params.setTitle("泰听悬浮球");
        params.gravity=Gravity.TOP|Gravity.LEFT;
        view=new ImageView(ctx);
        view.setContentDescription("泰听悬浮球，点按扫屏，长按停止共享");
        GradientDrawable shape=new GradientDrawable();
        shape.setShape(GradientDrawable.OVAL);
        shape.setColor(0xff006653);shape.setStroke(dp(1.5f),0xffcfefdf);
        view.setBackground(shape);
        view.setImageResource(R.drawable.scan);
        view.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int inset=dp(10);
        view.setPadding(inset,inset,inset,inset);
        view.setAlpha(.91f);
        view.setOnClickListener(v->click.run());
        view.setOnLongClickListener(v->{close.run();return true;});
        view.setOnTouchListener(this::touch);
    }
    private int dp(float value){return Math.round(density*value);}
    private boolean touch(View v,MotionEvent e){
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_DOWN:
                downX=e.getRawX();downY=e.getRawY();originX=params.x;originY=params.y;
                held=dragging=false;v.setPressed(true);v.setAlpha(1);
                v.postDelayed(hold,730);
                return true;
            case MotionEvent.ACTION_MOVE:
                if(held||!v.isPressed())return true;
                float dx=e.getRawX()-downX,dy=e.getRawY()-downY;
                if(!dragging&&Math.hypot(dx,dy)<slop)return true;
                dragging=true;v.removeCallbacks(hold);
                params.x=Math.max(0,Math.min(maxX,originX+Math.round(dx)));
                params.y=Math.max(minY,Math.min(maxY,originY+Math.round(dy)));
                update();
                break;
            case MotionEvent.ACTION_UP:
                boolean tap=v.isPressed()&&!dragging&&!held;
                reset();
                if(tap)v.performClick();
                else if(dragging){
                    placement.edit().putBoolean("left",params.x<maxX/2)
                            .putFloat("y",(params.y-minY)/(float)Math.max(1,maxY-minY)).apply();
                    reposition();
                }
                break;
            case MotionEvent.ACTION_POINTER_DOWN:
            case MotionEvent.ACTION_CANCEL:
                reset();dragging=false;reposition();break;
        }
        return true;
    }
    private void reset(){
        view.removeCallbacks(hold);
        view.setPressed(false);view.setAlpha(.91f);
    }
    void reposition(){
        DisplayMetrics m=ProjectionSession.metrics(view.getContext());
        minY=dp(47);
        maxY=Math.max(minY,m.heightPixels-params.height-dp(67));
        maxX=Math.max(0,m.widthPixels-params.width-dp(4));
        params.x=placement.getBoolean("left",false)?dp(4):maxX;
        params.y=minY+Math.round((maxY-minY)*placement.getFloat("y",.42f));
        update();
    }
    private void update(){
        if(attached)try{manager.updateViewLayout(view,params);}catch(RuntimeException e){failed.run();}
    }
    void show(){
        try{
            if(!attached){
                reposition();
                manager.addView(view,params);
                attached=true;
            }
            view.setVisibility(View.VISIBLE);
        }catch(RuntimeException e){failed.run();}
    }
    void hide(){reset();view.setVisibility(View.INVISIBLE);}
    void remove(){
        reset();
        if(attached){
            attached=false;
            try{manager.removeViewImmediate(view);}catch(RuntimeException ignored){}
        }
    }
}
