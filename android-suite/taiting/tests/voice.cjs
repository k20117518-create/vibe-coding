const {chromium}=require('../.cache/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:320,height:680},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(4500);
  const errors=[];
  p.on('pageerror',e=>errors.push(e));
  await p.addInitScript(()=>{
   window.sim={google:false,key:false,stops:0,plays:[]};
   window.Native={configured:()=>false,hasLite:()=>false,hasLocal:()=>false,
    hasMiniVoice:()=>sim.key,hasGoogleVoice:()=>sim.google,stop:()=>sim.stops++,
    speak:(id,plan,speed)=>sim.plays.push({id,plan,speed,profile:'legacy'}),
    speakVoice:(id,plan,speed,profile,practice,preview)=>sim.plays.push({id,plan,speed,profile,practice,preview})};
  });
  const clicked=s=>p.click(s),text=s=>p.locator(s).textContent();
  const row=t=>p.locator('.voiceRow').filter({hasText:t});
  const play=()=>p.evaluate(()=>sim.plays.at(-1));
  const finish=()=>p.evaluate(()=>receive('ended',sim.plays.at(-1).id,false));
  await p.goto('file://'+process.cwd()+'/assets/index.html');
  await p.evaluate(()=>{localStorage.thaiVoice='built';refreshVoice();});
  assert.equal(await text('#voiceLabel'),'泰语女声 2');
  for(const width of [320,360,390,412]){
   await p.setViewportSize({width,height:720});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      [...document.querySelectorAll('#quickTools b')].every(el=>el.scrollWidth<=el.clientWidth)));
  }
  await p.setViewportSize({width:320,height:680});
  await p.fill('#source','อยากไปฉลองสงกรานต์ที่เชียงใหม่');
  await clicked('#plus');await p.fill('#context','不要发送这段 สงกรานต์');
  await clicked('#voiceEntry');
  assert.equal(await p.locator('.voiceRow').count(),4);
  assert.equal(await row('内置女声').count(),0);
  assert.ok(await row('Google').locator('.tryVoice').isDisabled());
  await row('泰语女声 2').locator('.tryVoice').click();
  assert.equal((await play()).profile,'th_f_2');assert.ok(!(await play()).plan.includes('สงกรานต์'));
  await p.evaluate(()=>window.goBack());
  assert.equal(await p.evaluate(()=>sim.stops),1);
  await p.evaluate(()=>{sim.key=true;sim.google=true;receive('voiceKey',1,true);});
  assert.equal(await p.locator('.voiceRow').count(),6);
  assert.ok(await p.evaluate(()=>document.querySelector('#sheet').scrollWidth<=innerWidth));
  assert.equal(await p.evaluate(()=>sim.plays.length),1);
  for(const [label,code] of [['泰语男声 1','th_m_1'],['Google','google'],['系统泰语','system'],['MiniMax 男声','mmMale'],['MiniMax 女声','mmFemale']]){
    await row(label).locator('.tryVoice').click();
    const a=await play();
    assert.ok(a.preview&&!a.practice&&a.speed===.75&&a.profile===code);
    assert.ok(!a.plan.includes('สงกรานต์')&&!a.plan.includes('不要'));
    assert.equal(JSON.parse(a.plan).flatMap(o=>o.units.map(x=>x[0])).join(''),'สวัสดีค่ะวันนี้ทำอะไรอยู่คะ');
    await finish();assert.equal(await text('#voiceLabel'),'泰语女声 2');
  }
  await row('MiniMax 女声').locator('.pickVoice').click();
  assert.equal(await text('#voiceLabel'),'MiniMax 女声');
  assert.equal(await p.evaluate(()=>sim.plays.length),6);
  await clicked('#translate');await clicked('#slow');
  const a=await play();
  assert.ok(!a.preview&&a.practice&&a.speed===.65&&a.profile==='mmFemale');
  assert.ok(!a.plan.includes('不要')&&!a.plan.includes('清迈'));
  assert.equal(JSON.parse(a.plan).length,6);
  await finish();
  await p.locator('#parts button').nth(3).click();
  const single=await play();
  assert.equal(JSON.parse(single.plan)[0].first,3);
  assert.equal(JSON.parse(single.plan)[0].units.length,1);
  await finish();
  await p.evaluate(()=>{sim.key=false;receive('voiceKey',0,false)});
  assert.equal(await text('#voiceLabel'),'泰语女声 2');
  assert.equal(await p.evaluate(()=>localStorage.thaiVoice),'th_f_2');
  await row('Google').locator('.pickVoice').click();await clicked('#normal');
  assert.equal((await play()).profile,'google');await finish();
  await p.evaluate(()=>{sim.google=false;refreshVoice();});
  assert.equal(await text('#voiceLabel'),'泰语女声 2');
  for(const [label,code] of [['泰语男声 1','th_m_1'],['泰语女声 2','th_f_2']]){
    await clicked('#speakerMenu');await row(label).locator('.pickVoice').click();
    assert.equal(await p.evaluate(()=>localStorage.thaiVoice),code);
    assert.equal(await text('#voiceLabel'),label);
    for(const button of ['#normal','#slow','#parts button:nth-child(2)']){
      await clicked(button);
      const r=await play(),g=JSON.parse(r.plan);
      assert.equal(r.profile,code);
      assert.equal(r.practice,button==='#slow');
      assert.ok(!r.preview&&!r.plan.includes('不要'));
      assert.equal(g.length,button==='#slow'?6:1);
      if(button.startsWith('#parts'))assert.equal(g[0].first,1);
      await finish();
    }
  }
  await p.reload();assert.equal(await text('#voiceLabel'),'泰语女声 2');
  assert.deepEqual(errors,[]);
  console.log('Voice UI passed: phone widths, preview, cancel, explicit selection, key changes, context exclusion, practice and single replay.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
