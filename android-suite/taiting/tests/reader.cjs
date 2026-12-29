const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['chat','lexicon','terms','reader','meanings','gloss','geo','name-model','names'].map(f=>fs.readFileSync('assets/'+f+'.js','utf8')).join('\n');
const {places,sounds,readingPlan,wordHint,phrases,phraseWithTerms,audioGroups,termsIn,protectTerms,restoreTerms}
=vm.runInNewContext(code+';({places,sounds,readingPlan,wordHint,phrases,phraseWithTerms,audioGroups,termsIn,protectTerms,restoreTerms})');
fs.writeFileSync('build/pronunciations.txt',Object.values(sounds).join('\n'));
const lines=[];
function demo(text,practice=false,rate=practice?.65:.75){
 const plan=readingPlan(text);
 const groups=audioGroups(plan,practice);
 const out=groups.map(g=>[rate,g.gap,...g.units.map(u=>u[1])].join('\t'));
 lines.push(...out,'');
}
for(const p of places){
 for(const [aliases,th,expected] of [[p.zh,false,p.th],[p.names,true,p.cn]]){
  for(const name of aliases){
    const r=phraseWithTerms(name,th);
    assert.equal(r?.translation,expected,name);
  }
 }
}
for(const th of [...phrases.flatMap(p=>p.th),...places.flatMap(p=>p.names)]){
 const r=readingPlan(th);assert.ok(r.length,th);
 for(const [i,w] of r.entries()){
   assert.ok(wordHint(r,i).zh,"Missing meaning: "+th+" / "+w.text);
   assert.ok(w.phone,w.text);
 }
}
for(const [input,expected] of [['泼水节','สงกรานต์'],['ฉันอยากไปฉลองสงกรานต์ที่เชียงใหม่','我想去清迈过宋干节'],['清迈天灯节','ยี่เป็ง'],['清迈水灯节','วันลอยกระทงที่เชียงใหม่'],['苏梅岛','เกาะสมุย'],['我想去清迈过泼水节','อยากไปฉลองสงกรานต์ที่เชียงใหม่'],['明天我们一起去清迈玩吧','พรุ่งนี้พวกเราไปเที่ยวเชียงใหม่กันเถอะ'],['สงกรานต์ปีนี้ไปเชียงใหม่กันไหม','今年宋干节一起去清迈吗？'],['เชียงใหม่','清迈'],['วันลอยกระทง','水灯节']]){
 assert.equal(phraseWithTerms(input,/[ก-ฮ]/.test(input)).translation,expected,input);
}
const festival='เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ';
const correct='因为那空沙旺有花灯节。';
for(const [input,expected] of [
 [festival,correct],[festival+'นะคะ',correct],[festival.replace('เพราะ','เพราะว่า'),correct],
 ['เพราะที่นครสวรรค์มีเทศกาล หุ่นโคมไฟ',correct],
 ['เพราะที่นครสวรรค์มีเทศกาล\nหุ่นโคมไฟ',correct],
 ['ที่จังหวัดนครสวรรค์มีงานเทศกาลหุ่นโคมไฟ','那空沙旺有花灯节。'],
 ['มีเทศกาลหุ่นโคมไฟที่นครสวรรค์','那空沙旺有花灯节。'],
 ['เทศกาลหุ่นโคมไฟนครสวรรค์','那空沙旺花灯节'],
 ['ที่เชียงใหม่มีเทศกาลดอกไม้ไหม','清迈有鲜花节吗？'],
 ['ปีนี้เชียงใหม่จัดงานเทศกาลสงกรานต์','今年清迈举办宋干节。'],
 [correct,festival],['那空沙旺花灯节','เทศกาลหุ่นโคมไฟที่นครสวรรค์']
])assert.equal(phraseWithTerms(input,/[ก-ฮ]/.test(input))?.translation,expected,input);
for(const input of [festival,festival.replace('เทศกาล','เทศกาล\n'),festival.replace('เพราะ','เพราะว่า')]){
 const plan=readingPlan(input);
 assert.equal(plan.map((w,i)=>wordHint(plan,i).zh).join('|'),'因为|在|那空沙旺|有|花灯节');
 assert.equal(plan.map((w,i)=>wordHint(plan,i).kind).join('|'),'||地名||节日');
 assert.equal(plan[4].text,'เทศกาลหุ่นโคมไฟ');
 assert.equal(audioGroups(plan,true).length,5);
 assert.equal(audioGroups(plan,true,4)[0].units[0][0],'เทศกาลหุ่นโคมไฟ');
 assert.equal(protectTerms(input,termsIn(input,true)),'เพราะ'+(input.includes('ว่า')?'ว่า':'')+'ที่ 971 มี 972');
}
for(const input of ['สวรรค์','ประภาคาร','ไปเลย','อย่าเผยแพร่','ตากผ้า','หนึ่งร้อยเอ็ดบาท'])
 assert.equal(termsIn(input,true).length,0,input);
