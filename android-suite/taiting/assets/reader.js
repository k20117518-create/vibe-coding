'use strict';
// Word boundaries are shared by display, tap-to-play and inference.
Object.assign(sounds,{
 'ยี่เป็ง':'jiː↘.peŋ→','กทม.':'kruŋ→.tʰeːp↘','กทม':'kruŋ→.tʰeːp↘','เกาะ':'kɔʔ↓','สมุย':'sa↓.muj↗','จ.เลย':'ʨaŋ→.wat↓.lɤːj→',
 'อยุธยา':'ʔa↓.jut↑.tʰa↑.jaː→','เชียงใหม่':'ʨʰiaŋ→.maj↓','กรุงเทพ':'kruŋ→.tʰeːp↘',
 'คับ':'kʰap↑','หรอ':'rɤː↗','ป่ะ':'paʔ↓','ปะ':'paʔ↓','มั้ย':'maj↑','เนอะ':'nɤʔ↑',
 'อ่ะ':'ʔaʔ↓','อะ':'ʔaʔ↓','จ้า':'ʨaː↘','จ๊ะ':'ʨaʔ↑','จ้ะ':'ʨaʔ↘','น้า':'naː↑',
 'นะค่ะ':'naʔ↑.kʰaʔ↑','นะคะ':'naʔ↑.kʰaʔ↑','นะครับ':'naʔ↑.kʰrap↑','ค่ะ':'kʰaʔ↘','คะ':'kʰaʔ↑',
 'สวัสดี':'sa↓.wat↓.diː→','หวัดดี':'wat↓.diː→','ได้':'daːj↘','สิ':'siʔ↓','ก็':'kɔː↘',
 'ฮ่า':'haː↘','หน่อย':'nɔj↓','โอเค':'ʔoː→.kʰeː→','รึยัง':'rɯ↑.jaŋ→','ฮะ':'haʔ↑',
 'แป๊บ':'pɛp↑','แป๊บนึง':'pɛp↑.nɯŋ→','อืม':'ʔɯːm→','อื้ม':'ʔɯːm↘','อือ':'ʔɯː→',
 'นึง':'nɯŋ→','ไง':'ŋaj→','ไร':'raj→','ท่าอากาศยาน':'tʰaː↘.ʔaː→.kaːt↓.sa↓.jaːn→',
 'สนามบิน':'sa↓.naːm↗.bin→','กรุงเทพมหานคร':'kruŋ→.tʰeːp↘.ma↑.haː↗.na↑.kʰɔːn→',
 'เทศกาล':'tʰeːt↘.sa↓.kaːn→','ประเพณี':'pra↓.pʰeː→.niː→','วันนี้':'wan→.niː↑',
 'พรุ่งนี้':'pʰruŋ↘.niː↑','ฉลอง':'ʨʰa↓.lɔːŋ↗','เชียงราย':'ʨʰiaŋ→.raːj→',
 'สุขสันต์':'suk↓.san↗','มาฆบูชา':'maː→.kʰa↑.buː→.ʨʰaː→','นาฬิกา':'naː→.li↑.kaː→',
 'อาสาฬหบูชา':'ʔaː→.saːn↗.ha↓.buː→.ʨʰaː→','ฮ่าๆ':'haː↘ haː↘','เปน':'pen→','โอเคร':'ʔoː→.kʰeː→','ปีนี้':'piː→.niː↑'
});
for(const p of places)if(p.sound)sounds[p.th]=p.sound;
const numPhones=['suːn↗','nɯŋ↓','sɔːŋ↗','saːm↗','siː↓','haː↘','hok↓','ʨet↓','pɛːt↓','kaːw↘'];
function digits(s,separate=false){
 let r=[];
 for(let i=0;i<s.length;i++){
  const d=+s[i],at=s.length-i-1;
  if(separate||s[0]==='0'||s.length>6){r.push(numPhones[d]);continue;}
  if(!d)continue;
  if(d===1 && at===0 && s.length>1)r.push('ʔet↓');
  else if(d===2&&at===1)r.push('jiː↘');
  else if(d!==1||at!==1)r.push(numPhones[d]);
  if(at)r.push(['','sip↓','rɔːj↑','pʰan→','mɯːn↓','sɛːn↗'][at]);
 }
 return r.join(' ');
}
function speakNumber(s,after){
 const raw=s.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664)).replace(/,/g,'');
 if(/^5{3,}$/.test(raw)&&!/^\s*(บาท|฿|คน|กิโล)/.test(after))return 'haː↘ haː↘ haː↘';
 const nums=raw.split(/[.:]/);
 if(raw.includes(':'))return digits(String(+nums[0]))+' naː→.li↑.kaː→'+(+nums[1]?' '+digits(String(+nums[1]))+' naː→.tʰiː→':'');
 return digits(nums[0])+(nums[1]?' ʨut↓ '+digits(nums[1],true):'');
}
const trailing=/[ัะาำิ-ฺ็-์]/;
const common=new Set('ผม ฉัน เรา เขา คุณ อยาก จะ มา ไป ดู กับ อยู่ เจอ เจอกัน ใน ที่ รัก คิดถึง กินข้าว สวัสดี ถึง ขอบคุณ นะ ครับ ค่ะ คะ ไหม กัน กี่ หรือยัง ตอน วันนี้ พรุ่งนี้ ไปเที่ยว ไปกิน ราคา สบายดี ไม่เป็นไร'.split(' '));
const breakWords=new Set('นะครับ นะคะ ครับ คะ ค่ะ จ้า หรือยัง ไหม มั้ย เหรอ หรอ'.split(' '));
const seg=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('th',{granularity:'word'}):null;
function wordsFor(s){
 const n=s.length,edges=new Set([n]),best=Array(n+1);
 if(seg)for(const v of seg.segment(s))edges.add(v.index);
 best[n]={score:0};
 for(let i=n-1;i>=0;i--){
  const consider=(end,phone,cost)=>{
   const score=cost+best[end].score;
   if(!best[i]||best[i].score>score)best[i]={score,end,phone};
  };
  for(let j=i+1;j<=Math.min(n,i+36);j++){
   const k=s.slice(i,j);
   if(j<n&&trailing.test(s[j]))continue;
   const p=sounds[k];
   if(p && k!=='กันที่' && !(k==='ว่าที่'&&s.slice(0,i).endsWith('เพราะ')) &&
      !(k==='มาบ'&&s.startsWith('มาบอก',i)) &&
      !(k==='ที่อยู่'&&s.startsWith('ที่อยู่ข้าง',i)) && !(k.length===1&&k!=='ก็'&&n>1)){
    let cost=common.has(k) ? .6 : 1;
    if(seg && !edges.has(j))cost+=1.8;
    if(k.length>8 && !common.has(k))cost+=.55;
    consider(j,p,cost);
   }
  }
  // Keep unknown words whole for the alternate grapheme voice.
  let j=i+1;
  while(j<n&&!edges.has(j)&&j-i<32)j++;
  consider(j,'',7+(j-i)*1.8);
  if(best[i].phone==='' && /[ะาบิ้]/.test(s[j-1])){
    const normal=s.slice(i,j).replace(/(.)\1+$/,'$1');
    if(sounds[normal])consider(j,sounds[normal],2);
  }
 }
 const out=[];
 for(let i=0;i<n;i=best[i].end)out.push({text:s.slice(i,best[i].end),phone:best[i].phone});
 return out;
}
function readingPlan(input,extra=[]){
 const text=input.replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/ํ([่้๊๋]?)า/g,'$1ำ');
 const entries=[];
 function gap(ms){if(entries.length){const last=entries[entries.length-1];last.gap=Math.max(ms,last.gap||0);}}
 function add(t,p,item=null){entries.push({text:t,phone:p||'',gap:0,term:!!item,item});}
 function parse(fragment){
  const re=/[๐-๙0-9]+(?:,[๐-๙0-9]{3})*(?:[.:][๐-๙0-9]+)?|น\.|[ก-ๅ็-๎]+|ๆ|[\n\r!?？。，！,.:;…]+|[^ก-๙0-9\n\r!?？。，！,.:;…]+/gu;
  let v;
  while((v=re.exec(fragment))!==null){
   const part=v[0];
   if(/^[0-9๐-๙]/.test(part)){
    for(let i=0;i<part.length;i+=18){
     const n=part.slice(i,i+18);
     add(n,speakNumber(n,fragment.slice(re.lastIndex)));
    }
   }else if(part==='ๆ'){
    const last=entries[entries.length-1];
    if(last){last.text+='ๆ';if(last.phone&&last.phone.length<85)last.phone+=' '+last.phone.split(' ').slice(-1)[0];}
   }else if(part==='น.' && entries.length && /[0-9๐-๙]/.test(entries[entries.length-1].text)){
    const last=entries[entries.length-1];if(!last.text.includes(':'))last.phone+=' '+sounds['นาฬิกา'];last.text+=' น.';
   }else if(/[ก-ฮ]/.test(part)){
    for(const w of wordsFor(part))add(w.text,w.phone);
   }else if(/[\n\r!?？。！.…]/.test(part))gap(460);
   else if(/[,，:;]/.test(part))gap(320);
   else gap(180);
  }
 }
 let pos=0;
 for(const h of termsIn(text,true,extra)){
  parse(text.slice(pos,h.at));
  const key=h.canonical||h.key;
  let pron=sounds[key];
  if(!pron){
   const split=wordsFor(key);
   if(split.every(w=>w.phone))pron=split.map(w=>w.phone).join(' ');
  }
  add(key,pron,h.item);
  pos=h.at+h.key.length;
 }
 parse(text.slice(pos));
 return entries;
}
// Group a natural phrase into one inference. Practice mode leaves room to repeat each word.
function audioGroups(entries,practice=false,index=-1){
 const out=[];
 let group=null;
 entries.forEach((w,i)=>{
  if(index>=0&&i!==index)return;
  if(!group){group={first:i,units:[],gap:0};out.push(group);}
  group.units.push([w.text,w.phone]);
  const next=entries[i+1];
  if(index>=0 || !next || practice || !w.phone || !next.phone || w.gap || group.units.length>=6 ||
      group.units.reduce((a,u)=>a+u[1].length,0)+next.phone.length>94 ||
      (group.units.length>=2&&breakWords.has(w.text))){
   group.gap=index>=0||!next?65:practice?Math.max(425,w.gap+130):Math.max(w.gap,155);
   group=null;
  }
 });
 return out;
}
