package cn.liutalk.thai;

import ai.onnxruntime.*;
import java.nio.*;
import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;

/** PP-OCRv5 mobile detector + Thai CTC recognizer. Coordinates refer to the input image. */
final class ThaiOcr {
    static final class Line {
        final int left,top,right,bottom;
        String text="";
        float confidence;
        Line(int l,int t,int r,int b){left=l;top=t;right=r;bottom=b;}
        int width(){return right-left;}
        int height(){return bottom-top;}
        boolean isThai(){
            int count=0;
            for(int i=0;i<text.length();i++)if(text.charAt(i)>='ก'&&text.charAt(i)<='ฮ')count++;
            return count>=2&&confidence>=.72f || count==1&&confidence>=.92f&&text.length()>=2;
        }
    }
    private final OrtEnvironment env=OrtEnvironment.getEnvironment();
    private final Models.Files files;
    private final ArrayList<String> alphabet=new ArrayList<>();
    private final int[] pixels;
    private final int w,h;
    ThaiOcr(Models.Files f,int[] argb,int width,int height)throws IOException {
        files=f;pixels=argb;w=width;h=height;
        try(BufferedReader r=new BufferedReader(new InputStreamReader(f.read("thai-ocr.txt"),StandardCharsets.UTF_8))){
            for(String line;(line=r.readLine())!=null;)alphabet.add(line);
        }
        alphabet.add(" ");
    }
    private OrtSession open(String name)throws Exception{
        try(OrtSession.SessionOptions o=new OrtSession.SessionOptions()){
            o.setIntraOpNumThreads(Math.min(4,Runtime.getRuntime().availableProcessors()));
            o.setInterOpNumThreads(1);
            o.setCPUArenaAllocator(false);
            o.addConfigEntry("session.intra_op.allow_spinning","0");
            return env.createSession(files.map(name+".onnx"),o);
        }
    }
    private float[] infer(OrtSession session,Line region,int width,int height,boolean detection)throws Exception{
        Models.check();
        int n=width*height;
        float[] data=new float[3*n];
        float sx=(float)region.width()/width,sy=(float)region.height()/height;
        int[] xs=new int[width];
        float[] fx=new float[width];
        for(int x=0;x<width;x++){
            float u=Math.max(0,region.left+(x+.5f)*sx-.5f);
            xs[x]=Math.min(w-2,(int)u);
            fx[x]=Math.min(1,u-xs[x]);
        }
        for(int y=0,i=0;y<height;y++){
            float v=Math.max(0,region.top+(y+.5f)*sy-.5f);
            int row=Math.min(h-2,(int)v);
            float dy=Math.min(1,v-row);
            for(int x=0;x<width;x++,i++){
                int a=w*row+xs[x];
                int p=pixels[a],q=pixels[a+1],r=pixels[a+w],s=pixels[a+w+1];
                float dx=fx[x];
                for(int c=0;c<3;c++){
                    int shift=8*c;
                    float top=((p>>shift)&255)*(1-dx)+((q>>shift)&255)*dx;
                    float bottom=((r>>shift)&255)*(1-dx)+((s>>shift)&255)*dx;
                    float f=(top*(1-dy)+bottom*dy)/255f;
                    data[i+c*n]=detection?(c==0?(f-.485f)/.229f:c==1?(f-.456f)/.224f:(f-.406f)/.225f):2*f-1;
                }
            }
        }
        try(OnnxTensor t=OnnxTensor.createTensor(env,FloatBuffer.wrap(data),new long[]{1,3,height,width});
            OrtSession.Result result=session.run(Collections.singletonMap(session.getInputNames().iterator().next(),t))){
            FloatBuffer b=((OnnxTensor)result.get(0)).getFloatBuffer();
            float[] out=new float[b.remaining()];
            b.get(out);return out;
        }
    }
    private List<Line> detect(OrtSession session)throws Exception {
        if(h<=w*2.4||h<=1216)return detectBand(session,0,h);
        // Bound the detector's working set without shrinking a long article to one screen.
        // Overlap the bands; a line crossing a seam can be detected twice.
        List<Line> all=new ArrayList<>();
        int step=Math.max(720,Math.min(3000,(int)(w*1.2)));
        int overlap=step/8;
        for(int top=0;top<h;top+=step){
            int end=Math.min(h,top+step);
            for(Line line:detectBand(session,Math.max(0,top-overlap),Math.min(h,end+overlap))){
                int center=(line.top+line.bottom)/2;
                if(center<top-overlap/2||center>=end+overlap/2)continue;
                boolean duplicate=false;
                for(int i=all.size()-1;i>=0;i--){
                    Line prev=all.get(i);
                    if(prev.top<top-overlap*2)break;
                    int dx=Math.min(prev.right,line.right)-Math.max(prev.left,line.left);
                    int dy=Math.min(prev.bottom,line.bottom)-Math.max(prev.top,line.top);
                    if(dx>Math.min(prev.width(),line.width())*.7&&dy>Math.min(prev.height(),line.height())*.65){
                        duplicate=true;
                        break;
                    }
                }
                if(!duplicate)all.add(line);
            }
        }
        all.sort(Comparator.comparingInt(box->box.top));
        return all;
    }
    private List<Line> detectBand(OrtSession session,int offset,int bottom)throws Exception {
        int h=bottom-offset;
        float scale=Math.min(1.5f,1216f/Math.max(w,h));
        int dw=Math.max(32,Math.round(w*scale/32)*32),dh=Math.max(32,Math.round(h*scale/32)*32);
        float[] mask=infer(session,new Line(0,offset,w,bottom),dw,dh,true);
        if(mask.length!=dw*dh)throw new IOException("mask");
        int[] queue=new int[mask.length];
        List<Line> boxes=new ArrayList<>();
        // Connect the shrunken text cores before growing each box back over the tone marks.
        for(int i=0;i<mask.length;i++){
            if(!(mask[i]>.3f))continue;
            int x0=dw,y0=dh,x1=0,y1=0,tail=1;
            queue[0]=i;
            float score=mask[i];mask[i]=0;
            for(int j=0;j<tail;j++){
                int x=queue[j]%dw,y=queue[j]/dw;
                x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
                for(int yy=Math.max(0,y-1);yy<=Math.min(dh-1,y+1);yy++)
                    for(int xx=Math.max(0,x-1);xx<=Math.min(dw-1,x+1);xx++){
                        int k=yy*dw+xx;
                        if(mask[k]>.3f){score+=mask[k];mask[k]=0;queue[tail++]=k;}
                    }
            }
            int a=x1+1-x0,b=y1+1-y0;
            if(a<6||b<3||a<.7f*b||score/tail<.55f||tail<.17f*a*b)continue;
            float pad=.78f*a*b/(a+b);
            boxes.add(new Line(Math.max(0,(int)((x0-pad)*w/dw)),offset+Math.max(0,(int)((y0-pad)*h/dh)),
                Math.min(w,(int)Math.ceil((x1+1+pad)*w/dw)),offset+Math.min(h,(int)Math.ceil((y1+1+pad)*h/dh))));
        }
        boxes.sort(Comparator.comparingInt(box->box.top));
        return boxes;
    }
    private void read(OrtSession session,Line line)throws Exception{
        int width=Math.max(32,Math.min(1600,Math.round(48f*line.width()/line.height())));
        float[] rec=infer(session,line,width,48,false);
        int size=alphabet.size();
        if(rec.length%size!=0)throw new IOException("dictionary");
        int prev=-1,count=0;
        StringBuilder text=new StringBuilder();
        float score=0;
        for(int i=0;i<rec.length;i+=size){
            int best=0;
            for(int c=1;c<size;c++)if(rec[i+c]>rec[i+best])best=c;
            if(best!=prev&&best!=0){
                text.append(alphabet.get(best));
                score+=rec[i+best];count++;
            }
            prev=best;
        }
        line.text=text.toString().trim();
        line.confidence=score/Math.max(count,1);
    }
    List<Line> run()throws Exception{
        List<Line> lines;
        try(OrtSession detector=open("text-det")){lines=detect(detector);}
        Models.check();
        try(OrtSession reader=open("thai-rec")){
            for(Line line:lines)read(reader,line);
        }
        // A separate detector core around a tone mark can produce a second
        // short recognition inside an already recognized full line.
        List<Line> clean=new ArrayList<>();
        for(Line b:lines){
            boolean fragment=false;
            if(b.isThai())for(Line a:lines){
                if(a.top>=b.bottom)break;
                if(a.width()<b.width()*2||a.confidence<b.confidence||!a.isThai())continue;
                int dx=Math.min(a.right,b.right)-Math.max(a.left,b.left);
                int dy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
                if(dx>=b.width()*.9&&dy>=b.height()*.7){fragment=true;break;}
            }
            if(!fragment)clean.add(b);
        }
        return clean;
    }
}
