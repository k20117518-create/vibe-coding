const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {chromium}=require('../.cache/node_modules/playwright');
const lib=['chat','lexicon','terms','reader','meanings','gloss','geo','name-model','names','article'].map(k=>fs.readFileSync('assets/'+k+'.js','utf8')).join('\n');
const {sentenceUnits,articleRequests,selectionRects,readingOrder,readingPlan,wordHint,checkedGlosses}=vm.runInNewContext(lib+';({sentenceUnits,articleRequests,selectionRects,readingOrder,readingPlan,wordHint,checkedGlosses})');
const source='ฉันอยากให้เธอลองฟังฉันสักครั้งนะ วันนี้ฉันทั้งกังวลและสับสนมากเลย! พรุ่งนี้ฉันจะกลับไปหาครอบครัวที่เชียงใหม่';
const translated=['我希望你能听我说一次。','我今天既焦虑又困惑！','明天我要回清迈看家人。'];
for(const [s,thai] of [[source,true],['วันที่ 12.5.2026 เวลา 14.30 น. เจอกันที่ร้านนะ พรุ่งนี้ว่างหรือเปล่า?',true],['这本书只要 22.50 元。好不好？\n\n明天再去！',false],['เช้านี้อากาศดีมากค่ะเดี๋ยวเราไปเดินเล่นด้วยกันนะ'.repeat(20),true]]){
 for(const online of [true,false]){
   const parts=articleRequests(s,thai,online?320:125,online);
   assert.equal(parts.map(p=>p.before+p.text).join(''),s);
   assert.ok(parts.every(p=>p.units.length<=10&&p.text.length<=(online?320:125)));
   for(const p of parts)assert.equal(p.units.map((u,i)=>(i?u.before:'')+u.text).join(''),p.text);
 }
}
assert.equal(sentenceUnits(source,true,144).length,3);
const parts=readingPlan('กู มึง ความเสียใจ ความโกรธ ต่อให้เวลาผ่านไป ไม่เคยหาย');
assert.ok(parts.every((w,i)=>wordHint(parts,i).zh));
assert.match(wordHint(parts,0).zh,/我/);assert.match(wordHint(parts,1).zh,/你/);
const past=readingPlan('เพื่อนเก่าที่ไม่ได้พบกันมานาน');
assert.equal(wordHint(past,past.findIndex(w=>w.text==='ไม่ได้')).zh,'没有');
const hints=checkedGlosses(source,{'กังวล':'担心','ไม่มีคำนี้':'多余','ฉัน':'<tag>','เธอ':'未知'});
assert.equal(Object.keys(hints).join(','),'กังวล');
const lineData=Array.from({length:16},(_,i)=>({x:204+(i%3)*4,y:600+i*80,w:i===15?399:774,h:76,text:'ส่วนหนึ่งของข้อความ',score:.95}));
lineData.push({x:202,y:1990,h:80,w:230,text:'ข้อความใหม่',score:.96});
const lines=readingOrder(lineData,1280);
assert.equal(selectionRects(lines,new Set(),false).length,2);
assert.equal(selectionRects(lines,new Set([2,3]),false).filter(r=>r.active).length,1);
assert.equal(selectionRects(lines,new Set(),true).length,17);
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const instant of [false,true]){
    const p=await b.newPage({viewport:{width:320,height:705},isMobile:true,hasTouch:true});
    const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e)});p.setDefaultTimeout(5000);
    await p.addInitScript(instant=>{
      localStorage.clear();localStorage.translateEngine=localStorage.scanEngine='deepseek';
      window.calls=[];window.audio=[];
      window.Native={configured:()=>true,scanning:()=>instant,instant:()=>instant,hasLocal:()=>false,hasLite:()=>false,
         translate:(id,body,cloud)=>calls.push({id,q:JSON.parse(body),cloud}),
         speak:(id,payload)=>audio.push(JSON.parse(payload)),stop(){},cancel(){},copy:t=>window.copyText=t};
    },instant);
    await p.goto('file://'+process.cwd()+'/assets/index.html');
    const send=(t,id,v)=>p.evaluate(([t,id,v])=>receive(t,id,v),[t,id,v]);
    const click=s=>p.locator(s).first().click(),last=()=>p.evaluate(()=>calls.at(-1));
    if(instant){
      const texts=source.split(' ');
      await send('scanPreview',0,{width:760,height:1620,viewport:{x:0,y:60,w:760,h:1500,displayW:760,displayH:1620}});
      await send('scan',0,{width:760,height:1620,lines:texts.map((t,i)=>({x:60,y:450+i*65,h:55,w:590,text:t,score:.95}))});
      assert.ok(await p.locator('.scanBar').isHidden());assert.ok(await p.locator('#scanDock').isVisible());
      assert.equal(await p.locator('#outlines .outline').count(),1);
      await click('#moveDock');await click('#unitMode');assert.equal(await p.locator('#outlines .outline').count(),3);
      await click('#unitMode');await click('.hotspot');
      assert.equal(await p.evaluate(()=>calls.length),0);
      await click('#combine');await click('#scanEdit');await p.fill('#scanInput',source);await click('#scanConfirm');
      await click('#expandScan');
    }else{
      await p.fill('#source',source);await click('#translate');
    }
    let c=await last();assert.ok(c.cloud&&c.q.wordHelp.includes('กังวล'));
    assert.equal(c.q.sentences.length,3);
    await send('result',c.id,{translation:translated.join(''),translations:translated,online:true,words:{'กังวล':'焦虑','สับสน':'困惑'}});
    assert.deepEqual(await p.locator('.pairCopy .chinese').allTextContents(),translated);
    assert.deepEqual(await p.locator('.pairCopy .original').allTextContents(),c.q.sentences);
    const translationsBefore=await p.evaluate(()=>calls.length);
    await click('.pairRow:nth-child(2) .playLine');
    assert.match(await p.evaluate(()=>JSON.stringify(audio.at(-1))),/สับสน/);
    assert.ok(!/เชียงใหม่/.test(await p.evaluate(()=>JSON.stringify(audio.at(-1)))));
    await click('.pairRow:nth-child(2) .chinese');
    assert.equal(await p.locator('.unfolded .practice').getAttribute('aria-expanded'),'true');
    assert.equal(await p.locator('.unfolded #readerTitle').textContent(),'分词解析');
    assert.equal(await p.evaluate(()=>calls.length),translationsBefore);
    await click('#parts button');
    assert.equal(await p.evaluate(()=>audio.at(-1)[0].units.length),1);
    await click('#normal');
    assert.equal(await p.evaluate(()=>audio.at(-1).flatMap(g=>g.units).map(u=>u[0]).join('')),c.q.sentences[1].replace(/[! ]/g,''));
    await click('#slow');
    assert.ok(await p.evaluate(()=>audio.at(-1).every(g=>g.units.length===1)));
    await click('.pairRow:nth-child(2) .original');
    assert.equal(await p.locator('.unfolded').count(),0);
    assert.ok(await p.locator('#study').isHidden());
    await click('.pairRow:nth-child(2) .practice');
    await click('#lineCopy');assert.equal(await p.evaluate(()=>copyText),translated[1]);
    await click('#lineTranslate');assert.equal(await p.evaluate(()=>calls.length),translationsBefore);
    await click('#options button');
    let one=await last();
    assert.ok(one.cloud&&one.q.text===c.q.sentences[1]&&one.q.context==='');
    assert.ok(!JSON.stringify(one.q).includes('เชียงใหม่'));
    await send('result',one.id,{translation:'今天我既担心又困惑！',online:true,words:{'สับสน':'困惑'}});
    assert.match(await p.locator('#lineResult').textContent(),/今天我既担心/);
    assert.deepEqual(await p.locator('.pairCopy .chinese').allTextContents(),translated);
    await click('#lineTranslate');await click('#options button');
    const other=await last();
    await click('.pairRow:nth-child(1) .original');
    await send('result',other.id,{translation:'已过期',online:true});
    assert.ok(await p.locator('#lineResult').isHidden());
    assert.equal(await p.locator('.unfolded').count(),1);
    assert.equal(await p.evaluate(()=>window.goBack()),true);
    assert.equal(await p.locator('.unfolded').count(),0);
    await click('.pairRow:nth-child(2) .original');
    assert.match(await p.locator('#parts').textContent(),/กังวล焦虑/);
    await click('#nextPart');assert.match(await p.locator('#parts').textContent(),/เชียงใหม่/);
    await click('#plain');assert.equal(await p.locator('#result').innerText(),translated.join(''));
    await click('#copy');assert.equal(await p.evaluate(()=>copyText),translated.join(''));
    await click('#compare');
    assert.ok(await p.locator('#comparison').isVisible());
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(instant){
      assert.equal(await p.evaluate(()=>localStorage.recent),undefined);
    }else{
      await click('nav button:last-child');await click('#records .desc');
      assert.equal(await p.locator('.pairRow').count(),3);
      const zh='今天早上我去市场买了水果。你要吃吗？明天我们一起去河边散步吧！';
      await p.fill('#source',zh);await click('#translate');c=await last();
      const th=['เมื่อเช้าฉันไปซื้อผลไม้ที่ตลาด','อยากกินไหม','พรุ่งนี้ไปเดินเล่นริมแม่น้ำกันเถอะ'];
      await send('result',c.id,{translation:th.join(' '),translations:th.slice(1),online:true});
      assert.ok(await p.locator('#warning').isVisible());assert.ok(await p.locator('#answer').isHidden());
      await click('#resume');c=await last();
      await send('result',c.id,{translation:th.join(' '),translations:th,online:true});
      assert.deepEqual(await p.locator('.pairCopy .chinese').allTextContents(),c.q.sentences);
      assert.deepEqual(await p.locator('.pairCopy .original').allTextContents(),th);
      await click('.pairRow:nth-child(2) .chinese');
      assert.match(await p.locator('#lineTranslate').textContent(),/回译核对/);
      await click('#normal');
      assert.equal(await p.evaluate(()=>audio.at(-1).flatMap(g=>g.units).map(u=>u[0]).join('')),th[1]);
    }
    assert.deepEqual(errors,[]);await p.close();
  }
  console.log('Bilingual reading, exact matching, word help, single-sentence audio, instant controls and paragraph outlines passed.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
