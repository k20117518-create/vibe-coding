const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {chromium}=require('../.cache/node_modules/playwright');
const code=fs.readFileSync('assets/article.js','utf8');
const {splitArticle,readingOrder,gatherLines}=vm.runInNewContext(code+';({splitArticle,readingOrder,gatherLines})');
const thai='ฉันชอบเดินเล่นในตลาดเช้า วันนี้ฟ้าใสเลยแวะซื้อมะม่วงกับผลไม้กลับไปฝากที่บ้านนะ ';
for(const s of [thai.repeat(70),'เก้า'.repeat(123)+'😊'.repeat(40)+'要不要一起去吃饭？'.repeat(11),'朋友说要等到明天。'.repeat(141),thai+'\n\n  '+thai.repeat(15)+'\nก่อนกลับบ้าน']){
 for(const limit of [105,195,320]){
   const parts=splitArticle(s,limit);
   assert.equal(parts.map(p=>p.before+p.text).join(''),s.trim());
   assert.ok(parts.every(p=>p.text&&p.text.length<=limit&&!/^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\uDC00-\uDFFF]/.test(p.text)));
 }
}
const lines=['เพราะที่นครสวรรค์มีเทศกาล','หุ่นโคมไฟ','ฉันชอบเดินเล่นในตลาดเช้า','วันนี้ฟ้าใส','นี่เป็นอีกข้อความหนึ่ง'].map((text,i)=>({
  text,x:30,y:[40,104,225,289,445][i],h:56,w:i%2?220:660,score:.97
}));
const arranged=readingOrder([...lines].reverse(),760);
assert.equal(gatherLines(arranged,new Set([1,0])),'เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ');
assert.notEqual(arranged[1].group,arranged[2].group);
assert.notEqual(arranged[3].group,arranged[4].group);
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const scan of [true,false]){
   const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
   const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e)});
   p.setDefaultTimeout(4800);
   await p.addInitScript(scan=>{
     localStorage.clear();localStorage.translateEngine='deepseek';
     window.calls=[];window.Native={
       hasLite:()=>true,hasLocal:()=>true,configured:()=>true,scanning:()=>scan,cancel(){},stop(){},
       translate:(id,q,cloud)=>calls.push({id,q:JSON.parse(q),cloud}),copy:t=>window.copied=t
     };
   },scan);
   await p.goto('file://'+process.cwd()+'/assets/index.html');
   const emit=(t,i,x)=>p.evaluate(([t,i,x])=>window.receive(t,i,x),[t,i,x]);
   const click=s=>p.locator(s).click(),txt=s=>p.locator(s).textContent();
   const call=async n=>{await p.waitForFunction(n=>calls.length>=n,n);return p.evaluate(n=>calls[n-1],n)};
   const count=()=>p.evaluate(()=>calls.length);
   if(scan){
     await emit('scan',0,{width:760,height:1430,lines});
     const hit=i=>p.locator('.hotspot').nth(i);
     await hit(1).click();
     assert.match(await txt('#result'),/那空沙旺.*花灯节/);
     assert.equal(await p.locator('.hotspot[aria-pressed=true]').count(),2);
     await click('#scanHide');
     for(const [a,z] of [[0,3],[3,0]]){
       const start=await hit(a).boundingBox(),end=await hit(z).boundingBox();
       await p.mouse.move(start.x+14,start.y+9);await p.mouse.down();
       await p.mouse.move(end.x+14,end.y+9,{steps:8});await p.mouse.up();
       assert.equal(await p.locator('.hotspot[aria-pressed=true]').count(),4);
       assert.match(await txt('#combine'),/翻译 4 行/);
       await hit(2).click();assert.match(await txt('#combine'),/翻译 3 行/);
       await click('#multi');
     }
     await click('#scanMode');await p.getByText('DeepSeek 联网点译').click();await hit(0).click();
     assert.equal(await count(),0);
     await click('#combine');
     assert.equal((await call(1)).q.text,lines[0].text+lines[1].text);
     await click('#scanHide');
     const more=Array.from({length:24},(_,i)=>({...lines[0],y:60+i*66,text:thai.trim()}));
     await emit('scan',0,{width:760,height:1740,lines:more});
     await click('#allLines');assert.equal(await count(),1);
     await click('#combine');
     const c=await call(2);assert.ok(c.cloud&&c.q.text.length<=360);
     await emit('result',c.id,{translation:'开头',online:true});const d=await call(3);
     await click('#scanProgress');await emit('result',d.id,{translation:'过期',online:true});
     assert.equal(await txt('#partial'),'开头');
     await click('#resume');assert.equal((await call(4)).q.text,d.q.text);
     await click('#scanHide');await emit('result',(await call(4)).id,{translation:'过期',online:true});
     assert.equal(await count(),4);assert.ok(!await p.locator('#scanSheet').isVisible());
     assert.ok(!await p.evaluate(()=>localStorage.recent));
   }else{
     const source=thai.repeat(15).trim()+'\n\n'+thai.repeat(3).trim()+' กลับบ้าน';
     await emit('paste',0,source);
     assert.equal(await p.inputValue('#source'),source);assert.equal(await count(),0);
     await click('#translate');
     const a=await call(1);assert.ok(a.cloud);await emit('result',a.id,{translation:'开头。',online:true});
     const d=await call(2);await emit('error',d.id,'网络中断');
     assert.equal(await txt('#partial'),'开头。');
     await click('#copyDone');assert.equal(await p.evaluate(()=>window.copied),'开头。');
     await click('#resume');assert.equal((await call(3)).q.text,d.q.text);
     const n=await p.evaluate(()=>batch.parts.length);
     assert.ok(n>=4);
     for(let i=3;i<=n+1;i++){
       const c=await call(i);assert.ok(c.cloud&&c.q.text.length<=360);
       await emit('result',c.id,{translation:i===n+1?'回家。':'段落'+i+'。',online:true});
     }
     const result=await txt('#result');
     assert.ok(result.startsWith('开头。段落3。')&&result.includes('\n\n')&&result.endsWith('回家。'));
     await click('#copy');assert.equal(await p.evaluate(()=>window.copied),result);
     assert.equal(await p.evaluate(()=>JSON.parse(localStorage.recent).length),1);
     assert.equal(await p.evaluate(()=>JSON.parse(localStorage.recent)[0].text),source);
     const all=await p.evaluate(()=>calls.filter((_,i)=>i!==1).map(c=>c.q.text).join(''));
     assert.equal(all.replace(/\s/g,''),source.replace(/\s/g,''));
     await click('.pairRow:first-child .practice');await click('#nextPart');assert.match(await txt('#readIndex'),/2 \//);
     await emit('input',0,'这是我今天出门时在路边买的水果。'.repeat(32));
     const local=await call(n+2);assert.ok(!local.cloud&&local.q.large&&!local.q.thai);
     await p.fill('#source','你好');
     await emit('result',local.id,{translation:'ข้อความที่มาช้า',large:true});
     assert.equal(await count(),n+2);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('Article, drag in both directions, selection review, cancel, resume, paragraph boundaries, copy and history passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
