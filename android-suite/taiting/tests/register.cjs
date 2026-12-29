const {readFileSync}=require('fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['chat','lexicon','terms','reader','meanings','gloss','geo','name-model','names','register','usage-data','usage'].map(f=>readFileSync('assets/'+f+'.js','utf8')).join('\n');
const {match,chatFrame,chatEnvelope,wrapChat,readingPlan,wordHint,audioGroups,usageCounts,usageExamples,usageTotals,usageTopics,usageQuotes,comparisons,freqText,freq,byThai,byChinese,localForm,adaptForm,styleThai}=vm.runInNewContext(src+';({match,chatFrame,chatEnvelope,wrapChat,readingPlan,wordHint,audioGroups,usageCounts,usageExamples,usageTotals,usageTopics,usageQuotes,comparisons,freqText,freq,byThai,byChinese,localForm,adaptForm,styleThai})');
for(const ending of ['ไงละ','ไงล่ะ','ไง']){
 const s='บอกว่าให้ส่งรูปมา'+ending+' ไหนรูป'+'ๆ'.repeat(8);
 const m=match(s,true),plan=readingPlan(s);
 assert.match(m.translation,/让你把照片发过来.*照片呢？照片呢/);
 assert.doesNotMatch(m.translation,/哪里|怎么|如何|让我/);
 assert.equal(plan.length,7);
 assert.equal(plan.map((w,i)=>wordHint(plan,i).zh).join('/'),'都说了/让／叫/发照片/过来/嘛／提醒/…呢？/照片（强调）');
 assert.ok(plan.every(w=>!!w.phone));assert.ok(plan.at(-1).phone.split(' ').length<=2);
 assert.equal(audioGroups(plan,true).length,7);
}
for(const [s,v] of [
 ['บอกให้ส่งรูปมาไงล่ะ ไหนรูปๆ','把照片发过来'],['บอกให้ส่งเอกสารไปไง','把文件发过去'],
 ['ไหนบอกว่าจะโทรกลับ','不是说要回电话吗'],['บอกแล้วไงว่าไม่ว่าง','都说了没空'],
 ['โอนเงินมายังไง','怎么把钱转过来'],['โอนเงินอย่างไร','怎么转账'],['ต้องโอนเงินที่ไหน','在哪儿转账'],
 ['โอนเงินมา ๒๐๐ บาทแล้ว','转过来200泰铢'],['อย่าโอนเงินมา','别把钱转过来'],['ยังไม่ได้โอนเงิน','还没转账']
])assert.ok(match(s,true).translation.includes(v),s);
for(const s of ['โอนมา 1.25 บาท','บอกว่าให้ส่งรูปมาไงละ ไหนไฟล์','เขาบอกว่าไม่ต้องโอนเงิน','ถ้าไม่โอนเงินจะทำยังไง','ทำยังไงล่ะ','บอกให้โอนเงินมา 1200 บาท ไง ไหนเงิน'])assert.equal(chatFrame(s),null,s);
assert.ok(chatFrame('ไหนเงิน','我马上转账').used);
assert.equal(wrapChat(chatEnvelope('ไหนบอกว่าวันนี้มีประชุม'),{translation:'今天开会。'}).translation,'不是说「今天开会」吗？');
for(const [z,forms] of [
 ['你吃饭了吗？',['กินข้าวหรือยัง','กินข้าวยัง','รับประทานอาหารแล้วหรือยัง']],
 ['明天有空吗',['พรุ่งนี้ว่างไหม','พรุ่งนี้ว่างมั้ย','พรุ่งนี้คุณมีเวลาว่างหรือไม่']],
 ['你在干嘛',['ทำอะไรอยู่','ทำไรอยู่','ขณะนี้คุณกำลังทำอะไรอยู่']],
 ['对不起',['ขอโทษ','โทษทีนะ','ขออภัย']],
 ['请稍等',['รอแป๊บนึง','รอแป๊บนะ','กรุณารอสักครู่']]
]){
 forms.forEach((t,i)=>assert.equal(localForm(z,i).translation,t));
}
assert.equal(styleThai(localForm('你在哪里',1).translation,2,'你在哪里'),'อยู่ไหนคะ');
assert.equal(styleThai(localForm('吃饭了吗',2).translation,1,'吃饭了吗'),'รับประทานอาหารแล้วหรือยังครับ');
assert.match(localForm('我今天没空，明天再聊吧',2).translation,/ไม่สะดวก.*พรุ่งนี้/);
assert.equal(adaptForm('คุณส่งเอกสารมาให้ฉันได้ไหม',2,'能发文件吗'),'คุณส่งเอกสารมาให้ฉันได้หรือไม่');
assert.equal(adaptForm('ไปเชียงใหม่ได้ไหม',1,'能去清迈吗'),'ไปเชียงใหม่ได้มั้ย');
for(const th of [...byThai.keys(),...usageExamples.map(row=>row[2])]){
 const plan=readingPlan(th);
 assert.ok(plan.length);
 for(const [i,w] of plan.entries()){
  assert.ok(w.phone,'no sound '+w.text+': '+th);
  assert.ok(wordHint(plan,i).zh,'no meaning '+w.text+': '+th);
 }
}
assert.ok(Object.keys(usageCounts).length>20000);
assert.ok(usageExamples.length>=132);
for(const {words} of comparisons)for(const w of words)assert.ok(usageCounts[w],w);
assert.equal(new Set(usageExamples.map(r=>r[1])).size,usageExamples.length);
assert.equal(freqText(freq('กินข้าว',0)),'74.4');
assert.equal(freqText(freq('รับประทานอาหาร',2)),'26.5');
for(const reg of [0,1,2]){
 const topic=usageTopics(readingPlan(localForm('吃饭了吗',reg).translation))[0];
 assert.equal(topic.words.length,3);
 assert.ok(usageQuotes(topic,reg)[0][2].includes(topic.key));
}
console.log(byChinese.size,'Chinese forms',byThai.size,'Thai forms',usageExamples.length,'quotes',usageTotals.join('+'),'corpus tokens');
const wait=usageTopics(readingPlan(localForm('请稍等',0).translation))[0];
assert.equal(wait.key,'รอแป๊บนึง');
assert.equal(usageQuotes(wait,0)[0][2],'รอแป๊บนึง');
assert.ok(usageQuotes({key:'รอ',words:['รอ']},0).every(r=>!r[2].includes('ทำอะไรอยู่')));
