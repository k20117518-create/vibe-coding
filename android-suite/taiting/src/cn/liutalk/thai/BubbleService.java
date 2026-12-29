package cn.liutalk.thai;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.os.*;
import android.provider.Settings;
import android.widget.Toast;

/** Non-restarting service for a user-started, visible sharing session. */
public final class BubbleService extends Service {
    private static final String STOP="cn.liutalk.thai.STOP_BUBBLE",CHANNEL="bubble-screen";
    private static final int NOTICE=19;
    private static volatile BubbleService active;
    // The visible home screen observes the live session, including stops from the
    // ball, the notification, screen lock, or Android's sharing indicator.
    private static MainActivity home;
    static void observe(MainActivity activity){home=activity;changed();}
    static void unobserve(MainActivity activity){if(home==activity)home=null;}
    private static void changed(){if(home!=null)home.event("bubble",0,currentMode());}
    private volatile String mode="";
    private final Handler main=new Handler(Looper.getMainLooper());
    private ProjectionSession session;
    private ScanBubble ball;
    private ScreenActivity client;
    private boolean watching,launching,ending;
    private final BroadcastReceiver screenOff=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
            if(Intent.ACTION_SCREEN_OFF.equals(intent.getAction()))shutdown(null);
        }
    };
    static boolean validMode(String key){
        return "pick".equals(key)||"lite".equals(key)||"local".equals(key)||
                "deepseek".equals(key)||"doubao".equals(key);
    }
    static String currentMode(){
        BubbleService live=active;
        return live==null?"":live.mode;
    }
    static void stopActive(){
        if(active!=null)active.shutdown("已关闭悬浮球，屏幕共享已停止");
    }
    static void stopFromViewer(ScreenActivity viewer){
        // A stale viewer must never stop a newer sharing session.
        if(active!=null&&active.client==viewer)stopActive();
    }
    static boolean switchMode(String next){
        if(active==null||!validMode(next))return false;
        active.mode=next;
        active.notifySession();changed();
        return true;
    }
    static void begin(Activity owner,String choice,Intent grant){
        if(!validMode(choice)||active!=null)return;
        owner.startForegroundService(new Intent(owner,BubbleService.class)
                .putExtra("mode",choice).putExtra("grant",grant));
    }
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public int onStartCommand(Intent in,int flags,int id){
        if(in==null||STOP.equals(in.getAction())){shutdown(null);return START_NOT_STICKY;}
        if(active!=null||ending)return START_NOT_STICKY;
        mode=in.getStringExtra("mode");
        Intent grant=in.getParcelableExtra("grant");
        try{
            if(!validMode(mode)||grant==null||!Settings.canDrawOverlays(this)||locked())
                throw new IllegalStateException();
            notifySession();
            session=new ProjectionSession(this,grant,()->shutdown("共享已结束，悬浮球已关闭"));
            IntentFilter filter=new IntentFilter(Intent.ACTION_SCREEN_OFF);
            if(Build.VERSION.SDK_INT>=33)registerReceiver(screenOff,filter,RECEIVER_NOT_EXPORTED);
            else registerReceiver(screenOff,filter);
            watching=true;
            ball=new ScanBubble(this,this::launch,BubbleService::stopActive,
                    ()->shutdown("未能显示悬浮球，请检查悬浮窗权限"));
            active=this;
            ball.show();changed();
        }catch(RuntimeException e){shutdown("悬浮球未能开启，请检查悬浮窗权限并重试");}
        return START_NOT_STICKY;
    }
    private void notifySession(){
        NotificationManager manager=getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"悬浮球扫屏",NotificationManager.IMPORTANCE_LOW));
        PendingIntent stop=PendingIntent.getService(this,NOTICE,new Intent(this,BubbleService.class)
                .setAction(STOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent open=PendingIntent.getActivity(this,NOTICE,new Intent(this,MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        String note="pick".equals(mode)?"点球高亮后手选":"deepseek".equals(mode)?"点球用 DeepSeek 译全屏":
                "doubao".equals(mode)?"点球用豆包译全屏":"点球在本机译全屏";
        Notification.Builder b=new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.scan)
                .setContentTitle("泰听悬浮球 · 共享中").setContentText(note+"，点球后可关闭悬浮球")
                .setContentIntent(open).setOngoing(true).setShowWhen(false)
                .addAction(new Notification.Action.Builder(null,"停止共享",stop).build());
        if(Build.VERSION.SDK_INT>=31)b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        if(Build.VERSION.SDK_INT>=29)startForeground(NOTICE,b.build(),ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(NOTICE,b.build());
    }
    private boolean locked(){
        return !getSystemService(PowerManager.class).isInteractive()||
            getSystemService(KeyguardManager.class).isKeyguardLocked();
    }
    private final Runnable launchTimeout=()->{
        launching=false;
        Toast.makeText(this,"无法打开扫屏，请在系统设置中允许泰听弹出界面",Toast.LENGTH_LONG).show();
    };
    private void launch(){
        if(ending||launching||client!=null)return;
        if(locked()||!Settings.canDrawOverlays(this)){shutdown(null);return;}
        // Launch directly from a click while the small overlay is still visible.
        // The transparent viewer will hide the ball before attaching the reader.
        launching=true;
        try{
            startActivity(ScreenActivity.intent(this,ScreenActivity.BUBBLE));
            main.postDelayed(launchTimeout,3500);
        }catch(RuntimeException e){launchTimeout.run();}
    }
    static String attach(ScreenActivity viewer,boolean fromBall){
        BubbleService live=active;
        if(live==null||live.client!=null||live.locked()||(fromBall&&!live.launching))return "";
        live.main.removeCallbacks(live.launchTimeout);
        live.launching=false;
        live.client=viewer;
        live.ball.hide();
        // An ordinary tile tap always keeps its existing, manual selection policy.
        return fromBall?live.mode:"pick";
    }
    static void request(ScreenActivity viewer,boolean fromBall){
        BubbleService live=active;
        if(live==null||live.client!=viewer||live.locked()){viewer.finish();return;}
        live.session.request(viewer,fromBall?100:460);
    }
    static void detach(ScreenActivity viewer){
        BubbleService live=active;
        if(live==null||live.client!=viewer)return;
        live.client=null;
        live.session.cancel();
        if(live.ending)return;
        if(live.locked()||!Settings.canDrawOverlays(live))live.shutdown(null);
        else live.ball.show();
    }
    @Override public void onConfigurationChanged(Configuration config){
        super.onConfigurationChanged(config);
        if(ending||ball==null)return;
        if(client!=null)client.finish();
        ball.reposition();
    }
    private void shutdown(String message){
        if(ending)return;
        ending=true;
        if(active==this){active=null;changed();}
        main.removeCallbacksAndMessages(null);
        if(watching){unregisterReceiver(screenOff);watching=false;}
        if(ball!=null){ball.remove();ball=null;}
        if(session!=null){session.close();session=null;}
        if(client!=null){client.finish();client=null;}
        stopForeground(STOP_FOREGROUND_REMOVE);
        if(message!=null)Toast.makeText(this,message,Toast.LENGTH_SHORT).show();
        stopSelf();
    }
    @Override public void onDestroy(){shutdown(null);super.onDestroy();}
}
