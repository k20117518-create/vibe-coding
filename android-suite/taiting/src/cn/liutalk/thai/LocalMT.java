package cn.liutalk.thai;

import android.app.ActivityManager;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.json.*;

// Only the CPU executor creates, uses and releases the model. UI cancellation just
// invalidates a ticket, even when llama.cpp is still loading or decoding.
final class LocalMT {
    private static native long create();
    private static native void selectJob(long handle,int job);
    private static native void destroy(long handle);
    private static native byte[] generate(long handle,int fd,long offset,int job,byte[] bytes,int limit);
    private long handle;
    private boolean loaded;
    private int running;
    synchronized void cancelLookup(){if(running<0)cancel();}

    synchronized void cancel(){if(handle!=0)selectJob(handle,-1);}
    void release(){
        long old;
        synchronized(this){old=handle;handle=0;loaded=false;}
        if(old!=0)destroy(old);
    }
    private static String prompt(JSONObject q) throws JSONException {
        boolean thai=q.getBoolean("thai");
        String target=thai?"简体中文":"泰语", context=q.optString("context");
        if(q.optBoolean("wordHelp"))return "【背景信息】\n"+context+
            "\n\n请结合背景信息将以下文本翻译为简体中文。请严格保留所有 | 分隔符。\n\n【待翻译文本】\n"+q.getString("text");
        String style=thai?(q.optBoolean("article")?"自然流畅的中文，保留原文语体和每句话的细节，不要概括或额外解释":"自然的中文聊天口语，保留原句语气，不要额外解释"):
            q.optString("register").startsWith("书面")?"正式的书面泰语，规范用词，避免口语助词和俚语":
            q.optString("register").equals("社交软件")?"社交软件，熟人聊天":"自然口语";
        if(!thai&&!q.optString("style").startsWith("自然"))style+="，"+q.optString("style");
        StringBuilder p=new StringBuilder();
        if(!context.isEmpty())p.append("【背景信息】\n").append(context).append("\n\n");
        JSONArray terms=q.optJSONArray("glossary");
        if(terms!=null&&terms.length()>0){
            p.append("参考下面的翻译：\n");
            for(int i=0;i<Math.min(6,terms.length());i++){
                JSONArray pair=terms.getJSONArray(i);
                p.append(pair.getString(thai?1:0)).append(" 翻译成 ").append(pair.getString(thai?0:1)).append('\n');
            }
        }
        p.append(context.isEmpty()?"请将以下文本翻译为":"请结合背景信息将以下文本翻译为")
         .append(target).append("。\n注意翻译的风格要严格符合【").append(style).append("】\n\n");
        if(!context.isEmpty())p.append("【待翻译文本】\n");
        return p.append(q.getString("text")).toString();
    }

    JSONObject translate(Context app,int id,JSONObject q) throws Exception {
        Models.check();
        try {
            if(!loaded){
                ActivityManager manager=app.getSystemService(ActivityManager.class);
                ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();
                manager.getMemoryInfo(mem);
                long mb=1024L*1024;
                if(manager.isLowRamDevice()||mem.lowMemory||mem.totalMem<2900*mb||mem.availMem<1600*mb)
                    throw new IOException("当前可用内存不足");
            }
            String input=prompt(q);
            try(AssetFileDescriptor fd=app.getAssets().openFd("mt3.gguf")){
                if(fd.getLength()!=1348432160L||fd.getStartOffset()%32!=0)throw new IOException("本机模型文件异常");
                if(handle==0)System.loadLibrary("taiting");
                synchronized(this){
                    Models.check();
                    if(handle==0)handle=create();
                    if(handle==0)throw new IOException("无法加载本机模型");
                    running=id;
                    selectJob(handle,id);
                }
                int limit=q.optBoolean("wordHelp")?72:Math.max(80,Math.min(600,q.getString("text").length()*3+50));
                byte[] result=generate(handle,fd.getParcelFileDescriptor().getFd(),fd.getStartOffset(),id,
                    input.getBytes(StandardCharsets.UTF_8),limit);
                Models.check();
                if(result==null){
                    release();
                    throw new IOException("混元未完成翻译");
                }
                loaded=true;
                String out=new String(result,StandardCharsets.UTF_8).trim();
                if(out.isEmpty()||out.length()>1800||out.contains("【待翻译文本】")||out.contains("【背景信息】")||
                    out.contains("注意翻译的风格")||out.contains("\ufffd"))
                    throw new IOException("混元译文异常");
                return new JSONObject().put("translation",out).put("large",true).put("used",!q.optString("context").isEmpty());
            }
        }catch(LinkageError error){
            throw new IOException("设备无法加载混元引擎");
        }
    }
}
