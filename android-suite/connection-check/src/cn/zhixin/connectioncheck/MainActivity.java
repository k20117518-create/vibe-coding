package cn.zhixin.connectioncheck;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.net.*;
import android.os.*;
import android.provider.Settings;
import android.webkit.WebView;
import android.widget.*;
import cn.zhixin.tools.*;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Ui {
 private TextView components,system,network,progress,result,comparison;private Button plain,vpn,cancel;
 private final ExecutorService executor=Executors.newSingleThreadExecutor();private Future<?> future;private int run;private boolean busy;private String localReport="",lastReport="",conclusion="尚未进行联网体检";private int gmsState;
 private SharedPreferences prefs(){return getSharedPreferences("reports",0);}
 private final String[] packages={"com.google.android.gms","com.google.android.gsf","com.android.vending","com.google.android.gsf.login","com.google.android.webview","com.android.chrome","com.openai.chatgpt"};
 private final String[] labels={"Google Play 服务（核心）","Google 服务框架","Google Play 商店","旧版 Google 账号管理组件（可选）","Google WebView（可由其他实现替代）","Chrome（可选）","ChatGPT（用于查看版本）"};
 public void onCreate(Bundle b){super.onCreate(b);layout("ANDROID CONNECTION CHECK / 01","安卓连接体检","先找证据，再判断是组件还是网络问题");
  LinearLayout c=card("体检范围");body(c,"检查谷歌组件的可见安装状态、网络路径和连接阶段。无需 Root，不修改系统、不安装谷歌框架，不读取你的 Google 账号。\n所有联网结果只代表本体检 App；Clash 分应用规则可能让 ChatGPT 走另一条路线。");button(c,"刷新本机状态",this::local);
  c=card("谷歌组件与应用");components=body(c,"");button(c,"打开 Google Play 服务详情",()->appDetails("com.google.android.gms"));button(c,"打开 Play 商店详情",()->appDetails("com.android.vending"));
  c=card("系统与后台条件");system=body(c,"");button(c,"打开账号设置（查看 Google 服务开关）",()->open(new Intent(Settings.ACTION_SYNC_SETTINGS)));button(c,"打开日期和时间",()->open(new Intent(Settings.ACTION_DATE_SETTINGS)));button(c,"打开电池优化列表",()->open(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)));button(c,"打开 ChatGPT 应用详情",()->appDetails("com.openai.chatgpt"));
  c=card("网络路径");network=body(c,"");button(c,"打开 VPN 设置",()->open(new Intent(Settings.ACTION_VPN_SETTINGS)));button(c,"打开系统无线网络设置",()->open(new Intent(Settings.ACTION_WIRELESS_SETTINGS)));
  c=card("连接测试 · VPN 前后对比");body(c,"测试公开的基础网页、Google 连通性/账号页面、ChatGPT 网站及 IP 查询服务。逐项测量 DNS、TCP、TLS 和 HTTP；不会登录账号。HTTP 403 / 429 与完全断网会分开显示。一次体检可能需要 1–2 分钟。");
  plain=button(c,"关闭 VPN 后测一次",()->requestScan(false));vpn=button(c,"开启 VPN 后测一次",()->requestScan(true));cancel=button(c,"停止本次检测",this::stop);progress=body(c,"尚未开始");result=body(c,"");comparison=body(c,"");button(c,"复制诊断报告（包含网络信息）",()->copy(report()));button(c,"清除本机保存的对比报告",()->new AlertDialog.Builder(this).setTitle("清除报告？").setMessage("仅删除本体检 App 内保存的两份检测报告和摘要，不修改系统配置。").setPositiveButton("清除",(d,w)->{prefs().edit().remove("plain").remove("vpn").remove("plainSummary").remove("vpnSummary").apply();compare();}).setNegativeButton("取消",null).show());
  c=card("需要你手动确认的项目");body(c,"① 荣耀 Google Play 服务开关：通常在设置 → 用户和账户；不同系统版本以实际菜单为准。组件已安装不代表这个开关一定开启。\n② Play Protect 认证：Play 商店 → 头像 → 设置 → 关于 → Play Protect 认证。本 App 无法直接读出认证结果。\n③ Google 账号登录、Play Integrity 和推送注册：本 App 不测试，网络可达不等于这些功能正常。\n④ 若前台正常、锁屏后断连：检查目标 App、Google Play 服务和 Clash 的应用启动管理/后台限制；本 App 不能读取其他 App 的完整省电策略。\n⑤ 谷歌组件版本已显示，但不自动判定是否最新或签名是否官方，避免误判。");button(c,"查看 Play Protect 认证说明",()->open(new Intent(Intent.ACTION_VIEW,Uri.parse("https://support.google.com/android/answer/7165974?hl=zh-Hans"))));body(c,"只根据当前用户/资料空间可见的组件做检查，不能检查微信分身等其他资料空间。尚未在荣耀真机验证；结果用于排查，不提供“框架完整性已通过”的保证。");local();compare();
 }
 private void appDetails(String pkg){open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+pkg)));}
 private String setting(String key){try{return Settings.Global.getInt(getContentResolver(),key)==1?"开启":"关闭";}catch(Exception e){return "系统未提供";}}
 private void local(){
  PackageManager pm=getPackageManager();StringBuilder comps=new StringBuilder();gmsState=0;
  for(int i=0;i<packages.length;i++){comps.append(labels[i]).append("\n");try{PackageInfo p=pm.getPackageInfo(packages[i],PackageManager.MATCH_DISABLED_COMPONENTS);boolean enabled=p.applicationInfo!=null&&p.applicationInfo.enabled;int e=pm.getApplicationEnabledSetting(packages[i]);if(e==PackageManager.COMPONENT_ENABLED_STATE_DISABLED||e==PackageManager.COMPONENT_ENABLED_STATE_DISABLED_USER||e==PackageManager.COMPONENT_ENABLED_STATE_DISABLED_UNTIL_USED)enabled=false;comps.append(enabled?"已安装，启用":"已安装，禁用").append(" · ").append(p.versionName==null?"版本未知":p.versionName);if(p.applicationInfo!=null&&(p.applicationInfo.flags&ApplicationInfo.FLAG_SUSPENDED)!=0)comps.append(" · 系统标记为暂停");if(i==0)gmsState=enabled?1:-1;}catch(PackageManager.NameNotFoundException e){comps.append("当前用户未检测到；不等于其他空间未安装");if(i==0)gmsState=-2;}catch(Exception e){comps.append("系统限制，无法确认");}comps.append("\n\n");}
  components.setText(comps.toString());PowerManager power=(PowerManager)getSystemService(POWER_SERVICE);ActivityManager activity=(ActivityManager)getSystemService(ACTIVITY_SERVICE);
  String web;try{PackageInfo p=WebView.getCurrentWebViewPackage();web=p==null?"未报告 WebView 提供者":p.packageName+" / "+p.versionName;}catch(Exception e){web="无法读取";}
  String sys="机型："+Build.MANUFACTURER+" "+Build.MODEL+"\nAndroid："+Build.VERSION.RELEASE+" / API "+Build.VERSION.SDK_INT+"\n安全补丁："+Build.VERSION.SECURITY_PATCH+"\n系统时间："+Net.stamp()+"\n时区："+TimeZone.getDefault().getID()+"\n自动日期时间："+setting(Settings.Global.AUTO_TIME)+"\n自动时区："+setting(Settings.Global.AUTO_TIME_ZONE)+"\n省电模式："+(power.isPowerSaveMode()?"开启":"关闭")+"\n本体检 App 电池优化："+(power.isIgnoringBatteryOptimizations(getPackageName())?"已豁免":"未豁免")+"\n本体检 App 后台受限："+activity.isBackgroundRestricted()+"\n当前 WebView："+web+"\n\n自动时间开关不能证明时间准确；其他 App 的电池策略需在系统设置核对。";
  system.setText(sys);String net=Net.networkInfo(this);network.setText(net);localReport="【谷歌组件】\n"+comps+"【系统】\n"+sys+"\n【网络】\n"+net;
 }
 private void requestScan(boolean expectedVpn){if(busy)return;boolean actual=Net.vpn(this);if(actual!=expectedVpn){info("先切换网络状态",expectedVpn?"请先连接 VPN，并确保体检 App 经过 VPN，再点击此按钮。":"请先关闭 VPN，再点击此按钮。若手机有 VPN 图标而这里未检测到，可能是体检 App 被分应用规则排除了。");return;}
  if(!prefs().getBoolean("consent",false))new AlertDialog.Builder(this).setTitle("联网体检说明").setMessage("测试会连接 www.honor.com、www.gstatic.com、accounts.google.com、chatgpt.com 和 api.ipify.org。目标网站会看到测试请求来源 IP。测试不发送设备报告、不使用账号密码，也不上传本机应用列表。两份对比报告只保存在本机；复制分享由你决定。").setPositiveButton("开始",(d,w)->{prefs().edit().putBoolean("consent",true).apply();scan(expectedVpn);}).setNegativeButton("取消",null).show();else scan(expectedVpn);
 }
 private void scan(boolean isVpn){local();busy=true;plain.setEnabled(false);vpn.setEnabled(false);int id=++run;String route=Net.route(this),base=localReport,when=Net.stamp();int componentState=gmsState;result.setText("");conclusion="检测进行中";progress.setText("准备检测…");String[][] targets={{"www.honor.com","/"},{"www.gstatic.com","/generate_204"},{"accounts.google.com","/"},{"chatgpt.com","/"},{"api.ipify.org","/?format=json"}};
  future=executor.submit(()->{StringBuilder out=new StringBuilder();ArrayList<Net.Check> checks=new ArrayList<>();
   for(int i=0;i<targets.length;i++){if(Thread.currentThread().isInterrupted())return;final int number=i;runOnUiThread(()->{if(id==run)progress.setText("检测 "+(number+1)+"/5 · "+targets[number][0]);});Net.Check c=Net.probe(targets[i][0],targets[i][1]);checks.add(c);out.append(c.display()).append("\n\n");String partial=out.toString();runOnUiThread(()->{if(id==run)result.setText(partial);});}
   StringBuilder advice=new StringBuilder();if(componentState==-1)advice.append("• Google Play 服务处于禁用状态：先检查荣耀服务开关及应用启用状态。\n");else if(componentState==-2)advice.append("• 当前用户未检测到 Google Play 服务；先核对系统 Google 服务开关和系统应用列表，不能仅据此要求重装。\n");else if(componentState==1)advice.append("• Google Play 服务已安装且启用；这不证明认证、账号或推送正常。\n");
   int ok=0;boolean tlsFailed=false;for(Net.Check c:checks){if(c.transportOk)ok++;if(c.stage.equals("TLS")&&!c.transportOk)tlsFailed=true;}
   if(ok==0)advice.append("• 所有测试目标均未取得 HTTP 响应：优先排查当前网络、VPN 节点或 DNS，不能归因于谷歌框架。\n");else if(ok<checks.size())advice.append("• 仅部分目标可达：检查失败阶段和分流规则；单个服务失败不代表手机整体断网。\n");else advice.append("• 所有目标均取得 HTTP 响应；仍需检查 403/429 等服务端状态及目标 App 路由。\n");
   if(tlsFailed)advice.append("• 有 TLS 阶段失败：检查系统时间、证书和代理线路；不要关闭证书校验。\n");
   if(checks.size()>3&&checks.get(3).transportOk&&checks.get(3).status>=400)advice.append("• ChatGPT 网站已建立网络连接，但返回限制或错误状态；不能把它当作谷歌框架故障。\n");
   String summary=advice.toString(),body=out.toString();int good=ok;
   runOnUiThread(()->{if(id!=run||isFinishing())return;busy=false;plain.setEnabled(true);vpn.setEnabled(true);if(!route.equals(Net.route(this))){conclusion="检测期间网络路径变化，本次结果不写入对比。请保持网络不变重测。";progress.setText(conclusion);lastReport=base+"\n"+body+"\n"+conclusion;return;}conclusion=summary;progress.setText("检测完成 · "+good+"/5 个目标取得 HTTP 响应\n"+summary);lastReport="安卓连接体检 v0.1.0\n"+when+"\n模式："+(isVpn?"VPN":"非 VPN")+"\n"+base+"\n【测试】\n"+body+"【排查建议】\n"+summary;String key=isVpn?"vpn":"plain";prefs().edit().putString(key,lastReport).putString(key+"Summary",when+" · "+good+"/5 个 HTTP 响应\n"+summary).apply();compare();});
  });
 }
 private void stop(){if(!busy)return;run++;if(future!=null)future.cancel(true);busy=false;plain.setEnabled(true);vpn.setEnabled(true);conclusion="本次检测已取消，不保存未完成结果";progress.setText(conclusion);}
 private void compare(){comparison.setText("【不经过 VPN】\n"+prefs().getString("plainSummary","未检测")+"\n\n【经过 VPN】\n"+prefs().getString("vpnSummary","未检测")+"\n\n两次测试可能在不同时间或网络条件下进行，仅作对照；失败减少不等于确定原因。");}
 private String report(){String a=prefs().getString("plain",""),b=prefs().getString("vpn","");return "诊断结果仅代表体检 App，不包含账号信息。\n\n"+(a.isEmpty()&&b.isEmpty()?localReport+"\n"+conclusion:"【非 VPN 报告】\n"+a+"\n\n【VPN 报告】\n"+b);}
 public void onDestroy(){stop();executor.shutdownNow();super.onDestroy();}
}