for(const item of places)for(const alias of item.names){
 const plan=readingPlan(alias);
 assert.equal(plan.length,1,alias);
 assert.equal(wordHint(plan,0).kind,item.kind,alias);
 assert.equal(wordHint(plan,0).zh,item.cn,alias);
}
const test=readingPlan('สวัสดีค่ะ วันนี้ทำอะไรอยู่คะ？กินข้าวหรือยัง');
assert.equal(test.map(w=>w.text).join('|'),'สวัสดี|ค่ะ|วันนี้|ทำ|อะไร|อยู่|คะ|กินข้าว|หรือยัง');
assert.equal(test[6].gap,460);
assert.equal(audioGroups(test,true).length,test.length);
assert.equal(audioGroups(test,true,4)[0].first,4);
const hits=termsIn('普吉岛和清迈',false);
assert.equal(restoreTerms('972 และ 971',hits,false),'เชียงใหม่และภูเก็ต');
assert.equal(restoreTerms('972 และ 972',hits,false),null);
assert.equal(protectTerms('971 普吉岛和清迈',hits),null);
demo('อยากไปฉลองสงกรานต์ที่เชียงใหม่');
demo('อยากไปฉลองสงกรานต์ที่เชียงใหม่',true);
demo('สวัสดีค่ะ วันนี้ทำอะไรอยู่คะ กินข้าวหรือยัง');
demo('สวัสดีค่ะ วันนี้ทำอะไรอยู่คะ กินข้าวหรือยัง',true);
demo('กรุงเทพฯ เชียงใหม่ ภูเก็ต เกาะสมุย พัทยา สนามบินสุวรรณภูมิ');
demo('สงกรานต์ วันลอยกระทง ยี่เป็ง ไหว้ ทำบุญ');
demo('พรุ่งนี้ไปเชียงใหม่กันไหม',false,.6);
demo('คิดถึงนะครับ',true);
demo('ได้สิ ก็ได้ ได้เหรอ');
demo('ขอบคุณค่ะ ขอบคุณครับ สวัสดีค่ะ สวัสดีครับ');
demo(festival);
demo(festival,true);
demo('ปีนี้ที่เมืองแสงดาวมีเทศกาลว่าวสายรุ้ง',true);
demo('ปีนี้ที่แม่ริมมีเทศกาลดอกบัวสีชมพู',true);
demo('นัดเจอกันที่ร้านกาแฟตอนบ่ายสามนะ');
demo('ไป ที่ ดี มา อยาก มี ก็ ค่ะ ครับ นะ แต่ อะ กิน ซื้อ ทุก รอ เก้า',true);
for(const [word,phone] of [['โน๊ต','noːt↑'],['โบ๊ท','boːt↑'],['ญาญ่า','jaː→.jaː↘'],['ภูวินทร์','pʰuː→.win→'],['เจฟ','ʨeːp↓']]){
 const g=audioGroups(readingPlan(word));
 assert.equal(g[0].units[0][1],phone,word);
}
demo('ภูวินทร์ ญาญ่า โบ๊ท');
fs.writeFileSync('build/voice-test.tsv',lines.join('\n')+'\n');
console.log(places.length+' Thai terms and '+phrases.length+' entries tested');
for(const [s,key,meaning] of [
 ['ฝนตกขนาดนี้ยังจะออกไปอีกเหรอ','ขนาดนี้','这么'],
 ['เออ ตามใจละกัน ไม่อยากเถียงแล้ว','ละกัน','就…吧'],
 ['เดี๋ยวแวะไปรับนะ ไม่ต้องเรียกรถเอง','ไปรับ','去接'],
 ['โอนเงินมา 555','555','555'],['เล่นด้วยนะ 555','555','哈哈哈']
]){
 const parts=readingPlan(s),i=parts.findIndex(w=>w.text===key);
 assert.ok(i>=0&&parts[i].phone,s);
 assert.ok(wordHint(parts,i).zh.includes(meaning),s);
}
assert.ok(readingPlan('ไปรับประทานอาหาร').every(w=>w.text!=='ไปรับ'));

const invitation=readingPlan('เที่ยงนี้ไปกินข้าวกันไหม่');
assert.deepEqual(Array.from(invitation,(w,i)=>wordHint(invitation,i).zh),['今天中午','去','吃饭','一起','吗']);
assert.equal(invitation.at(-1).phone,readingPlan('ไหม')[0].phone);
assert.equal(invitation.map(w=>w.text).join(''),'เที่ยงนี้ไปกินข้าวกันไหม่');
