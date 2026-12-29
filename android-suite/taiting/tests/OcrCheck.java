package cn.liutalk.thai;
import java.io.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.nio.*;
import java.nio.channels.*;
public class OcrCheck {
 public static void main(String[] args)throws Exception{
   Models.Files files=new Models.Files(){
       public InputStream read(String name)throws IOException{return new FileInputStream("build/models/"+name);}
       public ByteBuffer map(String name)throws IOException{
         try(FileInputStream in=(FileInputStream)read(name)){
            return in.getChannel().map(FileChannel.MapMode.READ_ONLY,0,in.getChannel().size());
         }
       }
   };
   for(String path:args){
      BufferedImage img=ImageIO.read(new File(path));
      int w=img.getWidth(),h=img.getHeight();
      long start=System.currentTimeMillis();
      System.out.println(path);
      for(ThaiOcr.Line l:new ThaiOcr(files,img.getRGB(0,0,w,h,null,0,w),w,h).run()){
         System.out.printf("%s %4d,%4d %4dx%3d %.3f %s%n",l.isThai()?"*":" ",l.left,l.top,l.width(),l.height(),l.confidence,l.text);
      }
      System.out.println((System.currentTimeMillis()-start)+"ms");
   }
 }
}
