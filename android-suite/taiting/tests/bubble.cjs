const assert=require('node:assert/strict');
const {chromium}=require('../.cache/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  async function open(mode,{saved='deepseek',key=true,full=false}={}){
   const p=await browser.newPage({viewport:{width:336,height:728},isMobile:true,hasTouch:true});
   p.setDefaultTimeout(4000);
   p.on('pageerror',e=>{errors.push(e);console.error(e)});
   await p.addInitScript(({mode,saved,key,full})=>{
     localStorage.clear();localStorage.recent='[]';localStorage.scanEngine=saved;
     window.calls=[];window.nextMode='';window.ended=false;
     window.Native={scanning:()=>mode!=='home',instant:()=>mode!=='home',tapMode:()=>mode,
       hasLocal:()=>full,hasLite:()=>full,configured:()=>key,doubaoConfigured:()=>key,
       canOverlay:()=>false,bubbleMode:()=>nextMode,startBubble:k=>window.nextMode=k,stopBubble:()=>{window.nextMode='';window.stopped=true;},
       manualNext:()=>window.nextMode='pick',
       stop(){},cancel(){},exitScan:()=>window.ended=true,
       translate:(id,body,cloud)=>calls.push({id,q:JSON.parse(body),cloud})};
   },{mode,saved,key,full});
   await p.goto('file://'+process.cwd()+'/assets/index.html');
   return p;
  }
  const send=(p,t,id,v)=>p.evaluate(([t,id,v])=>receive(t,id,v),[t,id,v]);
  const scan=(p,messages)=>send(p,'scan',0,{width:800,height:1700,
    lines:messages.map((text,i)=>({x:i%2?420:40,y:180+i*110,w:290,h:48,text,score:.96}))});
  const calls=p=>p.evaluate(()=>calls);
  const mode=p=>p.evaluate(()=>nextMode);
  const lines=['สวัสดี','กินข้าวหรือยัง','กินข้าวแล้ว'];
  const zh=['你好','吃饭了吗','吃过了'];
  {
    const p=await open('home');
    await p.click('#ballToggle');
    assert.equal(await mode(p),'');
    assert.ok(await p.locator('#ballConfirm').isVisible());
    assert.match(await p.locator('#ballConfirm').textContent(),/开启悬浮球/);
    assert.equal(await p.locator('.ballChoice[aria-pressed=true]').getAttribute('data-mode'),'lite');
    await p.locator('.ballChoice[data-mode=deepseek]').click();
    assert.equal(await mode(p),'');
    assert.match(await p.locator('#ballSummary').textContent(),/全部泰文.*DeepSeek/);
    await p.click('#ballConfirm');
    assert.equal(await p.evaluate(()=>localStorage.ballPreset),undefined);
    await send(p,'bubble',0,true);
    assert.equal(await p.evaluate(()=>localStorage.ballPreset),'deepseek');
    assert.equal(await p.locator('#ballLabel').textContent(),'悬浮球已开');
    await p.click('#ballToggle');assert.equal(await mode(p),'deepseek');
    await p.locator('#options .danger').click();await send(p,'bubble',0,false);
    assert.equal(await mode(p),'');
    assert.equal(await p.locator('#ballLabel').textContent(),'开启悬浮球');
    await p.click('#ballToggle');
    assert.equal(await mode(p),'deepseek');
    await p.click('#ballOptions');
    await p.locator('#options button').filter({hasText:'先高亮再手选'}).click();
    assert.equal(await mode(p),'deepseek');
    await p.click('#ballConfirm');
    await send(p,'bubble',0,true);
    assert.equal(await p.evaluate(()=>localStorage.ballPreset),'pick');
    assert.equal((await calls(p)).length,0);await p.close();
  }
  {
    const p=await open('home',{key:false});
    await p.evaluate(()=>localStorage.ballPreset='deepseek');
    await p.click('#ballToggle');
    assert.equal(await mode(p),'');
    assert.ok(await p.locator('#options').isVisible());
    assert.equal((await calls(p)).length,0);await p.close();
  }
  {
    const p=await open('home');
    await p.click('#scanEntry');await p.click('.bubbleEntry');
    assert.match(await p.locator('#options').textContent(),/全部泰文/);
    assert.equal(await mode(p),'');
    await p.locator('#options button').filter({hasText:'DeepSeek'}).click();
    assert.equal(await mode(p),'');
    await p.click('#ballConfirm');
    assert.equal(await mode(p),'deepseek');
    await p.click('#scanEntry');await p.locator('#options .danger').click();
    assert.equal(await mode(p),'');
    assert.equal((await calls(p)).length,0);await p.close();
  }
  {
    const p=await open('home',{full:true});
    await p.click('#ballOptions');
    for(const [width,height] of [[320,568],[640,320],[382,806]]) {
      await p.setViewportSize({width,height});
      assert.ok(await p.evaluate(()=>{
        const c=document.querySelector('#ballConfirm'),b=c.getBoundingClientRect();
        return b.bottom<innerHeight&&b.left>=0&&b.width<=innerWidth&&
          c.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      }));
    }
    assert.equal(await mode(p),'');
    await p.click('#ballConfirm');assert.equal(await mode(p),'local');
    await p.close();
  }
  for(const provider of ['deepseek','doubao']){
    const p=await open(provider,{saved:'lite'});
    await scan(p,lines);
    const dispatched=await calls(p);
    assert.equal(dispatched.length,1);
    const [{id,q,cloud}]=dispatched;
    assert.ok(cloud&&q.screenMessages);assert.equal(q.provider,provider);
    assert.deepEqual(q.sentences,lines);
    assert.equal(q.context,'');
    await send(p,'result',id,{translation:zh.join(''),translations:zh,online:true});
    assert.deepEqual(await p.locator('.pairCopy .chinese').allTextContents(),zh);
    assert.deepEqual(await p.locator('.pairCopy .original').allTextContents(),lines);
    assert.equal(await p.locator('#result').textContent(),zh.join('\n\n'));
    assert.equal(await p.evaluate(()=>localStorage.recent),'[]');
    assert.equal(await p.evaluate(()=>window.goBack()),false);
    assert.ok(await p.locator('#stopBall').isVisible());
    assert.equal(await p.locator('#scanExit').textContent(),'返回');
    await p.click('#scanHide');assert.ok(await p.locator('#scanSheet').isHidden());
    await p.click('#scanMode');await p.locator('#options button').filter({hasText:'本机词库'}).click();
    assert.equal(await mode(p),'pick');
    await p.click('#scanExit');assert.equal(await p.evaluate(()=>ended),true);
    assert.ok(!await p.evaluate(()=>window.stopped));
    assert.equal((await calls(p)).length,1);await p.close();
  }
  for(const mode of ['','pick','deepseek']){
    const p=await open(mode,{key:mode!=='deepseek'});
    await scan(p,lines);
    assert.equal((await calls(p)).length,0);
    assert.ok(await p.locator('#scanSheet').isHidden());
    assert.equal(await p.locator('#stopBall').isVisible(),!!mode);
    if(mode){
      await p.setViewportSize({width:320,height:640});
      assert.ok(await p.evaluate(()=>document.querySelector('#scanDock').scrollWidth<=innerWidth-12));
      await p.click('#stopBall');assert.ok(await p.evaluate(()=>window.stopped));
      assert.ok(!await p.evaluate(()=>window.ended));
    }
    await p.close();
  }
  {
    const p=await open('lite');
    await scan(p,['ขอบคุณมาก','ไม่เป็นไร','สถาบันนอกคำศัพท์','กินข้าวแล้ว']);
    await p.locator('.pairCopy').first().waitFor();
    const chinese=await p.locator('.pairCopy .chinese').allTextContents();
    assert.deepEqual(chinese,['非常感谢','不客气','本机词库未收录','吃过了']);
    assert.equal((await calls(p)).length,0);
    assert.match(await p.locator('#result').textContent(),/〔未译〕สถาบันนอกคำศัพท์/);
    await p.close();
  }
  for(const empty of [true,false]){
    const p=await open('deepseek');
    if(!empty)await p.click('#scanMode');
    await scan(p,empty?[]:lines);
    assert.equal((await calls(p)).length,0);await p.close();
  }
  {
    const p=await open('deepseek');
    await scan(p,Array(12).fill(lines[0]));
    const [{id,q}]=await calls(p);assert.equal(q.sentences.length,10);
    await send(p,'result',id,{translation:'你好'.repeat(10),translations:Array(10).fill('你好'),online:true});
    await p.waitForFunction(()=>calls.length===2);
    assert.equal((await calls(p))[1].q.sentences.length,2);
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Bubble tests passed: explicit cloud choice, grouped screen, order, manual and offline modes, missing key, clipped text, no history or implicit upload.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
