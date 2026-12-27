const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['chat','lexicon','terms','reader','meanings','gloss','geo','name-model','names'].map(f=>fs.readFileSync('assets/'+f+'.js','utf8')).join('\n');
const {termsIn,phraseWithTerms,predictNames,cloudNames,previousQuestion,browseNames,phrases,readingPlan,wordHint,districtData,landmarkData,subdistrictData}
 =vm.runInNewContext(code+';({termsIn,phraseWithTerms,predictNames,cloudNames,previousQuestion,browseNames,phrases,readingPlan,wordHint,districtData,landmarkData,subdistrictData})');
const novel='ปีนี้ที่เมืองแสงดาวมีเทศกาลว่าวสายรุ้ง';
const hits=termsIn(novel,true);
assert.equal(predictNames(novel).map(n=>n.key).join('|'),'เมืองแสงดาว|เทศกาลว่าวสายรุ้ง');
assert.equal(hits.map(h=>h.item.kind).join('|'),'地名|节日');
assert.ok(hits.every(h=>h.item.source==='本机推测'));
assert.ok(hits.every(h=>novel.slice(h.at,h.at+h.key.length)===h.key));
assert.equal(phraseWithTerms(novel,true).translation,'今年星光城有彩虹风筝节。');
for(const [s,want] of [
 ['ปีนี้ที่แม่ริมมีเทศกาลดอกบัวสีชมพู','今年湄林县有粉色荷花节。'],
 ['ที่อำเภอแม่ริมมีเทศกาล ดอกบัวสีชมพู','湄林县有粉色荷花节。'],
 ['ไปเที่ยวดอยสายหมอกกันไหม','一起去云雾山玩吗？'],
 ['ที่ปากช่องมีเทศกาลบอลลูนนานาชาติ','巴冲县有国际热气球节。'],
 ['ที่แม่ริมมีเทศกาลดนตรีพื้นบ้าน','湄林县有民俗音乐节。'],
 ['เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ','因为那空沙旺有花灯节。'],
 ['เทศกาลแห่เทียนพรรษา','蜡烛节'],
 ['ไปอำเภอแม่ริม','去湄林县']
])assert.equal(phraseWithTerms(s,true)?.translation,want,s);
assert.equal(phraseWithTerms('湄林县',false).translation,'อำเภอแม่ริม');
assert.equal(termsIn('ตำบลสุเทพ',true)[0].item.kind,'地名');
for(const t of ['ไปทานกาแฟกัน','ไปเที่ยวสวนน้ำกันไหม','เจอกันที่ร้านกาแฟ','ฉันทำงานที่บริษัท','เทศกาลนี้จัดที่ไหน','ที่นี่มีเทศกาลอะไรบ้าง','ไปวัดความดัน','ไปโรงเรียน','ไปดูหนังกันไหม','คิดถึงมากเลย','ไปบ้านเพื่อนกันไหม','ที่บ้านมีงานเทศกาล','พรุ่งนี้เราจะไปสวนสาธารณะกัน','ที่รัก','ตากผ้า','ไปกินข้าวกัน','ไปเที่ยวบ้านเพื่อน']){
 assert.equal(termsIn(t,true).length,0,t);
}
for(const t of phrases.flatMap(p=>p.th))assert.equal(termsIn(t,true).filter(h=>h.item.source).length,0,t);
for(const p of browseNames){
 const r=termsIn(p.th,true);
 assert.equal(r.length,1,p.th);
 assert.equal(r[0].key,p.th);
 assert.ok(!r[0].item.source);
}
assert.equal(previousQuestion('แสงดาว','你想去哪里？'),'地名');
assert.equal(previousQuestion('แสงดาว','这是什么节？'),'节日');
assert.equal(previousQuestion('ไม่รู้','这是什么节？'),null);
assert.equal(previousQuestion('แสงดาว',''),null);
const cloud=cloudNames(novel,[{th:'เมืองแสงดาว',zh:'星辉城',kind:'地名'},{th:'เมืองแสงดาว',zh:'<图>',kind:'节日'},{th:'เมืองแสงดาว',zh:'张三',kind:'人名'},{th:'ดอยสายหมอก',zh:'云雾山',kind:'地名'}]);
assert.equal(cloud.length,1);
const plan=readingPlan(novel,cloud);
assert.equal(wordHint(plan,2).zh,'≈星辉城');
assert.equal(wordHint(plan,2).source,'联网 AI');
console.log('Geography',districtData.length,'districts,',landmarkData.length,'landmarks,',Object.keys(subdistrictData).length,'unique subdistrict forms. Offline and cloud-label tests passed.');
