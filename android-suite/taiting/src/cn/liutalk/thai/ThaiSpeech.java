package cn.liutalk.thai;

import java.util.regex.*;

final class ThaiSpeech {
    private static final String[] DIGITS={"ศูนย์","หนึ่ง","สอง","สาม","สี่","ห้า","หก","เจ็ด","แปด","เก้า"};
    private static final String[] UNITS={"","สิบ","ร้อย","พัน","หมื่น","แสน"};
    private static final Pattern NUMBER=Pattern.compile("[0-9๐-๙]+");

    static String numbers(String input) {
        StringBuilder out=new StringBuilder();
        int size=input.length();
        boolean byDigit=size>6||input.startsWith("0");
        for(int i=0;i<size;i++) {
            int d=Character.digit(input.charAt(i),10),pos=size-1-i;
            if(byDigit) {out.append(DIGITS[d]);continue;}
            if(d==0) continue;
            if(pos==0 && size>1 && d==1) out.append("เอ็ด");
            else if(pos==1 && d==2) out.append("ยี่");
            else if(pos!=1 || d!=1) out.append(DIGITS[d]);
            out.append(UNITS[pos]);
        }
        return out.toString();
    }

    static String expand(String input) {
        java.text.BreakIterator words=java.text.BreakIterator.getWordInstance(new java.util.Locale("th","TH"));
        input=input.replaceAll("([0-9๐-๙]+) *น[.]", "$1 นาฬิกา ");
        StringBuilder result=new StringBuilder();
        for(String part:input.split("ๆ",-1)) {
            if(result.length()>0) {
                String prefix=result.toString().trim();
                words.setText(prefix);
                int start=prefix.isEmpty()?-1:words.preceding(prefix.length());
                if(start>=0)result.append(' ').append(prefix.substring(start)).append(' ');
            }
            result.append(part);
        }
        return result.toString();
    }

    static String clean(String text) {
        // The voice uses decomposed sara am. In น้ำ the nikhahit precedes the tone mark.
        text=text.replaceAll("(?<![0-9])5{3,}(?![0-9]| *บาท)"," ฮ่า ฮ่า ฮ่า ")
                 .replaceAll("([่้๊๋])ำ","ํ$1า").replace("ำ","ํา")
                 .replace("ๆ"," ๆ ").replaceAll("[^ก-์ํ๐-๙0-9]+"," ").trim();
        Matcher m=NUMBER.matcher(text);
        StringBuffer b=new StringBuffer();
        while(m.find()) m.appendReplacement(b," "+numbers(m.group())+" ");
        m.appendTail(b);
        return b.toString().replaceAll("\\s+"," ").trim();
    }
}
