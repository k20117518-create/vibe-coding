package cn.liutalk.thai;
import java.io.*;
import java.nio.*;
import java.nio.channels.FileChannel;
import java.nio.file.*;
class Run {
    public static void main(String[] args) throws Exception {
        try(Models m=new Models(new Models.Files(){
            public InputStream read(String name) throws IOException{return new FileInputStream("build/models/"+name);}
            public ByteBuffer map(String name) throws IOException{
                try(FileChannel c=FileChannel.open(Paths.get("build/models",name))) {
                    return c.map(FileChannel.MapMode.READ_ONLY,0,c.size());
                }
            }
        })) {
            for(String input:args) {
                long start=System.currentTimeMillis();
                try {
                    boolean thai=input.matches(".*[ก-๙].*");
                    String result=m.translate(input,thai);
                    System.out.println(input+" -> "+result+"  "+(System.currentTimeMillis()-start)+"ms");
                }catch(Exception e){e.printStackTrace();}
            }
            if(Files.exists(Paths.get("build/voice-test.tsv"))){
                int index=0;
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                for(String line:Files.readAllLines(Paths.get("build/voice-test.tsv"))){
                    if(line.isEmpty()){
                        Files.write(Paths.get("build/demo"+index+".pcm"),out.toByteArray());
                        System.out.println("demo"+index+"  "+out.size()/48+" ms");
                        out.reset();index++;
                        continue;
                    }
                    String[] f=line.split("\t");
                    String[] phones=java.util.Arrays.copyOfRange(f,2,f.length);
                    Models.Clip clip=m.render(new String[phones.length],phones,Float.parseFloat(f[0]),Integer.parseInt(f[1]));
                    int last=-1;
                    for(int t:clip.starts){
                        if(t<=last || t>=clip.pcm.length)throw new IOException("Invalid alignment");
                        last=t;
                    }
                    ByteBuffer b=ByteBuffer.allocate(2*clip.pcm.length).order(ByteOrder.LITTLE_ENDIAN);
                    b.asShortBuffer().put(clip.pcm);
                    out.write(b.array());
                }
            }
        }
    }
}
