const {chromium}=require('../.cache/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:320,height:680},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(4500);
  const errors=[];p.on('pageerror',e=>errors.push(e));
  await p.addInitScript(()=>{
    window.calls=[];window.copied=[];
    window.Native={stop(){},cancel(){},configured(){return true},copy(x){copied.push(x)},
     speak(id,plan,speed){calls.push({id,plan:JSON.parse(plan),speed})},
     translate(id,q,cloud){calls.push({id,q:JSON.parse(q),cloud})}};
  });
  await p.goto('file://'+process.cwd()+'/assets/index.html');
  const click=s=>p.locator(s).click(),txt=s=>p.locator(s).textContent();
  const last=()=>p.evaluate(()=>calls.at(-1));
  const emit=(id,x)=>p.evaluate(([i,d])=>window.receive('result',i,d),[id,x]);
  const translate=async t=>{await p.fill('#source',t);await click('#translate');};
  const layout=async()=>assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('body,.leaders div,.freq,.freq td,.quote,#registerBar,.output')).filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.tagName+': '+x.textContent.slice(0,32))),[]);
  const reg=i=>click('#registerBar button:nth-child('+(i+1)+')');
  await translate('บอกว่าให้ส่งรูปมาไงละ ไหนรูป'+'ๆ'.repeat(8));
  assert.match(await txt('#result'),/发过来.*照片呢/);assert.match(await txt('#tone'),/催促/);
  assert.equal(await p.locator('.syllable').count(),7);
  assert.equal(await p.locator('#usage').isVisible(),false);
  assert.equal(await p.locator('#registerBar').isVisible(),false);
  await click('#slow');assert.equal((await last()).plan.length,7);await click('#stopAudio');
  await translate('你吃饭了吗');
  for(const [r,target] of ['กินข้าวหรือยัง','กินข้าวยัง','รับประทานอาหารแล้วหรือยัง'].entries()){
   await reg(r);
   assert.equal(await txt('#result'),target);
   assert.equal(await txt('.leaders .preferred strong'),r===2?'รับประทานอาหาร':'กินข้าว');
   assert.equal(await p.locator('.freq tr').count(),4);
   assert.match(await txt('.useBody'),/74\.4/);
   await layout();
  }
  await click('#jumpUsage');
  assert.ok(await p.locator('#usage').evaluate(x=>x.getBoundingClientRect().top<150));
  await click('#star');await click('#copy');
  assert.equal(await p.evaluate(()=>copied.at(-1)),'รับประทานอาหารแล้วหรือยัง');
  await click('.quoteTitle button');assert.ok(await p.locator('.quote:visible').count()>2);
  await click('.quote:first-of-type .credit, .quote:visible .credit >> nth=0');
  assert.match(await p.evaluate(()=>copied.at(-1)),/^https:\/\/www.thaipbs.or.th\/news\/content\//);
  await p.locator('.quote .hear').first().click();
  assert.ok(await p.locator('#mini').isVisible());assert.ok((await last()).plan.length);
  await click('#miniClose');assert.equal(await p.locator('#mini').isVisible(),false);
  await click('.wordTabs button:nth-child(2)');assert.match(await txt('.useBody'),/รึยัง/);
  await click('#online');const online=await last();
  assert.equal(online.q.register,'书面（正式）');assert.ok(online.cloud);
  await reg(1);await emit(online.id,{translation:'ข้อมูลเก่า',online:true});
  assert.equal(await txt('#result'),'กินข้าวยัง');
  assert.equal((await last()).id,online.id);
  await click('nav button:nth-child(3)');await click('#filters button:nth-child(2)');await click('#records .desc');
  assert.equal(await txt('#registerBar [aria-pressed=true]'),'书面（正式）');
  assert.equal(await txt('#result'),'รับประทานอาหารแล้วหรือยัง');
  for(const s of ['你在干嘛','我想你','你明天有空吗','我今天没空，明天再聊吧','谢谢你','请把钱转过来','你什么时候有空','怎么转账','请稍等','能把文件发给我吗','明天几点见']){
    await translate(s);await layout();
    assert.ok(await p.locator('#usage').isVisible(),s);
    await reg(1);await layout();await reg(2);
  }
  await translate('ไหนบอกว่าวันนี้มีประชุม');
  const query=await last();assert.equal(query.q.text,'วันนี้มีประชุม');
  await emit(query.id,{translation:'今天有会议。'});assert.equal(await txt('#result'),'不是说「今天有会议」吗？');
  await translate('我计划明天九点见供应商可以吗');
  const neural=await last();assert.ok(!neural.cloud);
  await emit(neural.id,{translation:'พรุ่งนี้ไปพบผู้ขายเวลา 9 โมงได้ไหม'});
  assert.match(await txt('#result'),/9 โมงได้หรือไม่/);await layout();
  await reg(1);const next=await last();
  await emit(next.id,{translation:'พรุ่งนี้ไปพบผู้ขายเวลา 9 โมงได้ไหม'});
  assert.match(await txt('#result'),/9 โมงได้มั้ย/);
  await p.reload();await translate('明天有空吗');
  assert.equal(await txt('#registerBar [aria-pressed=true]'),'社交软件');
  assert.deepEqual(errors,[]);
  console.log('Usage, register, history, simulated native bridge, late cloud reply, 320px layout tests passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
