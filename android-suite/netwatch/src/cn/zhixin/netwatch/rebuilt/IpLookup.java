package cn.zhixin.netwatch.rebuilt;
import cn.zhixin.tools.Net;
import android.net.InetAddresses;
import java.net.InetAddress;
import org.json.JSONObject;
public final class IpLookup {
 public static final class Result {public final String ip,place,detail;Result(String i,String p,String d){ip=i;place=p;detail=d;}}
 private static String field(JSONObject j,String key){String v=j.optString(key,"").trim();return v.isEmpty()||v.equals("null")?"未提供":v;}
 private static String location(JSONObject j){return field(j,"country")+" · "+field(j,"region")+" · "+field(j,"city");}
 public static Result query(){
  StringBuilder errors=new StringBuilder();String ip=null,provider="";JSONObject geo=null;
  String[] urls={"https://api.ipify.org?format=json","https://api64.ipify.org?format=json","https://ipwho.is/?lang=zh-CN"};
  for(String url:urls){try{JSONObject j=Net.json(url);String value=j.optString("ip","");if(!InetAddresses.isNumericAddress(value))throw new IllegalArgumentException("无有效 IP");if(url.contains("ipwho.is")&&!j.optBoolean("success"))throw new IllegalArgumentException("归属地接口拒绝");ip=value;provider=url.contains("api64")?"api64.ipify.org":url.contains("ipwho")?"ipwho.is":"api.ipify.org";if(url.contains("ipwho"))geo=j;break;}catch(Exception e){errors.append(url.substring(8).split("/")[0]).append(": ").append(Net.error(e)).append("\n");}}
  if(ip==null)return new Result("查询失败","归属地未知",errors+"多个查询源均失败；不能据此判定手机断网或谷歌框架损坏。");
  if(geo==null)try{geo=Net.json("https://ipwho.is/"+ip+"?lang=zh-CN");if(!geo.optBoolean("success")||!InetAddress.getByName(ip).equals(InetAddress.getByName(geo.getString("ip"))))throw new IllegalArgumentException();}catch(Exception e){geo=null;errors.append("归属地：").append(Net.error(e)).append("\n");}
  String detail="出口来源："+provider+"\n更新于 "+Net.stamp();
  if(geo!=null){JSONObject c=geo.optJSONObject("connection");if(c!=null)detail+="\n网络："+field(c,"isp");detail+="\n归属地来源：ipwho.is";}
  if(errors.length()>0)detail+="\n备用线路记录：\n"+errors;
  return new Result(ip,geo==null?"归属地暂不可用":location(geo),detail);
 }
}
