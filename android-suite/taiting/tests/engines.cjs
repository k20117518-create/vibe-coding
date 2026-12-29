const {chromium}=require('../.cache/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:320,height:710},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(4000);
  const errors=[];p.on('pageerror',e=>errors.push(e));
  await p.addInitScript(()=>{
    window.calls=[];window.ark=true;
    window.Native={stop(){},cancel(){},configured(){return true},hasLocal(){return true},doubaoConfigured(){return window.ark},
      keySettings(ark,on){window.dialog=[ark,on]},
      translate(id,text,cloud){calls.push({id,q:JSON.parse(text),cloud})}};
  });
  await p.goto('file://'+process.cwd()+'/assets/index.html');
  const click=s=>p.locator(s).click(),txt=s=>p.locator(s).textContent();
  const last=()=>p.evaluate(()=>calls.at(-1));
  const emit=(id,x,type='result')=>p.evaluate(([i,d,t])=>window.receive(t,i,d),[id,x,type]);
  const choose=async s=>{await click('#mode');await p.locator('#options button').filter({hasText:s}).click()};
  const translate=async s=>{await p.fill('#source',s);await click('#translate');return last()};
  const th='ไม่ต้องซื้อกาแฟมาเผื่อนะ วันนี้ไม่เข้าออฟฟิศ';
  assert.match(await txt('#mode'),/混元/);
  await click('#plus');await p.fill('#context','ไปซื้อกาแฟ');
  const local=await translate(th);
  assert.ok(local.q.large&&!local.cloud);assert.equal(local.q.context,'ไปซื้อกาแฟ');
  await emit(local.id,{translation:'别给我带咖啡啦，今天不去办公室。',large:true});
  assert.match(await txt('#engine'),/混元/);assert.match(await txt('#aside'),/混元/);
  await choose('豆包');
  const cloud=await translate('你吃饭了吗');
  assert.ok(cloud.cloud);assert.equal(cloud.q.provider,'doubao');assert.equal(cloud.q.context,'ไปซื้อกาแฟ');
  await emit(cloud.id,{translation:'กินข้าวยัง',online:true});
  assert.match(await txt('#engine'),/豆包/);
  await click('#registerBar button:last-child');
  assert.ok(!(await last()).cloud);
  assert.equal((await last()).q.register,'书面（正式）');
  await click('#translate'); // cancel local revision
  await click('#translate');
  const cancelled=await last();assert.ok(cancelled.cloud);
  await click('#translate');
  await emit(cancelled.id,{online:true,translation:'ไม่ควรแสดง'});
  assert.ok(!(await p.locator('#answer').isVisible()));
  await p.reload();assert.match(await txt('#mode'),/豆包/);
  await emit(0,th,'input');
  const shared=await last();assert.ok(!shared.cloud&&shared.q.large);
  await emit(shared.id,{large:true,translation:'今天不去办公室，不用帮我买咖啡。'});
  await click('#translate');
  const first=await last();assert.equal(first.q.provider,'doubao');
  await emit(first.id,'当前无网络','error');
  const second=await last();assert.ok(!second.cloud&&second.q.large);
  await emit(first.id,{online:true,translation:'延迟回复'});
  await emit(second.id,{large:true,translation:'no target language'});
  const lite=await last();assert.ok(!lite.cloud&&!lite.q.large);
  await emit(lite.id,{translation:'不需要帮我买咖啡，今天不去办公室。'});
  assert.match(await txt('#fallback'),/当前无网络.*混元/);
  assert.match(await txt('#result'),/不需要/);assert.match(await txt('#mode'),/豆包/);
  await choose('DeepSeek');assert.equal((await translate(th)).q.provider,'deepseek');
  await choose('轻量离线');
  assert.ok(!(await translate(th)).q.large);
  await emit((await last()).id,{translation:'不需要帮我买咖啡，今天不去办公室。'});
  await click('#online');assert.equal((await last()).q.provider,'deepseek');
  await emit((await last()).id,{online:true,translation:'帮我省杯咖啡吧，今天不去办公室。'});
  await p.evaluate(()=>window.ark=false);
  await choose('豆包');assert.deepEqual(await p.evaluate(()=>window.dialog),[true,true]);
  await p.evaluate(()=>window.ark=true);await emit(1,'doubao','key');assert.match(await txt('#mode'),/豆包/);
  await p.evaluate(()=>window.ark=false);await emit(-1,'doubao','key');assert.match(await txt('#mode'),/轻量/);
  await choose('混元');await translate('บอกว่าให้ส่งรูปมาไงละ ไหนรูปๆๆๆ');
  assert.match(await txt('#result'),/照片呢/);
  await click('#retryLocal');assert.equal((await last()).q.large,true);
  assert.deepEqual(errors,[]);console.log('Engine routing, key activation, retention, privacy, cancellation and fallback passed.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
