package cn.zhixin.tools;
import android.content.*;
import android.net.*;
import android.os.SystemClock;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.*;
import org.json.JSONObject;

public final class Net {
 private Net(){}
 // Bounded resolver pool: a stalled system DNS request cannot create unlimited threads.
 private static final ExecutorService DNS=new ThreadPoolExecutor(2,2,30,TimeUnit.SECONDS,new ArrayBlockingQueue<Runnable>(4),r->{Thread t=new Thread(r,"dns-probe");t.setDaemon(true);return t;},new ThreadPoolExecutor.AbortPolicy());
 public static String error(Throwable e){
  if(e instanceof ExecutionException&&e.getCause()!=null)return error(e.getCause());
  if(e instanceof UnknownHostException)return "DNS 解析失败";
  if(e instanceof SSLHandshakeException||e instanceof SSLPeerUnverifiedException)return "TLS 握手/证书校验失败";
  if(e instanceof TimeoutException||e instanceof SocketTimeoutException)return "连接或读取超时";
  if(e instanceof ConnectException)return "TCP 无法建立连接";
  if(e instanceof SocketException||e instanceof EOFException)return "连接被关闭或重置";
  if(e instanceof InterruptedException)return "检测已取消";
  if(e instanceof RejectedExecutionException)return "DNS 检测忙，请稍后重试";
  if(e instanceof IOException&&e.getMessage()!=null&&e.getMessage().matches("HTTP [0-9]{3}"))return e.getMessage();
  return e.getClass().getSimpleName();
 }
 public static InetAddress[] resolve(String host)throws Exception{
  Future<InetAddress[]> f=DNS.submit(()->InetAddress.getAllByName(host));
  try{return f.get(4,TimeUnit.SECONDS);}finally{if(!f.isDone())f.cancel(true);}
 }
 public static String read(InputStream in,int max)throws IOException{ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] block=new byte[512];int n;while(b.size()<max&&(n=in.read(block,0,Math.min(block.length,max-b.size())))!=-1)b.write(block,0,n);return new String(b.toByteArray(),"UTF-8");}
 public static JSONObject json(String address)throws Exception{
  URL u=new URL(address);resolve(u.getHost());
  HttpsURLConnection c=(HttpsURLConnection)u.openConnection();c.setConnectTimeout(5000);c.setReadTimeout(5000);c.setUseCaches(false);c.setInstanceFollowRedirects(false);c.setRequestProperty("User-Agent","AndroidConnectionTools/0.2");
  try{int status=c.getResponseCode();if(status!=200)throw new IOException("HTTP "+status);try(InputStream in=c.getInputStream()){return new JSONObject(read(in,16384));}}finally{c.disconnect();}
 }
 public static String route(Context context){ConnectivityManager c=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);Network n=c.getActiveNetwork();NetworkCapabilities cap=n==null?null:c.getNetworkCapabilities(n);return n==null?"无网络":n+"/vpn="+(cap!=null&&cap.hasTransport(NetworkCapabilities.TRANSPORT_VPN));}
 public static boolean vpn(Context context){ConnectivityManager c=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);Network n=c.getActiveNetwork();NetworkCapabilities cap=n==null?null:c.getNetworkCapabilities(n);return cap!=null&&cap.hasTransport(NetworkCapabilities.TRANSPORT_VPN);}
 public static String networkInfo(Context context){
  ConnectivityManager c=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);Network n=c.getActiveNetwork();NetworkCapabilities cap=n==null?null:c.getNetworkCapabilities(n);LinkProperties p=n==null?null:c.getLinkProperties(n);
  if(cap==null)return "无活动网络";
  String type=cap.hasTransport(NetworkCapabilities.TRANSPORT_VPN)?"VPN":cap.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)?"Wi-Fi":cap.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)?"移动网络":"其他网络";
  StringBuilder out=new StringBuilder("默认网络："+type+"\n系统验证联网："+cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)+"\n计费网络："+c.isActiveNetworkMetered());
  out.append("\n节省流量状态：").append(c.getRestrictBackgroundStatus()==ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED?"开启":c.getRestrictBackgroundStatus()==ConnectivityManager.RESTRICT_BACKGROUND_STATUS_WHITELISTED?"开启，本 App 在白名单":"关闭");
  if(p!=null){out.append("\n接口：").append(p.getInterfaceName()).append("\n系统报告 DNS：");for(InetAddress a:p.getDnsServers())out.append(a.getHostAddress()).append(" ");out.append("\n私人 DNS：").append(p.isPrivateDnsActive()?"活动":"未报告为活动");if(p.getPrivateDnsServerName()!=null)out.append("（").append(p.getPrivateDnsServerName()).append("）");out.append("\n本地地址：");for(LinkAddress a:p.getLinkAddresses())out.append(a.getAddress().getHostAddress()).append(" ");out.append("\nMTU：").append(p.getMtu());}
  return out.toString();
 }
 public static class Check {
  public final String host,stage,message;public final boolean transportOk;public final int status;public final long dns,tcp,tls,http;
  Check(String h,String s,String m,boolean ok,int code,long a,long b,long c,long d){host=h;stage=s;message=m;transportOk=ok;status=code;dns=a;tcp=b;tls=c;http=d;}
  public String display(){return host+"\n"+message+"\nDNS "+time(dns)+" · TCP "+time(tcp)+" · TLS "+time(tls)+" · HTTP "+time(http);}
  private String time(long n){return n<0?"—":n+" ms";}
 }
 public static Check probe(String host,String path){
  long dns=-1,tcp=-1,tls=-1,http=-1;String stage="DNS";Socket socket=null;
  try{
   long t=SystemClock.elapsedRealtime();InetAddress[] addresses=resolve(host);dns=SystemClock.elapsedRealtime()-t;stage="TCP";Exception last=null;t=SystemClock.elapsedRealtime();
   for(int i=0;i<Math.min(addresses.length,4);i++){if(Thread.currentThread().isInterrupted())throw new InterruptedException();socket=new Socket();try{socket.connect(new InetSocketAddress(addresses[i],443),2000);last=null;break;}catch(Exception e){last=e;socket.close();socket=null;}}
   if(socket==null)throw last==null?new ConnectException():last;tcp=SystemClock.elapsedRealtime()-t;stage="TLS";socket.setSoTimeout(4000);t=SystemClock.elapsedRealtime();
   SSLSocket ssl=(SSLSocket)((SSLSocketFactory)SSLSocketFactory.getDefault()).createSocket(socket,host,443,true);socket=ssl;SSLParameters params=ssl.getSSLParameters();params.setEndpointIdentificationAlgorithm("HTTPS");ssl.setSSLParameters(params);ssl.startHandshake();tls=SystemClock.elapsedRealtime()-t;stage="HTTP";t=SystemClock.elapsedRealtime();
   ssl.getOutputStream().write(("GET "+path+" HTTP/1.1\r\nHost: "+host+"\r\nUser-Agent: AndroidConnectionCheck/0.1\r\nConnection: close\r\n\r\n").getBytes("US-ASCII"));ssl.getOutputStream().flush();
   InputStream in=ssl.getInputStream();StringBuilder line=new StringBuilder();int ch;while(line.length()<1024&&(ch=in.read())!=-1&&ch!='\n')line.append((char)ch);http=SystemClock.elapsedRealtime()-t;
   String[] parts=line.toString().trim().split(" +");if(parts.length<2||!parts[0].startsWith("HTTP/"))throw new EOFException();int code=Integer.parseInt(parts[1]);
   String msg=code>=200&&code<400?"HTTPS 可达 · HTTP "+code:code==401||code==403||code==429?"网络/TLS 已通，但服务返回 HTTP "+code+"（鉴权、访问策略或限流，不能据此判定 App 可用）":"收到 HTTP "+code+"，服务端结果需进一步检查";
   return new Check(host,"HTTP",msg,true,code,dns,tcp,tls,http);
  }catch(Exception e){return new Check(host,stage,stage+" 阶段失败："+error(e),false,0,dns,tcp,tls,http);}finally{if(socket!=null)try{socket.close();}catch(Exception ignored){}}
 }
 public static String stamp(){return new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss",Locale.CHINA).format(new Date());}
}
