package cn.zhixin.tools;
import android.app.*;
import android.content.*;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
public class Ui extends Activity {
 public static final int BG=0xff0b1220,CARD=0xff142237,TEXT=0xffe8f0fa,MUTED=0xffa7b7cd,ACCENT=0xff64e8c7;
 protected LinearLayout page;
 protected int dp(float n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
 public static GradientDrawable shape(int color,float radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(radius);return d;}
 protected void layout(String eyebrow,String title,String subtitle){
  LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setBackgroundColor(BG);
  root.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});setContentView(root);
  ScrollView scroll=new ScrollView(this);root.addView(scroll,new LinearLayout.LayoutParams(-1,-1));page=new LinearLayout(this);page.setOrientation(1);page.setPadding(dp(20),dp(20),dp(20),dp(30));scroll.addView(page);
  page.addView(text(eyebrow,11,ACCENT));page.addView(text(title,30,TEXT));page.addView(text(subtitle,13,MUTED));
 }
 protected TextView text(String s,int size,int color){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setPadding(0,dp(5),0,dp(5));return t;}
 protected LinearLayout card(String title){LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(dp(16),dp(12),dp(16),dp(14));l.setBackground(shape(CARD,dp(18)));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(14);page.addView(l,p);if(!title.isEmpty())l.addView(text(title,17,TEXT));return l;}
 protected TextView body(LinearLayout l,String s){TextView t=text(s,13,MUTED);t.setTextIsSelectable(true);l.addView(t);return t;}
 protected Button button(LinearLayout l,String title,Runnable action){Button b=new Button(this);b.setText(title);b.setTextSize(13);b.setAllCaps(false);b.setTextColor(ACCENT);b.setBackground(shape(0xff20364b,dp(12)));LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(49));p.topMargin=dp(8);l.addView(b,p);b.setOnClickListener(v->action.run());return b;}
 protected void copy(String text){((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("诊断摘要",text));Toast.makeText(this,"已复制；分享前请检查网络信息",Toast.LENGTH_LONG).show();}
 protected void open(Intent i){try{startActivity(i);}catch(Exception e){Toast.makeText(this,"系统没有提供此设置入口，请手动打开设置",Toast.LENGTH_LONG).show();}}
 protected void info(String title,String message){new AlertDialog.Builder(this).setTitle(title).setMessage(message).setPositiveButton("知道了",null).show();}
}
