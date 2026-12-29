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
            String symbols=new String(Files.readAllBytes(Paths.get("build/models/vachana.txt")),java.nio.charset.StandardCharsets.UTF_8);
            int count=0;
            for(String phone:Files.readAllLines(Paths.get("build/pronunciations.txt"))){
                Vachana.encode(symbols,new String[]{phone},new int[1]);count++;
            }
            System.out.println(count+" pronunciations encoded");
            if(!Vachana.convert("ʨʰiaŋ→.maj↓").equals("tɕʰiəŋma\u0300j")||
               !Vachana.convert("kʰaʔ↘ kʰaʔ↑ soŋ↗.kraːn→").equals("kʰa\u0302ʔ kʰa\u0301ʔ so\u030cŋkraːn"))
                throw new AssertionError("Wrong Thai tone mapping");
            for(String profile:new String[]{Vachana.FEMALE,Vachana.MALE}){
                int index=0;
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                for(String line:Files.readAllLines(Paths.get("build/voice-test.tsv"))){
                    if(line.isEmpty()){
                        Files.write(Paths.get("build/"+profile+"-"+index+".pcm"),out.toByteArray());
                        System.out.println(profile+" demo"+index+"  "+out.size()*500L/Vachana.RATE+" ms");
                        out.reset();index++;
                        continue;
                    }
                    String[] f=line.split("\t",-1);
                    String[] phones=java.util.Arrays.copyOfRange(f,2,f.length);
                    Models.Clip clip=m.render(profile,phones,Float.parseFloat(f[0]),Integer.parseInt(f[1]));
                    if(clip.starts.length!=phones.length||clip.starts[0]!=0)throw new IOException("Missing cue");
                    int last=-1;
                    for(int t:clip.starts){
                        if(t<=last||t>=clip.pcm.length)throw new IOException("Invalid alignment "+line);
                        last=t;
                    }
                    int voiced=0;
                    for(short v:clip.pcm)if(Math.abs((int)v)>500)voiced++;
                    if(voiced<100)throw new IOException("Quiet output "+line);
                    ByteBuffer b=ByteBuffer.allocate(2*clip.pcm.length).order(ByteOrder.LITTLE_ENDIAN);
                    b.asShortBuffer().put(clip.pcm);
                    out.write(b.array());
                }
            }
        }
    }
}
