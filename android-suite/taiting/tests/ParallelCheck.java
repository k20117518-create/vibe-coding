package cn.liutalk.thai;

import java.io.IOException;
import org.json.*;

/** Exercises the production JSON contract on Android without contacting either provider. */
public class ParallelCheck {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        JSONObject q=new JSONObject().put("text","ฉันสับสน").put("thai",true)
                .put("wordHelp",new JSONArray().put("สับสน"));
        check(Online.message(q).getString("message").equals("ฉันสับสน"));
        JSONObject shortReply=new JSONObject().put("translation","我很困惑。").put("words",new JSONObject().put("สับสน","困惑"));
        check(Online.unpack(q,shortReply,"test").getJSONObject("words").getString("สับสน").equals("困惑"));
        q.put("sentences",new JSONArray().put("ฉันสับสน").put("ช่วยอธิบายหน่อยได้ไหม"));
        JSONObject content=Online.message(q);
        check(content.getJSONObject("message").getString("1").equals("ฉันสับสน"));
        check(content.getJSONArray("wordHelp").length()==1);
        JSONObject rows=new JSONObject().put("2","能解释一下吗？").put("1","我很困惑。");
        JSONObject reply=new JSONObject().put("translations",rows);
        JSONObject parsed=Online.unpack(q,reply,"test");
        check(parsed.getJSONArray("translations").getString(0).equals("我很困惑。"));
        check(parsed.getString("translation").equals("我很困惑。能解释一下吗？"));
        rows.remove("2");
        try{Online.unpack(q,reply,"test");throw new AssertionError("missing row");}catch(IOException expected){}
        rows.put("3","错误编号");
        try{Online.unpack(q,reply,"test");throw new AssertionError("bad index");}catch(IOException expected){}
        System.out.println("Android JSON translation, glosses, ordering and missing-row checks passed");
    }
}
