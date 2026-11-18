package cn.zhixin.netwatch.rebuilt;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.net.TrafficStats;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.TextView;
import cn.zhixin.tools.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.*;

public class MonitorService extends Service {
 public static class State {
  public boolean running,vpn;public String ip="—",place="归属地待查询",ipDetail="尚未查询",detail="等待监测",mode="TCP",target="1.1.1.1",probe="等待探测";public int port=443,count,failed;public long started,rxTotal,txTotal;public double rx=-1,tx=-1,latency=Double.NaN,loss=Double.NaN,jitter=Double.NaN;public ArrayList<Float> history=new ArrayList<>();
 }
 public static State state=new State();
 private final Handler h=new Handler(Looper.getMainLooper());private final ExecutorService probes=Executors.newSingleThreadExecutor(),lookups=Executors.newSingleThreadExecutor();private final ProbeWindow window=new ProbeWindow();
 private boolean closed,probeBusy,ipBusy;private long rx=-1,tx=-1,prevTime,nextProbe,nextIp;private int generation,ticks;private String route="";
 private WindowManager wm;private TextView overlay;
 private final Runnable tick=new Runnable(){public void run(){if(closed)return;sample();h.postDelayed(this,1000);}};
 private SharedPreferences prefs(){return getSharedPreferences("settings",0);}
 public void onCreate(){super.onCreate();state=new State();state.running=true;state.started=SystemClock.elapsedRealtime();wm=(WindowManager)getSystemService(WINDOW_SERVICE);getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("monitor","实时网络监测",NotificationManager.IMPORTANCE_LOW));if(Build.VERSION.SDK_INT>=34)startForeground(11,notice(),ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);else startForeground(11,notice());h.post(tick);}
 public int onStartCommand(Intent i,int flags,int id){if(i!=null&&"STOP".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}if(i!=null&&"REFRESH".equals(i.getAction()))nextIp=0;if(i!=null&&"APPLY".equals(i.getAction())){generation++;reset();}overlay();return START_NOT_STICKY;}
 private void reset(){window.clear();state.count=0;state.failed=0;state.loss=Double.NaN;state.jitter=Double.NaN;state.latency=Double.NaN;state.probe="等待新探测";nextProbe=0;}
 private void sample(){
  long now=SystemClock.elapsedRealtime();String r=Net.route(this);state.vpn=Net.vpn(this);state.detail=Net.networkInfo(this);
  if(!route.equals(r)){route=r;generation++;reset();state.ip="—";state.place="网络变化，归属地待查询";state.ipDetail="等待重新查询";nextIp=0;rx=-1;tx=-1;}
  long a=TrafficStats.getTotalRxBytes(),b=TrafficStats.getTotalTxBytes();double seconds=(now-prevTime)/1000.0;
  if(a>=rx&&b>=tx&&rx>=0&&tx>=0&&seconds>0){state.rx=(a-rx)/seconds;state.tx=(b-tx)/seconds;state.rxTotal+=a-rx;state.txTotal+=b-tx;}else{state.rx=-1;state.tx=-1;}
  rx=a;tx=b;prevTime=now;if(state.rx>=0){state.history.add((float)state.rx);if(state.history.size()>60)state.history.remove(0);}
  state.target=prefs().getString("target","1.1.1.1");state.port=prefs().getInt("port",443);state.mode=prefs().getString("mode","TCP");
  if(!r.equals("无网络")){if(!probeBusy&&now>=nextProbe)probe();if(!ipBusy&&now>=nextIp)lookup();}
  if(overlay!=null)overlay.setText(compact());if(++ticks%3==0)getSystemService(NotificationManager.class).notify(11,notice());
 }
 private void lookup(){ipBusy=true;int gen=generation;state.ipDetail="多源查询中，最慢可能需要约一分钟…";lookups.submit(()->{IpLookup.Result result=IpLookup.query();h.post(()->{ipBusy=false;if(closed)return;if(gen!=generation){nextIp=0;return;}state.ip=result.ip;state.place=result.place;state.ipDetail=result.detail;nextIp=SystemClock.elapsedRealtime()+300000;});});}
 private void probe(){
  probeBusy=true;int gen=generation;String target=state.target,mode=state.mode;int port=state.port;
  probes.submit(()->{double ms=-1;String detail="";
   try{if(mode.equals("TCP")){long begin=SystemClock.elapsedRealtimeNanos();try(Socket s=new Socket()){s.connect(new InetSocketAddress(InetAddress.getByName(target),port),2500);ms=(SystemClock.elapsedRealtimeNanos()-begin)/1000000.0;}}
    else{java.lang.Process process=new ProcessBuilder("/system/bin/ping",target.contains(":")?"-6":"-4","-n","-c","1","-W","2",target).redirectErrorStream(true).start();try{if(!process.waitFor(3,TimeUnit.SECONDS)){process.destroyForcibly();detail="ICMP 超时 / 可能被屏蔽";}else{String output=Net.read(process.getInputStream(),4096);Matcher m=Pattern.compile("time[=<]([0-9.]+)\\s*ms").matcher(output);if(process.exitValue()==0&&m.find())ms=Double.parseDouble(m.group(1));else detail="ICMP 无响应或命令不可用，不代表 TCP 也失败";}}finally{process.destroy();}}
   }catch(Exception e){detail=Net.error(e);}final double elapsed=ms;final String message=detail;
   h.post(()->{probeBusy=false;if(closed)return;if(gen!=generation){nextProbe=0;return;}window.add(elapsed);state.count=window.size();state.failed=window.failed();state.loss=window.loss();state.jitter=window.jitter();state.latency=elapsed<0?Double.NaN:elapsed;state.probe=elapsed<0?message:"探测成功 · "+Net.stamp();nextProbe=SystemClock.elapsedRealtime()+3000;});
  });
 }
 private String compact(){return (state.vpn?"VPN · ":"")+"↓ "+ProbeWindow.rate(state.rx)+" ↑ "+ProbeWindow.rate(state.tx)+"\n"+state.mode+" "+ProbeWindow.num(state.latency,"ms")+" / 失败 "+ProbeWindow.num(state.loss,"%")+"\n"+state.ip+"\n"+state.place;}
 private Notification notice(){PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,MonitorService.class).setAction("STOP"),PendingIntent.FLAG_IMMUTABLE);return new Notification.Builder(this,"monitor").setSmallIcon(R.drawable.icon).setContentTitle("网络瞭望 2 · "+(state.vpn?"VPN":"普通网络")).setContentText("↓ "+ProbeWindow.rate(state.rx)+" ↑ "+ProbeWindow.rate(state.tx)).setStyle(new Notification.BigTextStyle().bigText(compact())).setContentIntent(open).addAction(new Notification.Action.Builder(null,"停止",stop).build()).setOngoing(true).setOnlyAlertOnce(true).build();}
 private void overlay(){boolean wanted=prefs().getBoolean("overlay",false)&&Settings.canDrawOverlays(this);if(!wanted){removeOverlay();return;}if(overlay!=null)return;overlay=new TextView(this);overlay.setTextColor(Ui.ACCENT);overlay.setTextSize(12);float d=getResources().getDisplayMetrics().density;overlay.setPadding((int)(12*d),(int)(8*d),(int)(12*d),(int)(8*d));overlay.setMaxWidth((int)(280*d));overlay.setBackground(Ui.shape(0xec142237,14*d));overlay.setText(compact());WindowManager.LayoutParams p=new WindowManager.LayoutParams(-2,-2,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,PixelFormat.TRANSLUCENT);p.gravity=Gravity.TOP|Gravity.START;p.x=10;p.y=140;overlay.setOnTouchListener(new View.OnTouchListener(){float x,y;int bx,by;boolean moved;public boolean onTouch(View v,android.view.MotionEvent e){if(e.getAction()==0){x=e.getRawX();y=e.getRawY();bx=p.x;by=p.y;moved=false;return true;}if(e.getAction()==2){float dx=e.getRawX()-x,dy=e.getRawY()-y;if(Math.abs(dx)+Math.abs(dy)>12)moved=true;p.x=Math.max(0,bx+(int)dx);p.y=Math.max(0,by+(int)dy);try{wm.updateViewLayout(v,p);}catch(Exception ignored){}return true;}if(e.getAction()==1){if(!moved)startActivity(new Intent(MonitorService.this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));return true;}return false;}});try{wm.addView(overlay,p);}catch(Exception e){overlay=null;state.probe="悬浮窗打开失败，请检查系统权限";}}
 private void removeOverlay(){if(overlay!=null){try{wm.removeView(overlay);}catch(Exception ignored){}overlay=null;}}
 public void onDestroy(){closed=true;generation++;h.removeCallbacksAndMessages(null);removeOverlay();probes.shutdownNow();lookups.shutdownNow();state.running=false;state.rx=-1;state.tx=-1;stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();}
 public IBinder onBind(Intent i){return null;}
}
