const {chromium}=require('../.cache/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
   const page=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
   page.on('pageerror',e=>{throw e});
   await page.goto('file://'+process.cwd()+'/assets/index.html');
   const click=s=>page.locator(s).click();
   const fill=(s,t)=>page.locator(s).fill(t);
   const txt=s=>page.locator(s).textContent();
   for(const [prev,expect] of [['ขอโทษ','没关系'],['谢谢你','不客气'],['需要帮你吗','不用了，谢谢']]){
      await fill('#source','ไม่เป็นไรค่ะ');
      if(!(await page.locator('#above').isVisible()))await click('#plus');
      await fill('#context',prev);
      await click('#translate');
      assert.equal(await txt('#result'),expect);
   }
   await click('#star');
   await click('nav button:nth-child(3)');await click('#filters button:nth-child(2)');
   assert.ok((await txt('#records')).includes('不用了，谢谢'));
   await click('#records .desc');
   assert.equal(await txt('#result'),'不用了，谢谢');
   await fill('#source','你吃饭了吗？');
   await click('#style');
   await click('#options button:last-child');
   await click('#translate');
   assert.equal(await txt('#result'),'กินข้าวหรือยังคะ');
   await click('#swap');await click('#translate');
   assert.equal(await txt('#result'),'吃饭了吗');
   await click('#erase');
   for(const [i,expect] of ['当然可以呀','也行吧','真的可以吗'].entries()){
     await click('#examples .phrase:nth-child('+(i+1)+') .desc');
     assert.equal(await txt('#result'),expect);
     await click('#erase');
   }
   await click('#all');
   assert.equal(await page.locator('#book').isVisible(),true);
   await click('#gear');assert.match(await txt('#options'),/DeepSeek/);
   await click('#dismiss');
   await fill('#search','泼水节');
   assert.match(await txt('#phraseList'),/สงกรานต์/);
   await click('#phraseList .desc');assert.equal(await txt('#result'),'宋干节');
   await page.addInitScript(()=>{
     localStorage.style=0;window.calls=[];window.lookups=[];
     const text='เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ';
     const old={text,th:text,thai:true,translation:'因为天堂有一个灯塔节。',engine:'离线 AI'};
     localStorage.recent=JSON.stringify([old]);
     localStorage.stars=JSON.stringify([old]);
     window.Native={
        stop(){},cancel(){},gloss(id,word){window.lookups.push({id,word});},cancelGloss(){},speak(id,request,speed){window.calls.push({id,groups:JSON.parse(request),speed});},
        configured(){return false;},
        translate(id,str){window.calls.push({id,query:JSON.parse(str)});}
     };
   });
   await page.reload();
   const festival='เพราะที่นครสวรรค์มีเทศกาลหุ่นโคมไฟ';
   const checkFestival=async()=>{
     assert.equal(await txt('#result'),'因为那空沙旺有花灯节。');
     assert.deepEqual(await page.locator('.tokenThai').allTextContents(),['เพราะ','ที่','นครสวรรค์','มี','เทศกาลหุ่นโคมไฟ']);
     assert.deepEqual(await page.locator('.tokenZh').allTextContents(),['因为','在','那空沙旺','有','花灯节']);
     assert.deepEqual(await page.locator('.tokenKind').allTextContents(),['地名','节日']);
     assert.deepEqual(await page.locator('#names .badge').allTextContents(),['地名','节日']);
     assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('.syllable')).every(b=>
       b.querySelector('.tokenThai').getBoundingClientRect().bottom<=b.querySelector('.tokenZh').getBoundingClientRect().top
       &&b.scrollWidth<=b.clientWidth+1)));
     assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
   };
   await click('nav button:nth-child(3)');
   assert.match(await txt('#records'),/那空沙旺有花灯节/);
   await click('#filters button:nth-child(2)');await click('#records .desc');
   await checkFestival();
   assert.ok(await page.locator('#star.saved').isVisible());
   await fill('#source','我想去清迈过泼水节');await click('#translate');
   assert.equal(await page.locator('.syllable').count(),6);
   assert.match(await txt('#names'),/宋干节/);
   const last=()=>page.evaluate(()=>window.calls[window.calls.length-1]);
   const emit=(type,id,data)=>page.evaluate(a=>window.receive(...a),[type,id,data]);
   await click('#normal');const a=await last();
   assert.equal(a.speed,.75);assert.equal(a.groups.length,1);
   await emit('playing',a.id,true);await emit('word',a.id,3);
   assert.equal(await txt('.now .tokenThai'),'สงกรานต์');assert.match(await txt('#where'),/4 .*宋干节/);
   await click('#slow');const b=await last();
   assert.equal(b.speed,.65);assert.equal(b.groups.length,6);assert.ok(b.groups[0].gap>=400);
   await emit('ended',a.id,false);await emit('word',b.id,1);
   assert.equal(await txt('.now .tokenThai'),'ไป');
   await click('.syllable:last-child');const c=await last();
   assert.equal(c.groups.length,1);assert.equal(c.groups[0].first,5);
   await emit('word',c.id,5);assert.equal(await txt('.now .tokenThai'),'เชียงใหม่');
   await click('#stopAudio');assert.equal(await page.locator('.now').count(),0);
   await click('#rate');await click('#options button:first-of-type');
   await click('#normal');assert.equal((await last()).speed,.6);
   await click('#stopAudio');
   await fill('#source','我跟他在普吉岛见过一次');await click('#translate');
   await emit('result',(await last()).id,{translation:'ฉันเคยเจอเขาที่เกาะ'});
   assert.match((await last()).query.text,/971/);
   await emit('result',(await last()).id,{translation:'ฉันเคยเจอเขาที่ 971 ครั้งหนึ่ง'});
   assert.equal(await txt('#result'),'ฉันเคยเจอเขาที่ภูเก็ตครั้งหนึ่ง');
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
   await fill('#source',festival);await click('#translate');
   await checkFestival();
   await click('#slow');const slow=await last();
   assert.equal(slow.groups.length,5);
   await emit('word',slow.id,2);assert.equal(await txt('.now .tokenZh'),'那空沙旺');
   await emit('word',slow.id,4);assert.equal(await txt('.now .tokenKind'),'节日');
   assert.equal(await txt('.now .tokenZh'),'花灯节');
   await emit('ended',slow.id,false);await checkFestival();
   await click('.syllable:last-child');const one=await last();
   assert.equal(one.groups.length,1);assert.equal(one.groups[0].first,4);
   assert.equal(one.groups[0].units[0][0],'เทศกาลหุ่นโคมไฟ');
   await click('#stopAudio');
   await page.setViewportSize({width:320,height:640});await checkFestival();
   await fill('#source','ฉันชอบช็อกโกแลต');await click('#translate');
   await emit('result',(await last()).id,{translation:'我喜欢巧克力。'});
   await page.waitForFunction(()=>window.lookups.some(x=>x.word==='ช็อกโกแลต'),null,{timeout:3000});
   const lookup=await page.evaluate(()=>window.lookups.at(-1));
   await emit('gloss',lookup.id,'巧克力。');assert.equal(await txt('.syllable:last-child .tokenZh'),'≈巧克力');
   await fill('#source',festival);await click('#read');
   assert.deepEqual(await page.locator('#mini .tokenZh').allTextContents(),['因为','在','那空沙旺','有','花灯节']);
   await emit('gloss',lookup.id,'无效');assert.equal(await txt('#mini .syllable:last-child .tokenZh'),'花灯节');
   await click('#miniClose');await click('#translate');await checkFestival();
   const unseen='ปีนี้ที่เมืองแสงดาวมีเทศกาลว่าวสายรุ้ง';
   const before=await page.evaluate(()=>window.calls.length);
   await fill('#source',unseen);await click('#translate');
   assert.equal(await page.evaluate(()=>window.calls.length),before);
   assert.equal(await txt('#result'),'今年星光城有彩虹风筝节。');
   assert.deepEqual(await page.locator('.tokenKind').allTextContents(),['疑似地名','疑似节日']);
   assert.deepEqual(await page.locator('.tokenZh').allTextContents(),['今年','在','≈星光城','有','≈彩虹风筝节']);
   assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
   await click('#slow');const newPlay=await last();
   assert.equal(newPlay.groups.length,5);assert.equal(newPlay.groups[4].units[0][0],'เทศกาลว่าวสายรุ้ง');
   await click('#stopAudio');
   await fill('#source','แสงดาว');
   if(!(await page.locator('#above').isVisible()))await click('#plus');
   for(const [ctx,kind] of [['你要去哪里？','地名'],['这是什么节？','节日']]){
     await fill('#context',ctx);await click('#translate');
     assert.equal(await txt('#names .badge:first-child'),kind);
     assert.equal(await txt('.tokenKind'),'疑似'+kind);
     assert.match(await txt('#names'),/上文推测/);
   }
   await click('#plus');
   await page.evaluate(()=>{window.Native.configured=()=>true});
   await fill('#source',unseen);await click('#translate');await click('#online');
   const req=await last();
   assert.deepEqual(req.query.glossary,[]);
   await emit('result',req.id,{online:true,translation:'今年星辉城有彩虹风筝节。',entities:[
     {th:'เมืองแสงดาว',zh:'星辉城',kind:'地名'},
     {th:'เชียงใหม่',zh:'清迈',kind:'地名'}]});
   assert.match(await txt('#names'),/联网 AI/);
   assert.doesNotMatch(await txt('#names'),/清迈/);
   assert.equal(await txt('.syllable:nth-child(3) .tokenZh'),'≈星辉城');
   await click('#star');await click('nav button:nth-child(3)');
   await click('#records .desc >> nth=0');
   assert.equal(await txt('.syllable:nth-child(3) .tokenZh'),'≈星辉城');
   console.log('UI assertions passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
