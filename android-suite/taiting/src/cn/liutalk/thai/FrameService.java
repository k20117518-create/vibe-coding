package cn.liutalk.thai;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Started after consent, bound only until the single frame is obtained. */
public final class FrameService extends Service {
    @Override public void onCreate(){
        super.onCreate();
        String id="screen-translation";
        getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(id,"单次扫屏",NotificationManager.IMPORTANCE_LOW));
        Notification n=new Notification.Builder(this,id).setSmallIcon(R.drawable.scan)
                .setContentTitle("泰听正在截取当前画面").setContentText("截取一帧后自动停止").setOngoing(true).build();
        if(Build.VERSION.SDK_INT>=29)startForeground(17,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(17,n);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){return START_NOT_STICKY;}
    @Override public IBinder onBind(Intent intent){return new Binder();}
    @Override public void onDestroy(){stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
}
