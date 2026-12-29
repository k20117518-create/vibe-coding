'use strict';
// A comparison is always between surface forms. Frequency cannot identify
// a speaker's intent, politeness, or the most suitable translation on its own.
const comparisons=`
กินข้าว ทานข้าว รับประทานอาหาร|问朋友吃饭了没有，用 กินข้าว。ทานข้าว 较客气，正式用餐通知常写 รับประทานอาหาร。
กิน ทาน รับประทาน|日常说「吃」用 กิน，招待客人可用 ทาน，正式文字可用 รับประทาน。
ทำอะไรอยู่ ทำไรอยู่|面对面用 ทำอะไรอยู่ 很自然。ทำไรอยู่ 省掉了 อะ，适合熟人聊天。
เป็นไง เป็นอย่างไร|เป็นไง 适合问朋友近况。正式询问用完整的 เป็นอย่างไร。
อยู่ไหน อยู่ที่ไหน|熟人常省掉 ที่。问地点时用 อยู่ที่ไหน 更完整。
โอนเงิน ส่งเงิน|银行转账用 โอนเงิน。ส่งเงิน 也可以指把钱寄过去，含义更宽。
โอนเงินมา โอนเงิน|มา 强调转到说话人这边。只说 โอนเงิน 不强调方向。
รอแป๊บ รอแป๊บนึง รอสักครู่|让朋友稍等可用 รอแป๊บ。对客户可说 กรุณารอสักครู่。
แป๊บ สักครู่|แป๊บ 是口头的「一下」，正式请人等候用 สักครู่。
ทำไม เพราะอะไร ด้วยเหตุใด|日常问原因用 ทำไม。正式询问可用 ด้วยเหตุใด。
ยังไง อย่างไร|聊天问「怎么」常用 ยังไง。书面表达常用 อย่างไร。
เมื่อไหร่ เมื่อไร|问时间的两种写法。聊天可写 เมื่อไหร่，正式文字宜写 เมื่อไร。
เท่าไหร่ เท่าไร|问价时两者都能用。聊天常见 เท่าไหร่，规范书面写 เท่าไร。
กี่โมง เวลาใด|กี่โมง 问几点。เวลาใด 比较正式，也可泛指什么时间。
ว่าง เวลาว่าง สะดวก|问朋友有没有空用 ว่าง。向对方约时间可问 สะดวก，侧重是否方便。
เจอกัน พบกัน|朋友约见可说 เจอกัน，较正式的约见或告别可用 พบกัน。
คุยกัน พูดคุย สนทนา|คุยกัน 指聊一聊。正式活动的「交谈」可用 สนทนา。
โทรกลับ ติดต่อกลับ|โทรกลับ 明确要求回电话。ติดต่อกลับ 也可以通过其他方式联系。
ขอบคุณ ขอบใจ ขอบพระคุณ|ขอบคุณ 通用。ขอบใจ 较亲近，对长辈或客户可用 ขอบพระคุณ。
โทษที ขอโทษ ขออภัย|熟人间小事可说 โทษที，日常道歉用 ขอโทษ，正式致歉用 ขออภัย。
สวัสดี หวัดดี|สวัสดี 通用。หวัดดี 是简短的熟人招呼。
ฝันดี ราตรีสวัสดิ์|朋友晚安常说 ฝันดี「好梦」。ราตรีสวัสดิ์ 较郑重。
ไม่รู้ ไม่ทราบ|不清楚时，不拘礼可说 ไม่รู้，对客户用 ไม่ทราบ 更客气。
บอก แจ้ง|说给朋友听用 บอก。向客户通知情况可用 แจ้ง。
อยาก ต้องการ|表达自己想做什么可用 อยาก，陈述需求可用 ต้องการ。
ตอนนี้ ขณะนี้|聊天里「现在」用 ตอนนี้。播报、通知中可用 ขณะนี้。
ช่วย รบกวน กรุณา|请人帮忙可用 ช่วย，客气商量用 รบกวน，正式告知别人怎么做可用 กรุณา。
จริงเหรอ จริงหรอ จริงหรือไม่|口头确认可说 จริงเหรอ，จริงหรอ 是聊天写法。正式核实时用 จริงหรือไม่。
ใช่ไหม ใช่มั้ย ใช่ปะ|ใช่ไหม 是标准问法。ใช่มั้ย 更贴近口语，ใช่ปะ 适合熟人。
ได้ไหม ได้มั้ย ได้หรือไม่|请求许可用 ได้ไหม。聊天可写 ได้มั้ย，正式询问可写 ได้หรือไม่。
ไหม มั้ย หรือไม่|ไหม 是标准写法，มั้ย 记录口语读音。正式的「是否」可以用 หรือไม่。
เหรอ หรอ|เหรอ 表示确认或意外。หรอ 在聊天中可见，正式书写避免省写。
หรือยัง รึยัง|问事情完成了没有，完整写法是 หรือยัง，随意聊天可写 รึยัง。
แบบนี้ เช่นนี้|平时说「这样」用 แบบนี้，书面表达可用 เช่นนี้。
อันนี้ สิ่งนี้|指眼前这个东西可用 อันนี้，书面语可用 สิ่งนี้。
`.trim().split('\n').map(line=>{
 const [words,note]=line.split('|');
 return {words:words.split(' '),note};
});
const domainNames=['口语','社交','新闻'];
const topicByWord=new Map();
for(const item of comparisons)for(const word of item.words)if(!topicByWord.has(word))topicByWord.set(word,item);
// Only align complete words in a quote. Thai spaces don't delimit words:
// รอ, for example, also occurs across the boundary between อะไร and อยู่.
const quoteIndex=new Map();
for(const row of usageExamples){
 const tokens=row[4].split('|');
 let offset=0;
 for(let i=0;i<tokens.length;i++){
    let span='';
    for(let j=i;j<tokens.length;j++){
      span+=tokens[j];
      if(!quoteIndex.has(span))quoteIndex.set(span,new Map());
      const index=quoteIndex.get(span);
      if(!index.has(row))index.set(row,offset);
    }
    offset+=tokens[i].length;
 }
}
const freq=(word,column)=>usageCounts[word][column]*1e6/usageTotals[column];
function freqText(n){return n===0?'0':n<.1?'<0.1':Number(n.toFixed(1)).toString();}
function usageTopics(plan){
 const list=[],seen=new Set();
 function add(key,topic){
    if(!usageCounts[key]||seen.has(topic||key))return;
    seen.add(topic||key);
    list.push({key,words:topic?topic.words.filter(k=>usageCounts[k]):[key],note:topic?topic.note:''});
 }
 // Match across adjacent chips, never through punctuation or across a name.
 for(let i=0;i<plan.length;i++){
   if(plan[i].term)continue;
   let key='',best='';
   for(let j=i;j<plan.length&&j<i+6;j++){
     if(plan[j].term||j>i&&plan[j-1].gap)break;
     key+=plan[j].text.replace(/ๆ+$/,'');
     if(topicByWord.has(key))best=key;
   }
   if(best)add(best,topicByWord.get(best));
   if(!plan[i].gap&&plan[i+1]&&!plan[i+1].term&&usageCounts[plan[i].text+plan[i+1].text]){
     const span=plan[i].text+plan[i+1].text;
     if(quoteIndex.has(span))add(span,topicByWord.get(span));
   }
 }
 for(const w of plan){
   if(w.term)continue;
   const key=w.text.replace(/ๆ+$/,'');
   if(!topicByWord.has(key)&&!list.some(x=>x.key.includes(key)))add(key,null);
 }
 // Prefer the underlying verb or expression over a time adverb or polite prefix.
 const priority=x=>(x.note?10:0)+(/^(ขณะนี้|ตอนนี้|กรุณา|ช่วย|รบกวน|ไหม|มั้ย|หรือไม่|หรือยัง|รึยัง)$/.test(x.key)?0:3)+
   (/^(กินข้าว|ทานข้าว|รับประทานอาหาร|ทำอะไรอยู่|ทำไรอยู่|รอแป๊บนึง|รอแป๊บ|รอสักครู่|โอนเงิน|โอนเงินมา)$/.test(x.key)?3:0)+
   (quoteIndex.has(x.key)?2:0);
 return list.map(x=>({...x,rank:priority(x)})).sort((a,b)=>b.rank-a.rank);
}
function exampleDomain(id){return id.startsWith('spoken_')?0:id.startsWith('social_media_')?1:2;}
function usageQuotes(topic,reg){
 const has=(row,word)=>quoteIndex.has(word)&&quoteIndex.get(word).has(row);
 const quotes=usageExamples.filter(r=>topic.words.some(w=>has(r,w)));
 // Prefer the selected wording first. Show different registers and sources.
 const out=[];
 for(const col of new Set([reg,0,1,2])){
   const subset=quotes.filter(row=>exampleDomain(row[0])===col);
   const pick=subset.find(row=>has(row,topic.key))||subset[0];
   if(pick)out.push(pick);
 }
 return out.concat(quotes.filter(row=>!out.includes(row))).slice(0,6);
}
function usageSources(){
 sheet('语料与统计方法');
 info('数据来自朱拉隆功大学 ThaiTrees。口语包含播客、直播转写和影视字幕，社交来自 Pantip 论坛与 Wisesight，新闻来自 Thai PBS。新闻是书面语的参考样本，不代表所有公文。');
 info('按每百万词折算，消除样本大小的影响。按词形统计，常用短语也统计分词后相邻的组合。0 表示未检出。多义词、分词误差、转写和报道话题都会影响结果。');
 info('点原文下方的来源可复制网址。网络不便时仍能读原文节选和中文释义。使用建议与中文释义由泰听编写。');
 info('ThaiTrees · Attapol T. Rutherford 和 Papatchol Thientong。词频及摘录经筛选、合并与翻译，依 CC BY-SA 4.0 共享。');
 action('复制语料库地址','ThaiTrees',()=>native&&native.copy('https://huggingface.co/datasets/nlp-chula/ThaiTrees'));
 action('复制许可地址','CC BY-SA 4.0',()=>native&&native.copy('https://creativecommons.org/licenses/by-sa/4.0/'));
}
function renderUsage(r){
 const dock=$('usage');
 dock.textContent='';
 show('usage',!r.thai);show('jumpUsage',!r.thai);
 if(r.thai)return;
 const reg=r.reg||0,topics=usageTopics(units);
 const head=node('div','','row');
 const about=node('button','语料说明','sourceLink');
 about.onclick=usageSources;
 head.append(node('b','用词对比'),node('span','','space'),about);dock.append(head);
 if(!topics.length){
   dock.append(node('p','这句暂时没有可比的词频。专名和未收录的写法不作排名。'));return;
 }
 const tabs=node('div','','wordTabs'),body=node('div','','useBody');
 dock.append(tabs,body);
 if(topics.length<2)tabs.hidden=true;
 const draw=topic=>{
   Array.from(tabs.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(topics[i]===topic)));
   body.textContent='';
   const table=node('table','','freq'),tr=table.insertRow();
   for(const title of ['每百万词',...domainNames])tr.append(node('th',title));
   for(const word of topic.words){
     const row=table.insertRow();
     const cell=row.insertCell(),play=node('button',word,'sayWord');
     play.lang='th';play.setAttribute('aria-label','听 '+word);play.append(icon('sound'));
     play.onclick=()=>speak(word,false,play);cell.append(play);
     if(word===topic.key)row.className='chosen';
     for(let i=0;i<3;i++){
        const c=row.insertCell();
        c.textContent=freqText(freq(word,i));c.setAttribute('title',usageCounts[word][i]+' 次');
        if(i===reg)c.className='focusCol';
     }
   }
   const byDomain=domainNames.map((_,i)=>topic.words.slice().sort((a,b)=>freq(b,i)-freq(a,i)));
   const leader=i=>{
     const [first,second]=byDomain[i];
     return usageCounts[first][i]<20?'样本少':second&&freq(first,i)<1.1*freq(second,i)?'相近':first;
   };
   let summary='';
   if(topic.words.length>1){
     summary='这组里更常见的写法';
     const strip=node('div','','leaders');
     for(let i=0;i<3;i++){
       const leaderCell=node('div','',i===reg?'preferred':'');
       leaderCell.append(node('small',['口语','社交','书面 · 新闻'][i]),node('strong',leader(i)));
       strip.append(leaderCell);
     }
     body.append(node('small',summary,'useTitle'),strip);
   }else{
     const ranked=[0,1,2].sort((a,b)=>freq(topic.key,b)-freq(topic.key,a));
     const [first,second]=ranked;
     summary=usageCounts[topic.key][first]<20?'样本偏少，暂不判断哪类更常用。':freq(topic.key,first)<1.1*freq(topic.key,second)?domainNames[first]+'和'+domainNames[second]+'中的频率接近。':'「'+topic.key+'」在'+['口语转写','社交媒体','新闻书面语'][first]+'样本中相对更常见。';
   }
   body.append(node('p',topic.note||summary),table);
   const quotes=usageQuotes(topic,reg);
   if(!quotes.length){body.append(node('small','这个词暂无核对过的原文节选。','useTitle'));return;}
   const title=node('div','','row quoteTitle'),more=node('button','展开全部 '+quotes.length+' 条','sourceLink');
   title.append(node('b','泰语原文节选'),node('span','','space'),more);body.append(title);
   const lines=[];
   for(const entry of quotes){
     const [id,url,quote,zh]=entry;
     const line=node('div','','quote'),idx=exampleDomain(id);
     const label=node('button','','credit');
     label.textContent=['口语转写','Pantip 社交','Thai PBS 新闻'][idx]+' · '+id.split('_').pop()+'　复制出处';
     label.onclick=()=>{if(native)native.copy(url);else toast(url);};
     const listen=node('button','','hear');listen.append(icon('sound'));listen.setAttribute('aria-label','听例句 '+quote);
     listen.onclick=()=>speak(quote,false,listen);
     const phrase=node('div','','quotedThai');phrase.lang='th';
     const hit=[topic.key,...topic.words].find(w=>quoteIndex.has(w)&&quoteIndex.get(w).has(entry));
     const offset=quoteIndex.get(hit).get(entry);
     phrase.append(quote.slice(0,offset),node('mark',hit),quote.slice(offset+hit.length));
     line.append(listen,phrase,node('div',zh,'quotedZh'),label);
     line.hidden=lines.length>0;lines.push(line);body.append(line);
   }
   more.hidden=quotes.length===1;
   more.onclick=()=>{
      const expand=lines[1].hidden;
      for(const x of lines.slice(1))x.hidden=!expand;
      more.textContent=expand?'收起':'展开全部 '+quotes.length+' 条';
   };
 };
 for(const topic of topics){
   const b=node('button',topic.key);
   b.onclick=()=>{silence();draw(topic);};tabs.append(b);
 }
 draw(topics[0]);
}
