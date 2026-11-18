package cn.zhixin.tools;
import java.util.ArrayDeque;
public final class ProbeWindow {
 private final ArrayDeque<Double> values=new ArrayDeque<>();
 public void add(double v){values.add(v);while(values.size()>30)values.removeFirst();}
 public void clear(){values.clear();}
 public int size(){return values.size();}
 public int failed(){int n=0;for(double v:values)if(v<0)n++;return n;}
 public double loss(){return size()==0?Double.NaN:100.0*failed()/size();}
 public double jitter(){double sum=0,previous=-1;int n=0;for(double v:values){if(v>=0&&previous>=0){sum+=Math.abs(v-previous);n++;}previous=v;}return n==0?Double.NaN:sum/n;}
 public static String num(double v,String unit){return Double.isNaN(v)?"—":String.format(java.util.Locale.CHINA,"%.1f%s",v,unit);}
 public static String rate(double bytes){return bytes<0?"—":bytes>=1048576?num(bytes/1048576," MB/s"):num(bytes/1024," KB/s");}
}
