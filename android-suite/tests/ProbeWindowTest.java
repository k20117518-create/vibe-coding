import cn.zhixin.tools.ProbeWindow;
public class ProbeWindowTest {
 static void eq(double a,double b){if(Double.isNaN(a)||Math.abs(a-b)>.00001)throw new AssertionError(a+" != "+b);}
 public static void main(String[] args){ProbeWindow w=new ProbeWindow();if(!Double.isNaN(w.loss()))throw new AssertionError("No samples must not imply no loss");w.add(10);w.add(30);w.add(-1);w.add(90);eq(w.loss(),25);eq(w.jitter(),20);for(int i=0;i<30;i++)w.add(-1);eq(w.loss(),100);if(!Double.isNaN(w.jitter())||w.size()!=30)throw new AssertionError("Rolling window / gaps");w.clear();if(w.size()!=0||!Double.isNaN(w.jitter()))throw new AssertionError("Reset");if(!ProbeWindow.rate(-1).equals("—"))throw new AssertionError("Unavailable counter");System.out.println("PASS: empty / mixed / all failures, 30-sample eviction, jitter gaps, reset and unsupported counter");}
}
