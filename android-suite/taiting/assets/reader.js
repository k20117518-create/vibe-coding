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
sounds['ไม่ได้']=sounds['ไม่']+' '+sounds['ได้'];
sounds['โอนเงิน']=sounds['โอน']+' '+sounds['เงิน'];
// Treat common multiword particles and verb groups as one replayable unit.
const chunks=new Set();
// Learn the pronunciation of a phrase from its existing recordings/phones.
// Only combine it when all components have a pronunciation.
for(const phrase of ['ไม่ เคย','ผ่าน ไป','แบบ นั้น','ทั้งๆ ที่','ปล่อย ให้','มา ตลอด','ยิ่ง ขึ้น','ชาติ นี้','เจอ หน้า','ความ เสียใจ','ความ โกรธ','คน เดียว','มี ปัญหา','เวลา ที่','ซ้ำ แล้ว ซ้ำ เล่า']){
 const words=phrase.split(' '),key=words.join('');
 if(!sounds[key]&&words.every(w=>sounds[w]))sounds[key]=words.map(w=>sounds[w]).join(' ');
 if(sounds[key])chunks.add(key);
}
for(const pair of ['ละ กัน','แล้ว กัน','ขนาด นี้','ขนาด นั้น','ออก ไป','ออก มา','เรียก รถ','ไป รับ','ใจ อ่อน','ตาม ใจ','เดี๋ยว นี้','ที่ จริง','อีก ที','เมื่อ กี้']){
 const [a,b]=pair.split(' ');
 if(sounds[a]&&sounds[b]){
   if(!sounds[a+b])sounds[a+b]=sounds[a]+' '+sounds[b];
   chunks.add(a+b);
 }
}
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
function speakNumber(s,after,before=''){
 const raw=s.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664)).replace(/,/g,'');
 if(/^5{3,}$/.test(raw)&&!numericContext(before)&&!/^\s*(บาท|฿|คน|กิโล)/.test(after))return 'haː↘ haː↘ haː↘';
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
      !(k==='หรือไม่'&&/^(มี|ได้|เคย|ใช่|อยาก)/.test(s.slice(j))) &&
      !(k==='มาบ'&&s.startsWith('มาบอก',i)) &&
      !(k==='ได้รับ'&&s.startsWith('ได้รับประทาน',i)) &&
      !(k==='ไปรับ'&&s.startsWith('ไปรับประทาน',i)) &&
      !(k==='มานะ'&&i>0&&/(ทัก|ส่ง|กลับ|โอน)$/.test(s.slice(0,i))) &&
      !(k==='หานะ'&&s.slice(0,i).endsWith('โทร')) &&
      !(k==='มายัง'&&s.startsWith('มายังไง',i)) &&
      !(k==='ที่อยู่'&&s.startsWith('ที่อยู่ข้าง',i)) && !(k.length===1&&k!=='ก็'&&n>1)){
    let cost=common.has(k) ? .6 : 1;
    if(k==='โอนเงิน'||chunks.has(k))cost=-1;
    if(k==='ไม่ได้'&&/^(รับประทาน|กิน)/.test(s.slice(j)))cost=-2;
    if(seg && !edges.has(j))cost+=1.8;
    if(k.length>8 && !common.has(k))cost+=.55;
    consider(j,p,cost);
   }
  }
  // Keep unfamiliar spellings together for the offline syllable rules.
  let j=i+1;
  while(j<n&&!edges.has(j)&&j-i<32)j++;
  consider(j,'',7+(j-i)*1.8);
  if(best[i].phone==='' && /[ะาบิ้]/.test(s[j-1])){
    const normal=s.slice(i,j).replace(/(.)\1+$/,'$1');
    if(sounds[normal])consider(j,sounds[normal],2);
  }
 }
 const out=[];
 for(let i=0;i<n;i=best[i].end){
  const part=s.slice(i,best[i].end),prev=out[out.length-1];
  // A final consonant of a new name can be mistaken for a standalone word.
  if(prev&&!best[i].phone&&part.length===1&&finalPhone[part]&&guessSyllable(prev.text+part)){
    prev.text+=part;prev.phone='';
  }else out.push({text:part,phone:best[i].phone});
 }
 return out;
}
// Keep the selected timbre for unfamiliar names. Try known subwords first,
// then score Thai syllables by vowel spelling, consonant class and live/dead ending.
// The reader continues to flag these estimates separately from dictionary entries.
const initialPhone={};
for(const [ipa,letters] of Object.entries({
 'k':'ก','kʰ':'ขฃคฅฆ','ŋ':'ง','ʨ':'จ','ʨʰ':'ฉชฌ','s':'ซศษส','j':'ญย','d':'ฎด',
 't':'ฏต','tʰ':'ฐฑฒถทธ','n':'ณน','b':'บ','p':'ป','pʰ':'ผพภ','f':'ฝฟ',
 'm':'ม','r':'รฤ','l':'ลฬฦ','w':'ว','h':'หฮ','ʔ':'อ'
}))for(const ch of letters)initialPhone[ch]=ipa;
const finalPhone={};
for(const [ipa,letters] of Object.entries({
 k:'กขคฆ',t:'จชซฎฏฐฑฒดตถทธศษส',p:'บปพฟภ',n:'ญณนรลฬ',m:'ม',ŋ:'ง',j:'ย',w:'ว'
}))for(const ch of letters)finalPhone[ch]=ipa;
const thaiVowels={
 'ะ':'a','ั':'a','า':'aː','ำ':'am','ิ':'i','ี':'iː','ึ':'ɯ','ื':'ɯː','ือ':'ɯː',
 'ุ':'u','ู':'uː','อ':'ɔː','เ':'eː','เะ':'e','เ็':'e','แ':'ɛː','แะ':'ɛ','แ็':'ɛ',
 'โ':'oː','โะ':'o','ไ':'aj','ใ':'aj','เา':'aw','เาะ':'ɔ','็อ':'ɔ','เิ':'ɤː','เอ':'ɤː',
 'เีย':'ia','เือ':'ɯa','ัว':'ua','ว':'ua','เอย':'ɤːj','รร':'a'
};
function guessSyllable(raw){
 const mark=(raw.match(/[่้๊๋]/)||[''])[0];
 let s=raw.replace(/[่้๊๋]/g,''),pre='';
 if(/^[เแโใไ]/.test(s)){pre=s[0];s=s.slice(1);}
 if(!initialPhone[s[0]])return null;
 const lead=s[0],high='ขฃฉฐถผฝศษสห'.includes(lead),low=!high&&!'กจฎฏดตบปอ'.includes(lead);
 let start=initialPhone[lead],skip=1;
 if(/^ห[งญนมยรลว]/.test(s)){start=initialPhone[s[1]];skip=2;}
 else if(/^(?:[กขค][รลว]|[ปพ][รล]|ตร|ผล)/.test(s)){start+=initialPhone[s[1]];skip=2;}
 let spelling=pre+s.slice(skip),end='',cost=1;
 if(!thaiVowels[spelling]&&s.length>skip&&finalPhone[s.slice(-1)]){
   end=finalPhone[s.slice(-1)];spelling=spelling.slice(0,-1);
 }
 if((spelling==='ว'||spelling==='ั'||spelling==='เ็'||spelling==='แ็')&&!end)return null;
 let vowel=thaiVowels[spelling];
 if(!spelling){
   if(end){vowel='o';cost=1.55;}
   else{vowel='a';cost=3;}
 }
 if(!vowel)return null;
 const short=!/ː|ia|ɯa|ua/.test(vowel);
 if(spelling==='รร'&&!end)end='n';
 if(!end&&short&&!/[mwj]$/.test(vowel))end='ʔ';
 const dead=/[ptkʔ]/.test(end);
 let tone=dead?(low?(short?'↑':'↘'):'↓'):(high?'↗':'→');
 if(mark)tone=(low?'↘↑↑↗':'↓↘↑↗')['่้๊๋'.indexOf(mark)];
 return {phone:start+vowel+end+tone,cost};
}
function spellingPhone(text){
 const raw=text.replace(/ๆ+$/,'').replace(/ทร์|ตร์|[ก-ฮ][ิุ]?์/g,'').replace(/(.)\1{2,}/g,'$1');
 const s=raw||text,n=s.length,dp=Array(n+1);
 dp[n]={cost:0,phone:''};
 for(let i=n-1;i>=0;i--){
  const take=(j,p,c)=>{
    if(dp[j]&&(!dp[i]||dp[i].cost>c+dp[j].cost))
      dp[i]={cost:c+dp[j].cost,phone:p+(j<n?'.'+dp[j].phone:'')};
  };
  for(let j=i+1;j<=Math.min(n,i+18);j++){
    if(!dp[j]||(j<n&&trailing.test(s[j])))continue;
    const part=s.slice(i,j),known=sounds[part];
    if(known&&part.length>1)take(j,known,.7);
    const syl=guessSyllable(part);
    if(syl)take(j,syl.phone,syl.cost);
  }
  // Last resort for malformed OCR is to spell the consonant, without
  // changing voices or breaking playback of the rest of the paragraph.
  take(i+1,initialPhone[s[i]]?initialPhone[s[i]]+'ɔː→':'',9);
 }
 const phone=dp[0].phone.replace(/^\.+|\.+$/g,'')||'ʔɔː→';
 return text.endsWith('ๆ')&&phone.length<85?phone+' '+phone:phone;
}
function readingPlan(input,extra=[]){
 const text=input.replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/ํ([่้๊๋]?)า/g,'$1ำ');
 const entries=[];
 const dialog=chatFrame(text);
 if(dialog&&dialog.pieces.length){
  for(const [raw,meaning] of dialog.pieces){
    const base=raw.replace(/ๆ+$/,'');
    // Keep the recognized spelling on screen while reading the intended question.
    const part=wordsFor(base==='ไงละ'?'ไงล่ะ':base==='ไหม่'?'ไหม':base);
    let phone=base==='555'?speakNumber(base,''):part.every(w=>w.phone)?part.map(w=>w.phone).join(' '):'';
    if(raw!==base&&phone)phone+=' '+phone;
    entries.push({text:raw.replace(/ๆ{3,}$/,'ๆๆ'),phone,meaning,term:false,gap:base.startsWith('ไง')?350:0});
  }
  return entries;
 }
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
     add(n,speakNumber(n,fragment.slice(re.lastIndex),fragment.slice(0,v.index)));
    }
   }else if(part==='ๆ'){
    const last=entries[entries.length-1];
    if(last&&!last.text.endsWith('ๆๆ')){last.text+='ๆ';if(last.phone&&last.phone.length<85)last.phone+=' '+last.phone.split(' ').slice(-1)[0];}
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
  group.units.push([w.text,w.phone||spellingPhone(w.text)]);
  const next=entries[i+1];
  if(index>=0 || !next || practice || !w.phone || !next.phone || w.gap || group.units.length>=10 ||
      group.units.reduce((a,u)=>a+u[1].length,0)+next.phone.length>140 ||
      (group.units.length>=2&&breakWords.has(w.text))){
   group.gap=index>=0||!next?65:practice?Math.max(470,w.gap+140):Math.max(w.gap,105);
   group=null;
  }
 });
 return out;
}
