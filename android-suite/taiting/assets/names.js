'use strict';
// Viterbi decoding of the on-device character CRF, shared with scripts/train_names.py.
// A span is a proposal. Evidence from the surrounding words is checked below.
function predictNames(input){
 const [tags,moves,weights]=nameModel,n=tags.length,out=[];
 const t='^^^'+input+'$$$',paths=[];
 let prev=Array(n).fill(0);
 for(let i=3;i<t.length-3;i++){
  const scores=Array(n).fill(0),path=[];
  const keys=['0'+t[i-1],'1'+t[i],'2'+t[i+1],'3'+t.slice(i-2,i),'4'+t.slice(i-1,i+1),
   '5'+t.slice(i,i+2),'6'+t.slice(i-3,i),'7'+t.slice(i,i+3)];
  for(const feature of keys){
   const w=weights[feature];
   if(w)for(let k=0;k<n;k++)scores[k]+=w[k];
  }
  for(let k=0;k<n;k++){
   if(i===3){if(tags[k][0]==='I')scores[k]=-Infinity;continue;}
   let best=-Infinity;
   for(let j=0;j<n;j++){
    if(tags[k][0]==='I'&&tags[j][1]!==tags[k][1])continue;
    const v=prev[j]+moves[j][k];
    if(v>best){best=v;path[k]=j;}
   }
   scores[k]+=best;
  }
  paths.push(path);prev=scores;
 }
 let last=prev.indexOf(Math.max(...prev)),end=input.length;
 for(let i=paths.length-1;i>=0;i--){
  if(tags[last][0]==='B')out.unshift({at:i,key:input.slice(i,end),kind:tags[last][1]==='F'?'节日':'地名'});
  if(tags[last][0]!=='I')end=i;
  last=paths[i][last];
 }
 return out;
}

