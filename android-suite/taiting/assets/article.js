'use strict';
// OCR coordinates stay in the image's coordinate system, independent of zoom and scrolling.
function readingOrder(boxes,width){
 const rows=[];
 for(const b of boxes.slice().sort((a,b)=>a.y+a.h/2-b.y-b.h/2)){
   const row=rows[rows.length-1],first=row&&row[0];
   if(first&&Math.abs(first.y+first.h/2-b.y-b.h/2)<Math.min(first.h,b.h)*.52)row.push(b);
   else rows.push([b]);
 }
 const sorted=[];
 let group=0,prev;
 for(let row=0;row<rows.length;row++){
   const items=rows[row].sort((a,b)=>a.x-b.x);
   for(const b of items){
     let wrap=false;
     if(prev&&items.length===1&&rows[row-1].length===1){
       const scale=(prev.h+b.h)/2,gap=b.y-prev.y-prev.h;
       const sameColumn=Math.abs(prev.x-b.x)<Math.max(scale*.57,width*.025);
       const similar=Math.min(prev.h,b.h)>=Math.max(prev.h,b.h)*.55;
       // Closing punctuation alone doesn't end a multi-sentence chat bubble.
       const end=/[!?。！？…][”"']?$/.test(prev.text.trim());
       wrap=similar&&sameColumn&&gap<scale*.52&&gap>-scale*.33&&
         prev.w>=Math.min(width*.46,scale*6.5)&&(!end||gap<scale*.32);
     }
     if(!wrap)group++;
     sorted.push({...b,row,group});prev=b;
   }
 }
 return sorted;
}
function gatherLines(boxes,picked){
 let prev=-2,out='';
 boxes.forEach((b,i)=>{
   if(!picked.has(i))return;
   const a=boxes[prev],s=b.text.trim();
   if(a){
     const wrap=b.group===a.group&&i===prev+1;
     // Thai does not require a space at a visual line break. Retain word boundaries in Latin text.
     const newClause=/^(?:ความ(?:รู้สึก|เสียใจ|โกรธ|เจ็บปวด)|ต่อให้|ปล่อยให้|แต่ว่า|เพราะว่า|วันต่อมา|อย่างไรก็ตาม)/.test(s);
     out+=a.row===b.row?' ':!wrap?'\n\n':!newClause&&/[ก-๎]$/.test(out)&&/^[ก-๎]/.test(s)?'':' ';
   }
   out+=s;prev=i;
 });
 return out;
}
// Split at paragraph, sentence, phrase, then word or grapheme boundaries. Preserve
// original separators separately so retries and joining never depend on model whitespace.
function splitArticle(value,limit){
 const parts=[];
 let word,character;
 if(typeof Intl.Segmenter==='function'){
   word=new Intl.Segmenter('th',{granularity:'word'});
   character=new Intl.Segmenter('th',{granularity:'grapheme'});
 }
 function cut(s){
   const head=s.slice(0,limit+1);
   for(const re of [/[。！？!?…]+[」”"’]?|[.](?=\s)|(?:นะ|ครับ|ค่ะ|แล้ว|คะ|เลย|จ้า|ไหม)(?=\s)/gu,/[，、；,;]+(?!\d)|\s+/gu]){
     let best=0,m;
     while((m=re.exec(head))&&re.lastIndex<=limit)best=re.lastIndex;
     if(best>=limit*.45)return best;
   }
   for(const seg of [word,character]){
     if(!seg)break;
     let best=0;
     for(const item of seg.segment(s.slice(0,limit+32))){
       if(item.index>limit)break;
       best=item.index;
     }
     if(best>limit*.45)return best;
   }
   let n=limit;
   while(n>1&&(/[\uDC00-\uDFFF\u0E31\u0E33-\u0E3A\u0E47-\u0E4E\u0300-\u036f\uFE0F]/.test(s[n])||/[เ-ไ]/.test(s[n-1])))n--;
   return n;
 }
 let separator='';
 for(const line of value.trim().split(/(\s*\n\s*)/)){
   if(!line.trim()){separator+=line;continue;}
   let rest=line;
   while(rest){
     const end=rest.length<=limit?rest.length:cut(rest);
     const raw=rest.slice(0,end),text=raw.trim();
     if(text){
       parts.push({text,before:separator+raw.slice(0,raw.indexOf(text))});
       separator=raw.slice(raw.lastIndexOf(text)+text.length);
     }else separator+=raw;
     rest=rest.slice(end);
   }
 }
 return parts;
}

// A line in an image is a layout boundary. A translation unit is determined
// by the text itself, independently of the original line length.
function sentenceUnits(value,thai,limit){
 const units=[];
 const source=value.trim();
 let start=0,before='';
 function add(end){
   const raw=source.slice(start,end),text=raw.trim();
   start=end;
   if(!text){before+=raw;return;}
   const parts=text.length<=limit?[{text}]:splitArticle(text,limit);
   parts[0].before=before+raw.slice(0,raw.indexOf(text));
   for(const p of parts)units.push(p);
   before=raw.slice(raw.lastIndexOf(text)+text.length);
 }
 const breaks=/[。！？!?…；;]+[”’」』"']*|\.(?=\s|$)|\s+|ต่อให้|ถึงแม้ว่า|อย่างไรก็ตาม|หลังจากนั้น|นอกจากนี้|ขณะเดียวกัน|ตรงกันข้าม|ในที่สุด|ปล่อยให้|ทั้งนี้|ที่จริงแล้ว|แต่(?:ฉัน|ผม|เรา|เขา|มึง|กู|เธอ|คุณ)|ความ(?:รู้สึก|เสียใจ|โกรธ|เจ็บปวด|จริง)|(?:ครับ|ค่ะ|จ้ะ|จ้า|ไหม|มั้ย|เหรอ|หรือเปล่า|นะคะ|นะครับ)(?=[ก-ฮเ-ไ])/gu;
 let m;
 while((m=breaks.exec(source))){
   const token=m[0],at=m.index,end=breaks.lastIndex;
   if(/[\n\r]/.test(token)){add(end);continue;}
   if(/^[。！？!?…；;.]/.test(token)){
     // A full stop in a time, initial or common abbreviation is not a sentence.
     if(token==='.'&&/(?:น|พ\.ศ|ด\.ช|ด\.ญ|ดร|[A-Za-z])$/.test(source.slice(Math.max(0,at-4),at)))continue;
     if(token[0]==='?'&&/https?:\/\/\S+$/.test(source.slice(Math.max(0,at-240),at)))continue;
     add(end);continue;
   }
   if(!thai)continue;
   const left=source.slice(Math.max(start,at-52),at).trim(),right=source.slice(end,end+32);
   if(!left||!right)continue;
   const terminal=/(?:นะ|ค่ะ|คะ|ครับ|จ้ะ|จ้า|ไหม|มั้ย|เหรอ|หรือเปล่า|แล้ว|เลย|ที่สุด|มาตลอด|อีกแล้ว|ตลอดไป|จริงๆ)$/.test(left);
   const subject=/^(?:ฉัน|ผม|เรา|คุณ|เธอ|เขา|กู|มึง|พวก|ตอนนี้|พรุ่งนี้|วันนี้|เมื่อคืน|ตอนเช้า|ตอนเย็น|วันต่อมา|จากนั้น|ชาตินี้|เพื่อน|พ่อ|แม่|มัน|ใคร|อย่า|ขอให้|เป็นวัน)/.test(right);
   if(/^\s/.test(token)){
     // Don't cut before a dependent clause or an object after a connector.
     if(/(?:ที่|ว่า|เพราะ|ถึง|ของ|ให้|หรือ|และ|แต่|ถ้า|ทั้งๆ|กับ|เพื่อ|ตั้งแต่|แล้วก็)$/.test(left))continue;
     if(/^(?:ที่|เพราะ|และ|หรือ|ก็|ด้วย|โดย|ทำให้|ซึ่ง|กว่า|จึง|ๆ)/.test(right))continue;
     if(/^(?:ไม่ว่า|ถึงแม้|ทั้งๆ|แม้|เมื่อ|ถ้า)/.test(left)&&!terminal&&left.length<45)continue;
     if(/^(?:ฉัน|ผม|เรา|กู|มึง|เขา|เธอ|คุณ)ก็/.test(right)&&/(?:หรือไม่|ทุกครั้ง|มีปัญหา|เวลาไหน)/.test(left))continue;
     if((terminal&&(subject||left.length>=12))||(subject&&left.length>=22)||
        (left.length>=32&&/^(?:แต่|ทั้งๆ|แม้ว่า|พอถึง|เพราะฉะนั้น|เวลานั้น|ตอนที่|ทุกครั้ง|เมื่อวาน|ในวัน)/.test(right)))add(end);
   }else if(/^(?:ครับ|ค่ะ|จ้ะ|จ้า|ไหม|มั้ย|เหรอ|หรือเปล่า|นะคะ|นะครับ)$/.test(token)){
     if(subject||/^(?:แต่|แล้ว|ถ้า|ทำไม|เดี๋ยว|อยาก|ช่วย)/.test(right))add(end);
   }else if((left.length>=18||token==='ปล่อยให้'&&left.length>=12)&&!/(?:เพราะ|ว่า|กับ|ให้|รู้สึก|มี|ความ|และ|คือ|ซึ่ง|ของ|ถึง|ใน|ที่|โดย|ไม่|จาก)$/.test(left)){
     if(token.startsWith('ความ')&&(!/\s/.test(source[at-1])||left.length<24))continue;
     if(token.startsWith('แต่')&&left.length<30)continue;
     add(at);
   }
 }
 add(source.length);
 return units;
}

// Keep a source unit intact through dispatch and rendering. Online calls can
// contain several indexed units, while local models translate one at a time.
function articleRequests(text,thai,limit,cloud,screenMessages=false){
 const units=sentenceUnits(text,thai,Math.min(limit,thai?144:100));
 const requests=[];
 for(const part of units){
   const last=requests[requests.length-1];
   if(cloud&&last&&last.units.length<10&&(screenMessages||!part.before.includes('\n'))&&
      last.text.length+part.before.length+part.text.length<=limit){
      last.units.push(part);
      last.text+=part.before+part.text;
   }else requests.push({...part,units:[part]});
 }
 return requests;
}
function pairRows(part,thai,translation,translations,words){
 const sources=part.units||[part];
 const aligned=Array.isArray(translations)&&translations.length===sources.length&&
   translations.every(t=>typeof t==='string'&&t.trim());
 // Never guess a one-to-one correspondence from punctuation in the target.
 return (aligned?sources:[part]).map((u,i)=>{
   const target=aligned?translations[i].trim():translation;
   const th=thai?u.text:target,zh=thai?target:u.text;
   return {th,zh,words:checkedGlosses(th,words),grouped:!aligned&&sources.length>1};
 });
}

// Drawing is separate from hit testing. A sweep can still start inside any
// individual line without putting a border around every line of a paragraph.
function selectionRects(boxes,picked,byLine){
 const rects=[];
 boxes.forEach((line,i)=>{
   const active=picked.has(i),prev=rects[rects.length-1];
   if(!byLine&&prev&&line.group===prev.group&&active===prev.active){
     prev.x=Math.min(prev.x,line.x);
     prev.right=Math.max(prev.right,line.x+line.w);
     prev.bottom=Math.max(prev.bottom,line.y+line.h);
   }else rects.push({x:line.x,y:line.y,right:line.x+line.w,bottom:line.y+line.h,active,group:line.group,first:i});
 });
 return rects;
}
