const assert=require('node:assert/strict');
const {chromium}=require('../.cache/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const full of [false,true]){
   const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
   const errors=[];p.on('pageerror',e=>errors.push(e));
   p.setDefaultTimeout(3800);
   await p.addInitScript(full=>{
    localStorage.translateEngine='deepseek';localStorage.recent='[]';localStorage.thaiVoice='th_m_1';
    window.sent=[];window.cancelled=0;window.Native={
      hasLite:()=>full,hasLocal:()=>full,scanning:()=>true,configured:()=>true,doubaoConfigured:()=>false,
      translate(id,body,cloud){sent.push({id,payload:JSON.parse(body),cloud});},
      speakVoice(id,plan,speed,profile,practice){window.audioPlan={id,plan,speed,profile,practice};},
      stop(){},cancel(){window.cancelled++},exitScan(){window.exited=true}
    };
   },full);
   await p.goto('file://'+process.cwd()+'/assets/index.html');
   const click=s=>p.locator(s).click(),txt=s=>p.locator(s).textContent();
   const emit=(t,i,v)=>p.evaluate(([t,i,v])=>window.receive(t,i,v),[t,i,v]);
   const messages=()=>p.evaluate(()=>window.sent);
   const lines=['บอกว่าให้ส่งรูปมาไงละ ไหน','รูปๆๆๆๆ','แวะซื้อดอกไม้ให้ด้วยนะ','ข้อมูลส่วนตัว'];
   await emit('scan',0,{width:800,height:1620,lines:lines.map((text,i)=>({x:75,y:130+i*99,w:650,h:76,text,score:.96}))});
   const hit=i=>click('#boxes button:nth-child('+i+')');
   assert.equal((await messages()).length,0);
   await click('#multi');await hit(2);await hit(1);await click('#combine');
   assert.match(await txt('#result'),/把照片发过来.*照片呢/);assert.equal((await messages()).length,0);
   await click('#normal');
   const selected=await p.evaluate(()=>window.audioPlan);
   assert.equal(selected.profile,'th_m_1');assert.ok(!selected.practice);
   assert.ok(!selected.plan.includes(lines[2])&&!selected.plan.includes(lines[3]));
   await emit('ended',selected.id,false);
   await click('#speakerMenu');
   await p.locator('.voiceRow').filter({hasText:'泰语女声 2'}).locator('.pickVoice').click();
   await click('#slow');
   const practice=await p.evaluate(()=>window.audioPlan);
   assert.ok(practice.practice&&practice.profile==='th_f_2');
   assert.ok(JSON.parse(practice.plan).every(g=>g.units.length===1&&g.units[0][1]));
   await emit('ended',practice.id,false);assert.equal((await messages()).length,0);
   await click('#scanHide');await click('#unitMode');await hit(3);
   if(full){
      const {payload,cloud}= (await messages())[0];assert.ok(payload.large&&!cloud);
   }else assert.match(await txt('#warning'),/切换到联网/);
   await click('#scanHide');await click('#scanMode');await p.getByText('DeepSeek 联网点译').click();
   await hit(3);
   const call=(await messages()).at(-1);
   assert.ok(call.cloud);assert.equal(call.payload.text,lines[2]);assert.equal(call.payload.context,'');
   assert.equal(call.payload.provider,'deepseek');assert.ok(!JSON.stringify(call.payload).includes(lines[3]));
   await click('#scanEdit');await p.fill('#scanInput','แวะซื้อชาให้หน่อย');await click('#scanConfirm');
   const corrected=(await messages()).at(-1);
   assert.equal(corrected.payload.text,'แวะซื้อชาให้หน่อย');
   await emit('result',call.id,{translation:'迟到的数据',online:true});
   await emit('result',corrected.id,{translation:'顺便买点茶吧',online:true});
   assert.equal(await txt('#result'),'顺便买点茶吧');
   assert.equal(await p.evaluate(()=>localStorage.recent),'[]');
   await click('#scanHide');await click('#magnify');
   assert.ok(await p.locator('#picture').evaluate(x=>x.clientWidth>innerWidth));
   await click('#scanExit');assert.ok(await p.evaluate(()=>window.exited));
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('Scan tests passed: local first, compact/full, multi-line, opt-in cloud, correction, stale replies, no history.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