const mapIndex=[new Map(),new Map()],browseNames=[];
function indexed(key,thai,item,short=false){
 const map=mapIndex[thai?1:0],head=key.slice(0,2);
 if(!map.has(head))map.set(head,[]);
 map.get(head).push({key,item,short});
}
function nameItem(th,cn,kind,note='',source=''){
 return {th,cn,kind,note,names:[th],zh:[cn],source};
}
function indexEntry(item){
 browseNames.push(item);
 indexed(item.cn,false,item);indexed(item.th,true,item);
}
const provinceLabels=new Map(termLists[1].filter(h=>h.item.kind==='地名').map(h=>[h.key,h.item.cn]));
provinceLabels.set('เลย','黎府');
const districtMap=new Map();
for(const [th,cn,prov,en] of districtData){
 const region=provinceLabels.get(prov)||prov;
 if(districtMap.has(th)){
  const item=districtMap.get(th);
  item.note+=' 另有同名地点在'+region+'。';
  continue;
 }
 const item=nameItem(th,cn,'地名',region+' · '+en);
 const short=th.replace(/^(อำเภอ|เขต)/,'');
 districtMap.set(th,item);
 item.names.push(short);item.roman=en;
 indexEntry(item);
 if(short.length>=3)indexed(short,true,item,true);
}
for(const [th,cn,kind] of landmarkData){
 if(!termLists[1].some(h=>h.key===th))indexEntry(nameItem(th,cn,kind));
}
for(const th of Object.keys(subdistrictData)){
 const latin=subdistrictData[th];
 const item=nameItem(th,latin+(th.startsWith('แขวง')?'街区':'乡'),'地名','采用泰国地名资料的拉丁拼写，同名地区需结合府和县判断。');
 indexed(th,true,item);
}
const combining=/[ัะาำิ-ฺ็-์]/;
const locBefore=/(?:ไปเที่ยว|เที่ยว|อยู่ที่|อยู่แถว|แถว|เดินทางไป|แวะ|มาจาก|กลับ|เจอกันที่|นัดกันที่|ถึง|จาก|ใน|ที่|ไป|มา|อยู่)\s*$/;
const placeHead=/^(?:อุทยานแห่งชาติ|อำเภอ|จังหวัด|ตำบล|หมู่บ้าน|แขวง|เขต|เมือง|ดอย|ภูเขา|ภู|เขา|เกาะ|ชายหาด|หาด|วัด|ถนน|ท่าเรือ|สถานี|ตลาดน้ำ|น้ำตก|สนามบิน|ทะเลสาบ|แม่น้ำ|บ้าน)/;
const notPlace=/^(?:อะไร|ไหม|ไหน|นี่|นั่น|นู่น|นั้น|นี้|โน่น|ที่|เดียว|อื่น|บ้าน(?:ฉัน|เรา|ผม|เขา|คุณ|พ่อ|แม่|เพื่อน|เธอ|เกิด|เอง)|กิน|ทาน|ดู|เจอ|ทำ|ซื้อ|ขาย|ติด|จ่าย|ทำงาน|ทำบุญ|นอน|หา|อยู่|เล่น|คุย|พัก|ขอ|ลอง|วัด(?:ไข้|ผล|ความ|ขนาด|ระดับ)|ตากผ้า|แพร่|รัก|เที่ยว|ตาม|ถ่าย|เดิน|ขึ้น|ออก|อ่าน|ส่ง|ช่วย|พบ|เรียน|รอ|เขา(?:บอก|เป็น|มา|ชอบ|ทำ|ไป)|ข้าง|เกาะ(?:ติด|รถ)|ใคร|เรา|คุณ|ฉัน|ด้วย|เดียวกัน|กัน|มี|บอก|คิด|ไหว้|นั่ง|ดื่ม|ไม่|ปกติ)/;
const genericPlace=new Set('สวนน้ำ สวนสัตว์ วัดใหม่ บ้านเพื่อน รีสอร์ต คาเฟ่ ชายทะเล สนามเด็กเล่น ทุกวัน เมื่อวาน ตอนนี้ กลางคืน ไหน ทุกที่ สวน สวนสาธารณะ มหาวิทยาลัย โรงพยาบาล โรงเรียน โรงแรม ห้องน้ำ สนามบิน วัด ตลาด ตลาดน้ำ เกาะ ภูเขา ถนน บ้าน บ้านเพื่อน ทะเล ชายหาด ห้าง ห้างสรรพสินค้า ร้านอาหาร ร้านกาแฟ ร้านค้า เมืองไทย เที่ยว ต่างประเทศ เมืองนอก สถานี งาน ร้านข้าว แถวนี้ แถวนั้น เลย ทะเลกัน ตาก แพร่ น่าน บ้านนอก จังหวัด อำเภอ ตำบล หมู่บ้าน'.split(' '));
const eventHead=/^(?:เทศกาล|งานประเพณี|ประเพณี|มหกรรม|งานบุญ)/;
const badEnding=/(?:อะไร|ทำไม|อย่างไร|แบบนี้|แบบไหน|ที่ไหน|ไหน|เมื่อไหร่|ที่นี่|ด้วยกัน|หรือยัง|ทุกปี|นี้|กัน|กันไหม|ค่ะ|นะครับ|แล้ว|เหรอ|มั้ย|ไหม|ปีนี้|ปีหน้า|ของเรา)$/;
const eventNouns={'ว่าว':'风筝','ข้าว':'稻米','ข้าวโพด':'玉米','ข้าวใหม่':'新米','ดอกบัว':'荷花','ดอกไม้':'鲜花','ดอกทิวลิป':'郁金香','ดอกไม้ไฟ':'烟花','ดอกกุหลาบ':'玫瑰','กุหลาบ':'玫瑰','ดอกทานตะวัน':'向日葵','ดอกซากุระ':'樱花','มะม่วง':'芒果','ทุเรียน':'榴莲','ลำไย':'龙眼','ลิ้นจี่':'荔枝','มะพร้าว':'椰子','กาแฟ':'咖啡','ชา':'茶','ส้ม':'橙子','ผลไม้':'水果','อาหาร':'美食','อาหารทะเล':'海鲜','ปลา':'鱼','กุ้ง':'虾','กล้วย':'香蕉','ไฟ':'灯光','หิมะ':'冰雪','ดนตรี':'音乐','ดนตรีแจ๊ส':'爵士乐','ภาพยนตร์':'电影','ศิลปะ':'艺术','หนังสือ':'图书','โคม':'花灯','โคมไฟ':'花灯','แสงดาว':'星光','ดาว':'星星','ดาวตก':'流星','พระจันทร์':'月亮','ลมหนาว':'冬风','สายรุ้ง':'彩虹','ช้าง':'大象','ผีเสื้อ':'蝴蝶','บอลลูน':'热气球','ผ้าไหม':'丝绸','หุ่น':'人偶','เรือ':'船','จักรยาน':'自行车','แมว':'猫','สุนัข':'狗','นก':'鸟'};
const eventQualifiers={'สีทอง':'金色','สีชมพู':'粉色','สีแดง':'红色','สีขาว':'白色','สีม่วง':'紫色','สีฟ้า':'天蓝色','สายรุ้ง':'彩虹','แห่งแสง':'光影','กลางคืน':'夜间','ฤดูหนาว':'冬季','ฤดูร้อน':'夏季','นานาชาติ':'国际','พื้นบ้าน':'民俗','หวาน':'甜','ประจำปี':'年度','ยักษ์':'巨型','ริมแม่น้ำ':'河畔'};
function eventGloss(name){
 const stem=name.replace(eventHead,'').trim();
 const suffix=name.startsWith('มหกรรม')?'盛会':'节';
 if(eventNouns[stem])return eventNouns[stem]+suffix;
 for(const end of Object.keys(eventQualifiers)){
  if(stem.endsWith(end)&&eventNouns[stem.slice(0,-end.length)])return eventQualifiers[end]+eventNouns[stem.slice(0,-end.length)]+suffix;
 }
 return '';
}
const placeTypes={'เมือง':'城','อำเภอ':'县','จังหวัด':'府','ตำบล':'乡','หมู่บ้าน':'村','บ้าน':'村','ดอย':'山','ภู':'山','ภูเขา':'山','เขา':'山','เกาะ':'岛','ชายหาด':'海滩','หาด':'海滩','วัด':'寺','ถนน':'路','เขต':'区','แขวง':'街区','น้ำตก':'瀑布','แม่น้ำ':'河','ทะเลสาบ':'湖','สนามบิน':'机场','ท่าเรือ':'码头','สถานี':'站','อุทยานแห่งชาติ':'国家公园','ตลาดน้ำ':'水上市场'};
const naturalNames={'แสงจันทร์':'月光','พระอาทิตย์':'太阳','ทะเลหมอก':'云海','สายหมอก':'云雾','สายลม':'清风','ตะวัน':'太阳','สายธาร':'溪流','สายฝน':'细雨','ฟ้าใส':'晴空','ฟ้า':'蓝天','ทอง':'金','ปะการัง':'珊瑚','สีชมพู':'粉色','แก้ว':'水晶','เพชร':'钻石','เพชรพลอย':'宝石','หิน':'岩石','ดวงดาว':'星辰','มุก':'珍珠','มรกต':'翡翠','นางฟ้า':'仙女','ดอกบัว':'莲花','มะลิ':'茉莉','บัว':'莲花','จันทร์':'月亮'};
function placeGloss(key){
 const head=(key.match(placeHead)||[])[0];
 if(!head)return '';
 const tail=key.slice(head.length),meaning=naturalNames[tail]||eventNouns[tail];
 return meaning?meaning+placeTypes[head]:'';
}
function acceptablePlace(key,before,after){
 if(notPlace.test(key)||genericPlace.has(key)||badEnding.test(key)||learnerWords[key]||
   /^(?:สวนดอกไม้|ร้าน|โรง|บริษัท|งาน|สถานที่|วัดใหม่|ทาง|ห้อง|บ้านคน|ป่า|แถวนี้|พรุ่งนี้|ต่างจังหวัด)/.test(key))return false;
 const head=key.match(placeHead);
 if(head){
  const suffix=key.slice(head[0].length);
  if(suffix.length<2||/^(?:อะไร|ของ|ที่|ไหน|นี้|ใน|เกิน|แถว|ไม่|เรา|คุณ|กำลัง|นั้น|จะ|เดียว)/.test(suffix))return false;
  if(!['บ้าน','เขา','วัด','เมือง'].includes(head[0]))return true;
 }
 return (/^(?:มี(?:งาน)?เทศกาล|จัด(?:งาน)?เทศกาล|อยู่ที่ไหน|จัดงานประเพณี)/.test(after)||
    /(?:ไปเที่ยว|อยู่แถว|เดินทางไป|เจอกันที่|นัดกันที่|จัดขึ้นที่|เที่ยวที่)\s*$/.test(before)||
    (head&&locBefore.test(before)))&&key.length>=4;
}
function previousQuestion(text,context){
 if(!context||!/^([ก-๎]{3,32})$/.test(text)||learnerWords[text]||genericPlace.has(text)||badEnding.test(text)||
   /^(ไม่|ยัง|แล้ว|น่า|ฉัน|ผม|อยาก|ต้อง|ไป|เปล่า|จำ|ขอ|ลอง|สวัสดี|ไม่มี|เดี๋ยว|ได้|ใคร|มี|คิด|พรุ่งนี้|วันนี้|กำลัง|สบาย|555|โอเค)/.test(text))return null;
 const prev=context.trim().split(/[。！？!?\n]/).filter(Boolean).pop()||'';
 if(/(什么节|哪个节|节日.*叫|节庆.*名|เทศกาลอะไร|เทศกาลไหน|ชื่องานอะไร|งานอะไร)/.test(prev))return '节日';
 if(/(哪个[府县市区岛]|什么地方|在哪[儿里]|去哪里|地名.*什么|จังหวัดอะไร|จังหวัดไหน|ไปไหน|อำเภออะไร|อยู่ที่ไหน|ชื่อเมืองอะไร)/.test(prev))return '地名';
 return null;
}
// The cloud can only annotate text that actually occurs on the Thai side.
// A label never adds new text to playback, even if the remote output is malformed.
function cloudNames(th,list){
 if(!Array.isArray(list))return [];
 const result=[];
 for(const raw of list.slice(0,16)){
  if(!raw||typeof raw.th!=='string'||typeof raw.zh!=='string')continue;
  const name=raw.th.trim(),zh=raw.zh.trim();
  if(!['节日','地名','景点','文化'].includes(raw.kind)||!/[ก-ฮ]/.test(name)||name.length<2||name.length>60||
   !/^[ก-๙A-Za-z0-9 .()-]+$/.test(name)||!th.includes(name)||!/^[\u3400-\u9fff·0-9]{1,18}$/.test(zh)||
   !/[\u3400-\u9fff]/.test(zh)||['未知','待确认','不确定','无','地名','节日'].includes(zh))continue;
  result.push({th:name,zh,kind:raw.kind});
 }
 return result;
}
function inferredItem(key,kind,origin,zh=''){
 const trial=zh||(kind==='节日'?eventGloss(key):placeGloss(key));
 const note=(origin==='联网 AI'?'联网 AI 根据本次对话标注。':origin==='上文推测'?'根据上一句的提问推测。':'本机模型根据句中用法推测。')+
   (trial?(zh?'中文为参考译名。':'中文按字面试译，请核对当地叫法。'):'暂时保留泰文原名，可用联网精译核对。');
 const item=nameItem(key,trial||key,kind,note,origin);
 item.hint=trial?'≈'+trial:kind==='地名'?'原名待核对':'';
 return item;
}
// A chat message can contain a space or a pasted line break after เทศกาล.
// Decode the closed form while mapping predictions back to the original spans.
function chatSpans(text){
 if(!/(เทศกาล|ประเพณี|มหกรรม)\s+[ก-ฮ]/.test(text))return predictNames(text);
 const ignore=new Set(),re=/(เทศกาล|ประเพณี|มหกรรม)(\s+)(?=[ก-ฮ])/g;
 let match;
 while((match=re.exec(text)))for(let i=re.lastIndex-match[2].length;i<re.lastIndex;i++)ignore.add(i);
 const indices=[];
 for(let i=0;i<text.length;i++)if(!ignore.has(i))indices.push(i);
 return predictNames(indices.map(i=>text[i]).join('')).map(s=>({...s,at:indices[s.at],
   key:text.slice(indices[s.at],indices[s.at+s.key.length-1]+1)}));
}
function termsIn(text,thai,extra=[]){
 const base=dictionaryHits(text,thai),candidates=[];
 const add=(at,key,item,priority,canonical)=>candidates.push({at,key,item,priority,canonical});
 for(const h of base)add(h.at,h.key,h.item,5,h.canonical);
 const index=mapIndex[thai?1:0];
 for(let i=0;i<text.length;i++){
  const options=index.get(text.slice(i,i+2));
  if(!options)continue;
  for(const {key,item,short} of options){
   if(!text.startsWith(key,i))continue;
   const after=text.slice(i+key.length);
   if(thai&&combining.test(after[0]||""))continue;
   if(short){
    if(genericPlace.has(key)||learnerWords[key]||notPlace.test(key)||/^(บ้าน|บาง|คลอง|น้ำ|เมือง|ตลาด|สนาม|สวน)$/.test(key))continue;
    if(text.trim()!==key&&!locBefore.test(text.slice(0,i))&&!/^(?:มีเทศกาล|จัดงาน|อยู่ที่ไหน)/.test(after))continue;
   }
   add(i,key,item,short?2:4);
  }
 }
 if(thai){
  for(const row of extra){
   const at=text.indexOf(row.th);
   if(at>=0)add(at,row.th,inferredItem(row.th,row.kind,row.zh?'联网 AI':'上文推测',row.zh),row.zh?4.5:1.5);
  }
  if(text.length<=1800&&/[ก-ฮ]/.test(text)){
   for(const proposal of chatSpans(text)){
    const at=proposal.at,kind=proposal.kind;
    const key=proposal.key.replace(/(?:นะครับ|นะคะ|ครับ|ค่ะ|นะ|จ้า|คะ)$/,'');
    const full=key.replace(/\s+/g,'');
    if(key.length<3||key.length>42||!/^[ก-๎]+$/.test(full)||combining.test(text[at+key.length]||''))continue;
    if(kind==='节日'){
     const stem=full.replace(eventHead,'');
     if(!eventHead.test(key)||stem.length<2||badEnding.test(stem)||/^(?:ใน|ที่|ของ|แบบ|อะไร|ไทย$|ไหน|ประจำปี$|ต่างๆ|สำคัญ|ใหม่$|เริ่ม|จัด|มี|นี้)/.test(stem))continue;
    }else if(!acceptablePlace(key,text.slice(0,at),text.slice(at+key.length)))continue;
    add(at,key,inferredItem(full,kind,'本机推测'),1,full);
   }
  }
 }
 // Specific full names can contain a shorter known word. Prefer dictionary entries
 // on ties and never let an uncertain span cover adjacent confirmed names.
 const kept=[];
 candidates.sort((a,b)=>b.priority-a.priority||b.key.length-a.key.length||a.at-b.at);
 for(const hit of candidates){
  const overlaps=kept.filter(x=>hit.at<x.at+x.key.length&&x.at<hit.at+hit.key.length);
  if(overlaps.length){
   if(overlaps.length!==1)continue;
   const x=overlaps[0];
   const contains=hit.at<=x.at&&hit.at+hit.key.length>=x.at+x.key.length;
   const extendedEvent=hit.item.kind==='节日'&&hit.priority===1&&
     (x.item.kind==='文化'||(x.item.kind==='节日'&&hit.item.hint));
   if(!contains||hit.key.length<=x.key.length||(hit.priority<4&&!extendedEvent)||x.item.source==='联网 AI')continue;
   kept.splice(kept.indexOf(x),1);
  }
  kept.push(hit);
 }
 return kept.sort((a,b)=>a.at-b.at);
}
