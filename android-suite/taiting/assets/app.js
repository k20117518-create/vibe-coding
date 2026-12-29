'use strict';
const $=id=>document.getElementById(id), $$=q=>Array.from(document.querySelectorAll(q));
const icons={
 scan:'M3 8V5q0-2 2-2h3M16 3h3q2 0 2 2v3M21 16v3q0 2-2 2h-3M8 21H5q-2 0-2-2v-3M4 12h16',
 zoom:'M17 17l5 5 M18 10A8 8 0 1 1 2 10a8 8 0 1 1 16 0 M6 10h8M10 6v8', shrink:'M17 17l5 5 M18 10A8 8 0 1 1 2 10a8 8 0 1 1 16 0M6 10h8',
 chip:'M4 4h16v16H4z M9 9h6v6H9z M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3',
 gear:'M9 4l1-2h4l1 2 2 1 3 .2 2 3.6-1.8 2.1v2.3l1.8 2-2 3.7-3 .1-2 1-1 2h-4l-1-2-2-1-3-.1-2-3.7 1.8-2v-2.3L2 8.8l2-3.6L7 5z M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
 back:'M15 5l-7 7 7 7',
 swap:'M3 8h17l-4-4M21 16H4l4 4',close:'M6 6l12 12M18 6L6 18',
 paste:'M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 2h6v5H9zM8 12h8m-8 4h5',
 chat:'M19 3H5a3 3 0 0 0-3 3v10q0 3 3 3h2v3l5-3h7q3 0 3-3V6q0-3-3-3zM8 11h8m-4-4v8',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',stop:'M6 6h12v12H6z',
 arrow:'M4 12h16m-6-6 6 6-6 6',next:'m9 6 6 6-6 6',
 star:'m12 2 3 6.6 7 .9-5.2 5 .9 7L12 18l-6.2 3.5 1-7-5-5 7-.9z',
 copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2zM16 4V2H4Q2 2 2 4v12h2',
 slow:'M2 16a10 10 0 1 1 20 0M12 14l-5-5m5 4a2 2 0 1 0 .01 0M5 19h14',
 light:'M9 18c0-4-5-4-5-9a8 8 0 0 1 16 0c0 5-5 5-5 9zM10 22h4M12 18v-6m-3-3 3 3 3-3',
 magic:'M10 3q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10zM19 1v7m-3.5-3.5h7',
 translate:'M3 5h12M9 2v3m3 0Q10 15 3 18m2-9q3 5 7 6m0 6 5-13 5 13m-8-4h6',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 history:'M3 12a9 9 0 1 0 2-6L3 9m0-5v5h5m4-2v6l4 2'
};
function icon(name){
 const el=document.createElementNS('http://www.w3.org/2000/svg','svg');
 el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');
 const path=document.createElementNS(el.namespaceURI,'path');
 for(const [k,v] of Object.entries({d:icons[name],fill:name==='stop'?'currentColor':'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(k,v);
 el.append(path);return el;
}
function label(b,key,text=''){b.textContent=text;b.prepend(icon(key));}
$$('[data-i]').forEach(b=>label(b,b.dataset.i,b.textContent));
const native=window.Native,source=$('source'),context=$('context');
const styles=['自然口吻','男性礼貌 · ครับ','女性礼貌 · ค่ะ / คะ'];
let style=Number(localStorage.style||0),thai=true,tab=0,filter=0,group=0,current=null,job=0,request=null,voice=0,active=null,timer;
let reg=[0,1,2].includes(Number(localStorage.register))?Number(localStorage.register):0;
let historyOn=localStorage.save!=='off';
function readList(key){
 const saved=JSON.parse(localStorage.getItem(key)||'[]');
 // Re-evaluate only deterministic corrections to old offline translations.
 // Keep cloud results, context-dependent phrases and saved metadata intact.
 for(const r of saved){
  if(r.article||!r.thai||r.engine!=='离线 AI')continue;
  const frame=chatFrame(r.text);
  if(frame&&!frame.used){
   r.translation=frame.translation;r.tone=explain(r.text,frame);r.engine='聊天语境';
   continue;
  }
  const fixed=phraseWithTerms(r.text,true);
  if(fixed&&!termsIn(r.text,true).some(h=>h.item.source)&&missingTerms(termsIn(r.text,true),r.translation,true).length){
   r.translation=fixed.translation;r.engine='泰国专名';
   r.aside=(r.aside||'').replace(/ *译文可能遗漏专名，请核对「[^」]*」。/g,'');
  }
 }
 return saved;
}
let recent=readList('recent'),stars=readList('stars');
const show=(id,on)=>{$(id).hidden=!on;};
const node=(tag,text='',cls='')=>{let x=document.createElement(tag);x.textContent=text;x.className=cls;return x;};
function toast(text){$('toast').textContent=text;show('toast',true);clearTimeout(timer);timer=setTimeout(()=>show('toast',false),2600);}
function warn(text){if(scanning&&text)scanFailure();$('warning').textContent=text;show('warning',!!text);}
function persist(){
 try{
   localStorage.stars=JSON.stringify(stars);
   localStorage.recent=JSON.stringify(recent);
 }catch(e){toast('本机保存空间不足，部分记录可能未保存。');}
}
function same(a,b){return a.text===b.text && a.translation===b.translation && a.thai===b.thai;}
function starred(a){return stars.some(b=>same(a,b));}
function toggleStar(){
 if(!current)return;
 const remove=starred(current);
 stars=remove?stars.filter(b=>!same(current,b)):[current,...stars];
 persist();$('star').classList.toggle('saved',!remove);toast(remove?'已取消收藏':'已收藏，可在记录里重听');
}
let rate=Number(localStorage.thRate)||.75, practiceRate=Number(localStorage.practiceRate)||.65;
let readerText='',units=[],cells=[],hints=[];
const reader=$('reader'),inline=$('readDock');
let lookupId=0,lookupTimer,lookupWord='';
function stopLookup(){
 clearTimeout(lookupTimer);
 if(lookupWord&&native&&native.cancelGloss)native.cancelGloss();
 lookupWord='';lookupId++;
}
function scheduleLookup(){
 clearTimeout(lookupTimer);
 if(!hasLite||!native||!native.gloss||active||busy()||lookupWord||document.hidden)return;
 lookupTimer=setTimeout(()=>{
  if(active||busy()||reader.offsetHeight===0||document.hidden)return;
  const index=hints.findIndex(h=>!h.zh&&!h.checked);
  if(index<0)return;
  // Batch gaps against the full sentence. Limit background work on long messages.
  if(native.contextGloss&&current&&current.engine==='混元 · 本机'&&readerText===readSelection()&&readerText.length<=360&&reader.parentElement===inline){
    const todo=units.map((w,i)=>!hints[i].zh&&!hints[i].checked?w.text:'').filter(Boolean);
    lookupWord=Array.from(new Set(todo.filter(w=>/^[ก-๎]{2,36}$/.test(w)))).slice(0,6);
    if(!lookupWord.length||hints.filter(h=>h.checked).length>=12){lookupWord='';return;}
    native.contextGloss(++lookupId,readerText,lookupWord.join(' | '));
    return;
  }
  lookupWord=units[index].text;
  native.gloss(++lookupId,lookupWord);
 },350);
}
document.addEventListener('visibilitychange',()=>document.hidden?stopLookup():scheduleLookup());
function setHint(i){
 const b=cells[i],h=hints[i];
 const meaning=h.zh||'—';
 b.querySelector('.tokenZh').textContent=meaning;
 b.setAttribute('aria-label',['单独听 '+units[i].text,h.kind,h.zh||'暂无可靠词义'].filter(Boolean).join('，'));
}
function receiveGloss(id,value){
 if(id!==lookupId||!lookupWord)return;
 if(Array.isArray(lookupWord)){
   const parts=value.split(/[|｜]/);
   hints.forEach((h,i)=>{
     const j=lookupWord.indexOf(units[i].text);
     if(h.zh||j<0)return;
     h.checked=true;
     if(parts.length!==lookupWord.length)return;
     const short=parts[j].trim().replace(/[。.!！?？]+$/,'');
     if(/^[一-鿿]{1,6}$/.test(short)&&!/(.)\1\1/.test(short)&&!/^这是|^这个是/.test(short)){
       h.zh='≈'+short;setHint(i);
     }
   });
   lookupWord='';scheduleLookup();return;
 }
 const zh=value.trim().replace(/[。，！？,.!?]+$/,'');
 const valid=/^[\u3400-\u9fff]{1,10}$/.test(zh)&&!/(.)\1\1/.test(zh);
 hints.forEach((h,i)=>{
  if(!h.zh&&units[i].text===lookupWord){
   h.checked=true;
   if(valid&&(!h.kind||h.kind!=='节日'||/节|祭|庆|会/.test(zh)))h.zh='≈'+zh;
   setHint(i);
  }
 });
 lookupWord='';
 scheduleLookup();
}
function renderChips(text,dock=inline,entities=[]) {
 stopLookup();
 dock.append(reader);show('reader',true);
 readerText=text;units=readingPlan(text,entities);cells=[];
 const extra=dock===inline&&current&&text===readSelection()?(readParts[readAt]&&readParts[readAt].words||current.words):null;
 hints=units.map((_,i)=>wordHint(units,i,extra));
 $('parts').textContent='';
 units.forEach((w,i)=>{
   const h=hints[i],b=node('button','','syllable'+(h.kind?' proper':''));
   const title=node('span',w.text,'tokenThai'),line=node('span','','tokenInfo');
   title.lang='th';line.lang='zh-CN';
   if(h.kind)line.append(node('span',h.source?'疑似'+h.kind:h.kind,'tokenKind'+(h.source?' tentative':'')));
   line.append(node('span','','tokenZh'));
   b.append(title,line);
   b.onclick=()=>speak(readerText,true,b,i);
   $('parts').append(b);cells.push(b);setHint(i);
   if(w.gap>=285&&i<units.length-1)$('parts').append(node('span','/','divider'));
 });
 show('reader',units.length>0);
 show('simpleVoice',offlineVoice(voiceProfile)&&units.some(w=>!w.phone));
 const estimated=hints.some(h=>h.source);
 const help=[units.some(w=>/^(กู|มึง)$/.test(w.text))?'กู（我）和 มึง（你）是很随意的称呼。亲友间也会用，争吵时语气很冲。':'',estimated?'疑似专名按语境标注。':'',hints.some(h=>h.ai)?'部分词义由联网模型结合本句补充。':'',
    hints.some(h=>!h.zh||h.zh.startsWith('≈'))?'≈ 为试译，— 表示暂无可靠词义。':''].join('');
 $('glossHelp').textContent=help;show('glossHelp',!!help);
 $('where').textContent='点词重听';
 $('rate').textContent=rate+'×';
 $('parts').scrollTop=0;
 scheduleLookup();
}
function markWord(i){
 if(active&&active.preview)return;
 if(i===-1){$('where').textContent='整句朗读';return;}
 if(!cells[i])return;
 cells.forEach((cell,k)=>{cell.classList.toggle('now',k===i);cell.classList.toggle('past',k<i);});
 const gloss=hints[i].zh;
 $('where').textContent=(i+1)+' / '+cells.length+(gloss?' · '+gloss:'');
 const box=$('parts'),pos=cells[i].getBoundingClientRect(),row=box.getBoundingClientRect();
 if(pos.top<row.top||pos.bottom>row.bottom)box.scrollTop+=pos.top-row.top-4;
 if(reader.parentElement===inline && row.height>0 && (row.bottom>window.innerHeight-84||row.top<10))reader.scrollIntoView({block:'center'});
}
function finishSound(){
 if(active && active.single<0){label(active.b,active.key,active.text);active.b.classList.remove('playing');}
 cells.forEach(c=>c.classList.remove('now','past'));
 $('where').textContent='点词重听';$('rate').textContent=rate+'×';show('stopAudio',false);
 active=null;
 scheduleLookup();
}
function silence(){
 if(active && native)native.stop();
 voice++;finishSound();
 if(reader.parentElement!==inline){inline.append(reader);show('mini',false);if(current)renderChips(readSelection(),inline,current.entities);}
}
function speak(text,practice,b,single=-1,entities=[]){
 if(single<0&&text.length>360){
   if(current&&text===current.th&&tab===0)text=readSelection();
   else {
     const sections=splitArticle(text,185);
     sheet('选择朗读段落');
     sections.forEach((p,i)=>action('第 '+(i+1)+' 段',p.text.slice(0,20)+'…',()=>speak(p.text,practice,b,-1,entities)));
     return;
   }
 }
 const sameButton=active&&active.b===b;
 const inMini=single>=0?reader.parentElement===$('mini'):tab!==0||!current||readSelection()!==text;
 if(active && native)native.stop();
 voice++;finishSound();if(sameButton&&single<0)return;
 if(!native)return toast('请在安卓应用中试听');
 const dock=inMini?$('mini'):inline;
 if(readerText!==text||reader.parentElement!==dock||!units.length||(inMini&&single<0))renderChips(text,dock,entities);
 if(!units.length){silence();return toast('没有可朗读的泰语');}
 show('mini',inMini);
 show('stopAudio',true);
 active={b,key:practice?'slow':'sound',text:b.textContent,single,practice};
 stopLookup();
 if(single<0){b.classList.add('playing');label(b,'stop',active.text?'准备中…':'');}
 $('where').textContent='准备中';
 if(single<0)$('parts').scrollTop=0;
 const speed=practice?Math.min(rate,practiceRate):rate;
 $('rate').textContent=speed+'×';
 refreshVoice();playPlan(units,practice,single,speed,voiceProfile);
}
const voiceNames={th_f_2:'泰语女声 2',th_m_1:'泰语男声 1',google:'Google 泰语',system:'系统泰语',mmFemale:'MiniMax 女声',mmMale:'MiniMax 男声'};
const sampleThai='สวัสดีค่ะ วันนี้ทำอะไรอยู่คะ';
let voiceProfile='th_f_2';
function offlineVoice(k){return k==='th_f_2'||k==='th_m_1';}
function cloudVoice(k){return k==='mmFemale'||k==='mmMale';}
function refreshVoice(){
 voiceProfile=localStorage.thaiVoice||'th_f_2';
 if(!Object.prototype.hasOwnProperty.call(voiceNames,voiceProfile)||!native||!native.speakVoice||
    cloudVoice(voiceProfile)&&(!native.hasMiniVoice||!native.hasMiniVoice())||
    voiceProfile==='google'&&(!native.hasGoogleVoice||!native.hasGoogleVoice())){
    voiceProfile='th_f_2';
    if(native&&native.speakVoice)localStorage.removeItem('thaiVoice');
 }
 $('voiceLabel').textContent=voiceNames[voiceProfile];
 $('voiceEntry').setAttribute('aria-label','泰语声音，当前为'+voiceNames[voiceProfile]);
 $('speakerMenu').setAttribute('aria-label','选择泰语声音，当前为'+voiceNames[voiceProfile]);
 if(units.length)show('simpleVoice',offlineVoice(voiceProfile)&&units.some(w=>!w.phone));
}
function playPlan(plan,practice,single,speed,profile,preview=false){
 const groups=audioGroups(plan,practice,single);
 if(native.speakVoice){
    groups.forEach(g=>g.units.forEach((pair,i)=>pair.push(plan[g.first+i].gap||0)));
    native.speakVoice(voice,JSON.stringify(groups),speed,profile,practice&&single<0,preview);
 }else native.speak(voice,JSON.stringify(groups),speed);
}
function previewVoice(profile,button){
 if(!native||!native.speak)return toast('请在安卓应用中试听');
 const stop=active&&active.b===button;
 silence();if(stop)return;
 stopLookup();
 active={b:button,key:'sound',text:'试听',single:-1,preview:true};
 label(button,'stop','停止');button.classList.add('playing');
 playPlan(readingPlan(sampleThai),false,-1,rate,profile,true);
}
function voiceMenu(){
 silence();refreshVoice();sheet('泰语声音');$('sheet').scrollTop=0;
 const sample=node('div','','voiceSample');
 const th=node('b',sampleThai);th.lang='th';
 sample.append(th,node('small','你好，今天在忙什么呀？'));
 $('options').append(sample);
 function option(profile,desc,enabled=true){
   const selected=profile===voiceProfile;
   const row=node('div','','voiceRow'+(selected?' selected':''));
   const use=node('button','','pickVoice');
   use.append(node('b',voiceNames[profile]),node('small',desc));
   use.setAttribute('aria-pressed',String(selected));
   use.disabled=!enabled;
   use.onclick=()=>{
     silence();localStorage.thaiVoice=profile;
     closeSheet();refreshVoice();toast('已选用'+voiceNames[voiceProfile]);
   };
   const sample=node('button','','tryVoice');label(sample,'sound','试听');
   sample.setAttribute('aria-label','试听'+voiceNames[profile]);sample.disabled=!enabled;
   sample.onclick=()=>previewVoice(profile,sample);
   row.append(use,sample);$('options').append(row);
 }
 const google=!!(native&&native.hasGoogleVoice&&native.hasGoogleVoice());
 option('th_f_2','Vachana · 免费离线');
 option('th_m_1','Vachana · 免费离线');
 option('google',google?'需安装泰语离线包':'未检测到 Google 语音服务',google);
 option('system','手机默认引擎 · 需离线泰语');
 if(google&&!scanning)action('管理 Google 语音包','选择泰语',()=>native.installThai());
 info('点「试听」比较同一句话，点名称选用。试听失败会提示原因，正式朗读失败时会改用泰语女声 2。');
 const key=native&&native.hasMiniVoice&&native.hasMiniVoice();
 const note=node('p','联网配音 · 仅在试听或使用 MiniMax 朗读时，将要读的文字发送至其国内平台。需要独立密钥，可能收费。','cloudNote');
 $('options').append(note);
 if(key){
    option('mmFemale','自信女声 · 联网');
    option('mmMale','亲切男声 · 联网');
 }
 action(key?'管理 MiniMax 密钥':'设置 MiniMax 密钥',key?'已设置':'解锁联网配音',()=>{
    if(native&&native.voiceKey)native.voiceKey();else toast('请在安卓应用中使用');
 });
 action('朗读速度','连续 '+rate+'× · 跟读 '+Math.min(rate,practiceRate)+'×',chooseRate);
 info('系统语音的高亮取决于引擎提供的时间信息。联网声音按音节和停顿估算高亮位置。');
}
$('voiceEntry').onclick=voiceMenu;
$('speakerMenu').onclick=voiceMenu;
window.addEventListener('storage',event=>{if(event.key==='thaiVoice')refreshVoice();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVoice();});
refreshVoice();
function chooseRate(){
 silence();sheet('朗读速度');
 info('连续朗读按词高亮，碰到标点会停顿。点词可单独听它的读音。');
 for(const val of [.6,.75,.85,1])action('连续朗读　'+val+'×',rate===val?'已选择':'',()=>{rate=val;localStorage.thRate=val;$('rate').textContent=rate+'×';toast('连续朗读已设为 '+val+'×');});
 info('逐词跟读每次只读一个词组，留出跟读时间。速度不会超过连续朗读。');
 for(const val of [.6,.65,.75])action('逐词跟读　'+val+'×',practiceRate===val?'已选择':'',()=>{practiceRate=val;localStorage.practiceRate=val;toast('跟读已设为 '+Math.min(rate,practiceRate)+'×');});
}
$('rate').onclick=chooseRate;
$('stopAudio').onclick=silence;$('miniClose').onclick=silence;
function renderTerms(r) {
 const items=termsIn(r.th,true,r.entities),seen=new Set();
 if(!r.thai)for(const h of termsIn(r.text,false))if(!items.some(i=>i.item.cn===h.item.cn))items.push(h);
 $('names').textContent='';
 for(const h of items){
  const item=h.item;
  const id=item.kind+item.th;
  if(seen.has(id))continue;
  seen.add(id);
  const line=node('div','','gloss');
  const header=node('div','','row');
  header.append(node('span',item.kind,'badge'));
  if(item.source)header.append(node('span',item.source,'badge tentative'));
  if(!item.source||item.cn!==item.th)header.append(node('b',item.source?item.hint:item.cn));
  header.append(node('span',/[ก-ฮ]/.test(h.key)?h.canonical||h.key:item.th,'thaiName'));
  line.append(header);
  if(item.note)line.append(node('p',item.note));
  $('names').append(line);
 }
 show('names',seen.size>0);
}
function closeSheet(){if(active&&active.preview)silence();show('shade',false);}
function sheet(title){
 $('sheet').classList.remove('ballSetup');$('sheet').scrollTop=0;
 $('title').textContent=title;$('options').textContent='';show('shade',true);
}
function action(text,sub,cb,cls=''){
 const b=node('button',text,cls);b.append(node('small',sub));b.onclick=()=>{closeSheet();cb();};$('options').append(b);
}
function info(text){$('options').append(node('p',text));}
function setRegister(index){
 if(index===reg)return;
 const rerun=!!current||!!request;
 reg=index;localStorage.register=String(index);
 reset();direction(false);
 if(rerun)run(false);
}
$$('#registerBar button').forEach((b,i)=>b.onclick=()=>setRegister(i));
function chooseStyle(){
 sheet('我说泰语时的口吻');
 info('只影响中文译泰语。按说话人习惯选择，跟对方的性别无关。');
 styles.forEach((s,i)=>action(s,i===style?'✓':'',()=>{const rerun=!!current||!!request;style=i;localStorage.style=i;reset();direction(false);if(rerun)run(false);}));
}
const scanning=!!(native&&native.scanning&&native.scanning());
const hasLite=!native||!native.hasLite||native.hasLite();
const engines={local:'混元 · 本机',lite:hasLite?'轻量离线':'本机词库',doubao:'豆包 · 联网',deepseek:'DeepSeek · 联网'};
const hasLocal=!!(native&&native.hasLocal&&native.hasLocal());
const isNetwork=k=>k==='deepseek'||k==='doubao';
const configured=k=>!!native&&(k==='doubao'?!!native.doubaoConfigured&&native.doubaoConfigured():!!native.configured&&native.configured());
const preferredLocal=()=>hasLocal&&localStorage.offlineEngine!=='lite'?'local':'lite';
let engineMode=localStorage.translateEngine;
if(!isNetwork(engineMode)||!configured(engineMode))engineMode=preferredLocal();
function manualProvider(){
 const saved=localStorage.lastProvider;
 return isNetwork(saved)&&configured(saved)?saved:configured('deepseek')?'deepseek':configured('doubao')?'doubao':'deepseek';
}
function primaryLabel(){
 label($('translate'),'arrow',isNetwork(engineMode)?'翻译 · '+engines[engineMode].split(' · ')[0]:'翻译');
}
function showEngine(){
 lengthNote();
 const cloud=isNetwork(engineMode);
 label($('mode'),cloud?'magic':'chip',engines[engineMode]);
 $('mode').setAttribute('aria-label','切换翻译模式，当前为'+engines[engineMode]);
 if(!busy())primaryLabel();
 label($('online'),cloud?'chip':'magic',cloud?'仅本机翻译':'联网精译');
 const provider=manualProvider();
 $('providerHint').textContent=cloud?'本次不再联网':configured(provider)?engines[provider].split(' · ')[0]+' · 仅发送本次':'选择豆包或 DeepSeek';
}
function keySettings(k,activate){
 if(!native)return toast('请在安卓应用里设置密钥');
 if(native.keySettings)native.keySettings(k==='doubao',activate);
 else if(native.settings)native.settings();
}
function selectEngine(k){
 if(isNetwork(k)&&!configured(k))return keySettings(k,true);
 if(busy()||batch)reset();
 if(k==='lite'&&native&&native.releaseLocal){stopLookup();native.releaseLocal();}
 engineMode=k;localStorage.translateEngine=k;
 if(isNetwork(k))localStorage.lastProvider=k;
 else localStorage.offlineEngine=k;
 showEngine();
 show('retryLocal',!!current&&current.template&&k==='local');
 scheduleLookup();
 toast('已切换到'+engines[k]+'，点翻译即可使用');
}
function chooseEngine(){
 silence();sheet('翻译模式');
 info('选择一次，以后直接点「翻译」。');
 const choice=(k,title,desc)=>{
   const on=engineMode===k;
   action(title,on?'✓ 当前使用':desc,()=>selectEngine(k),on?'chosen':'');
 };
 if(hasLocal)choice('local','混元 · 本机','内置 1.8B 大模型');
 choice('lite',engines.lite,hasLite?'省内存':'仅常用句和专名');
 if(!hasLite)info('精简版可离线识图、听发音和查常用句。翻译其他内容，请选下方的联网服务。');
 else info('本机模式优先使用已收录的常用表达。新句子交给所选模型。混元会参考你加的上文，内存不足时自动用轻量离线。');
 choice('doubao','豆包 · 联网',configured('doubao')?'切换使用':'设置火山方舟密钥');
 choice('deepseek','DeepSeek · 联网',configured('deepseek')?'切换使用':'设置 API 密钥');
 info('联网模式下，点「翻译」会向所选平台发送本句、手填上文、语体、口吻和匹配的专名，可能收费。长文分段请求，中途失败可从当前段重试。短句连接失败会自动在本机重试。');
 info('输入、粘贴、接收分享、切换语体、查看记录及跟读都不自动联网。');
}
function settings(){
 silence();sheet('设置');
 action('翻译模式',engines[engineMode]+'  ›',chooseEngine);
 action('扫屏与图片翻译','悬浮球和快捷开关',scanMenu);
 action('泰语声音',voiceNames[voiceProfile]+'  ›',voiceMenu);
 action('朗读速度','连续 '+rate+'× · 跟读 '+Math.min(rate,practiceRate)+'×',chooseRate);
 for(const k of ['doubao','deepseek'])action(k==='doubao'?'豆包 · 火山方舟':'DeepSeek 联网精译',configured(k)?'已设置 · 管理':'设置密钥',()=>keySettings(k,false));
 info('密钥由安卓系统加密保存。联网模式下点「翻译」或点「联网精译」会提交本次内容。扫屏联网点译发送选中文字和匹配专名，主动开启悬浮球联网译全屏时，点球会发送屏幕中识别到的全部泰文。API 调用可能收费。');
 action('保留翻译记录',historyOn?'已开启':'已关闭',()=>{historyOn=!historyOn;localStorage.save=historyOn?'on':'off';settings();});
 info('最近 80 条保存在本机，不保存手填上文。关闭后不再新增，已有记录可在记录页清空。');
 action('用词对比与原文','ThaiTrees',usageSources);
 action('模型与使用说明','泰听 1.12 · '+(hasLite?'完整版':'精简版'),about);
}
function about(){
 sheet('模型与使用说明');
 info('长文默认逐句对照。点中文或泰语展开分词解析。点词听发音，点喇叭听整句。联网翻译会在同一次请求中补充部分词义。「≈」为试译，「—」表示暂无可靠释义。');
 info('部分词义来自中文维基词典贡献者，经 Kaikki.org 和 Wiktextract 提取、筛选、简化，按 CC BY-SA 4.0 共享。来源和作者可在 zh.wiktionary.org 搜索对应泰文并查看历史。许可见 creativecommons.org/licenses/by-sa/4.0/。');
 info('离线版自动识别泰语专名。手机上的 CRF 模型根据前后文推测地名和节日，短答还会参考「加上文」中的地点或节日提问。推测可能出错，无法确认的名字保留泰文。联网精译也能按本次对话标注新专名。');
 info('泰国行政区资料来自 Thailand Geography JSON（MIT），中文地名参考 Wikidata（CC0）。本机识别模型使用自编聊天例句和地名训练，详见 APK 内 assets/GEO-NOTICE.txt。');
 info('按词组点读可单独练习。高亮按合成音长跟随播放，蓝牙设备可能有延迟。生僻词按拼写推读，数字、人名和混合语言仍可能读错。');
 info('扫屏和图片识别使用 PaddleOCR PP-OCRv5 移动检测和泰语识别模型，许可见 assets/OCR-NOTICE.txt。识别可能有误，请核对数字、人名和声调符号。');
 if(hasLocal)info('本机大模型为腾讯混元 Hy-MT3-1.8B，Q4_K_M 量化版。通过 llama.cpp 在手机上运行，无需联网。许可见 assets/MT-LICENSE.txt 和 LLAMA-LICENSE.txt。聊天省略、反讽和金额等仍需核对。');
 if(hasLite)info('轻量翻译模型为 Meta NLLB-200 distilled 600M，使用 Xenova 的 ONNX 量化版，已精简词表。huggingface.co/Xenova/nllb-200-distilled-600M');
 info('离线女声 2 和男声 1 来自 VIZINTZOR 的 VachanaTTS，使用 FastThaiG2P 词典及专名校音。许可详情见 APK 内 assets/THAI-NOTICE.txt。');
 info('NLLB 模型按 CC BY-NC 4.0 授权，限非商业使用。creativecommons.org/licenses/by-nc/4.0/ 。推理引擎为 Microsoft ONNX Runtime，MIT 许可，声明见 APK 内 assets/ONNX-*.txt。');
}
function direction(th){
 thai=th;
 $('left').textContent=th?'泰语':'中文';$('right').textContent=th?'中文':'泰语';
 $('left').classList.toggle('th',th);$('right').classList.toggle('th',!th);
 show('registerBar',!th);
 $$('#registerBar button').forEach((b,i)=>b.setAttribute('aria-pressed',String(reg===i)));
 show('style',!th);$('style').textContent=['自然口吻','男性礼貌','女性礼貌'][style]+' ﹀';
 lengthNote();
 show('read',th&&!!source.value.trim());show('erase',!!source.value);
}
function flip(){
 const val=current?current.translation:'',was=thai;
 if(val){source.value=val;context.value='';above(false);}
 reset();direction(!was);resize();if(!source.value)source.focus();
}
function above(on){
 show('above',on);$('plus').classList.toggle('open',on);label($('plus'),'chat',on?'删上文':'加上文');
 if(!on)context.value='';
}
function resize(){source.style.height='auto';source.style.height=Math.min(250,Math.max(110,source.scrollHeight))+'px';}
function guess(t){
 if(t.length<100&&termsIn(t.trim(),false).some(h=>h.key===t.trim()))return false;
 const a=(t.match(/[ก-๙]/g)||[]).length,b=(t.match(/[\u3400-\u9fff]/g)||[]).length;
 return /^5{3,}$/.test(t.trim())||a>b?true:b>0?false:thai;
}
let batch=null;
function segmentLimit(engine){
 if(isNetwork(engine))return 320;
 return engine==='local'?(thai?245:145):(thai?195:105);
}
function lengthNote(){
 const n=source.value.trim().length;
 show('lengthNote',n>segmentLimit(engineMode));
 $('lengthNote').textContent=n+' 字 · '+(isNetwork(engineMode)?'分段联网翻译，可能收费':hasLite?'本机自动分段翻译':'翻译长文请在顶部选择联网模型');
}
function busy(){return !!request||!!(batch&&!batch.paused);}
function idle(){
 request=null;
 if(busy())return;
 primaryLabel();$('online').disabled=false;scheduleLookup();
}
function reset(){
 if(request&&native)native.cancel();
 job++;batch=null;idle();silence();stopLookup();warn('');current=null;
 show('batchPanel',false);$('partial').textContent='';
 show('starter',true);show('answer',false);show('more',false);
}
function change(){
 reset();direction(guess(source.value));resize();
}
function setText(s,clearContext=true){
 nav(0);closeSheet();if(clearContext)above(false);
 source.value=s;change();
}
function batchProgress(){
 const {parts,index,paused,engine}=batch;
 const count=(index+1)+' / '+parts.length;
 show('batchPanel',true);
 $('batchBar').max=parts.length;$('batchBar').value=index;
 $('batchState').textContent=(paused?'暂停于 ':'正在翻译 ')+count;
 show('resume',paused&&!batch.needsEngine);show('copyDone',paused&&index>0);show('partial',index>0);
 if(paused)return;
 label($('translate'),'stop','翻译中 '+count+' · 暂停');
 $('online').disabled=true;
 if(scanning)scanBusy(engine);
}
function pauseBatch(message){
 if(!batch)return warn(message);
 if(request&&native)native.cancel();
 job++;batch.paused=true;idle();batchProgress();
 warn(message);
}
$('copyDone').onclick=()=>{if(batch&&native)native.copy($('partial').textContent);};
$('resume').onclick=()=>{
 if(!batch||!batch.paused)return;
 batch.paused=false;warn('');silence();stopLookup();
 if(scanning)show('scanActions',false);
 nextPart();
};
function nextPart(){
 batchProgress();
 const {parts,index,engine,force}=batch;
 const text=parts[index].text;
 // Standalone headings, dates, URL-only lines and separators should survive unchanged.
 if(!(thai?/[ก-ฮ]/:/[一-鿿]/).test(text)&&!(thai&&/^5{3,}$/.test(text))){
    return finishPart({translation:text,entities:[],engine:''});
 }
 dispatch(isNetwork(engine),engine,batch.fallback,force);
}
function finishPart(part){
 const a=batch;
 const unit=a.parts[a.index],{before}=unit;
 const rows=pairRows(unit,thai,part.translation,part.translations,part.words);
 if(part.untranslated)rows[0].untranslated=true;
 a.rows.push(...rows);
 const separator=before.includes('\n')?(before.includes('\n\n')?'\n\n':'\n'):(a.index&&!thai?' ':'');
 let rendered=part.translation;
 if(a.screenMessages&&thai&&rows.length>1){
   rendered=rows.map((r,i)=>(i&&unit.units[i].before.includes('\n')?'\n\n':'')+r.zh).join('');
 }
 if(part.untranslated)rendered='〔未译〕'+unit.text;
 $('partial').append(document.createTextNode(separator+rendered));
 $('partial').scrollTop=$('partial').scrollHeight;
 if(part.engine)a.engines.add(part.engine);
 if(part.fallback)a.notes.add(part.fallback);
 if(part.aside)a.notes.add(part.aside);
 for(const e of part.entities||[])a.entities.set(e.th,e);
 a.index++;
 if(a.index<a.parts.length){
   // Yield even after instant dictionary hits. A new selection invalidates the whole queue.
   const completed=a.index,version=job;
   return setTimeout(()=>{if(batch===a&&!a.paused&&a.index===completed&&job===version)nextPart();},0);
 }
 const translation=$('partial').textContent;
 const engine=a.engines.size===1?Array.from(a.engines)[0]:'分段翻译';
 current={text:a.text,thai,translation,th:thai?a.text:translation,entities:[...a.entities.values()],pairs:a.rows,
   reg:thai?undefined:reg,style:thai?undefined:style,article:true,engine,alt:'',tone:'',
   aside:[...a.notes].join(' '),fallback:'',template:false};
 batch=null;idle();show('batchPanel',false);$('partial').textContent='';
 publishResult();
}
// Network dispatch requires an explicit translation action, including opted-in whole-screen taps.
function run(cloud=false,engine=cloud?manualProvider():preferredLocal(),fallback='',force=false){
 if(batch&&!batch.paused)return pauseBatch('已暂停，继续时从当前段开始。');
 if(request){if(native)native.cancel();job++;idle();$('check').disabled=false;$('backText').textContent='';show('starter',!current);show('more',!!current);return;}
 const text=source.value.trim();
 if(!text){source.focus();return toast('先输入一句话');}
 if(cloud&&!configured(engine))return chooseEngine();
 if(batch&&batch.paused&&engine===batch.engine&&force===batch.force)return $('resume').click();
 batch=null;show('batchPanel',false);$('partial').textContent='';
 silence();stopLookup();source.blur();context.blur();warn('');
 const limit=segmentLimit(engine);
 const screenMessages=scanning&&tapResult&&thai;
 const parts=articleRequests(text,thai,limit,cloud,screenMessages);
 const long=text.length>limit||text.length>=85||((parts.length>1||parts[0].units.length>1)&&
     (text.length>60||/[。！？!?]\s*\S|\n/.test(text)));
 if(!cloud||long){show('answer',false);current=null;}
 show('starter',false);show('more',true);
 if(long){
   batch={text,parts,rows:[],engine,force,fallback,screenMessages,index:0,paused:false,engines:new Set(),notes:new Set(),entities:new Map()};
   return nextPart();
 }
 dispatch(cloud,engine,fallback,force);
}
function dispatch(cloud,engine,fallback,force=false){
 const text=batch?batch.parts[batch.index].text:source.value.trim();
 const hits=termsIn(text,thai);
 const kind=thai&&!hits.length&&previousQuestion(text,context.value);
 const payload={text,thai,style:styles[style],register:thai?'':registers[reg],context:context.value.trim(),entities:kind?[{th:text,kind}]:[],
  glossary:hits.filter(h=>!h.item.source).map(h=>[h.item.cn,h.item.th])};
 if(batch){
   payload.article=true;
   // Continue an artificially split paragraph using only already-selected text.
   if(batch.index&&!payload.context&&((batch.screenMessages&&!cloud)||
      (!batch.parts[batch.index].before.includes('\n')&&(cloud||engine==='local')))){
      payload.context=batch.parts[batch.index-1].text;
   }
 }
 if(cloud){
    payload.provider=engine;
    if(batch)payload.sentences=batch.parts[batch.index].units.map(u=>u.text);
   if(batch&&batch.screenMessages)payload.screenMessages=true;
    if(thai)payload.wordHelp=glossRequests(text);
 }
 else if(engine==='local'&&hasLocal)payload.large=true;
 job++;request={...payload,engine,fallback};
 if(!cloud){
   const info=(!thai&&localForm(text,reg,payload.context))||match(text,thai,payload.context)||
      phraseWithTerms(text,thai,payload.entities)||(thai&&reverseForm(text));
   if(info&&info.special&&kind)info.used=true;
   if(info&&!info.special)request.entities=[];
   if(info&&!force&&(!payload.large||!payload.context||info.used||info.chat||info.special))return accept(info);
   if(!payload.large&&thai&&!hits.length){
      const frame=chatEnvelope(text);
      if(frame){
        request.frame=payload.frame=frame;
        const inner=match(frame.content,true,payload.context);
        if(inner)return accept(wrapChat(frame,inner));
      }
   }
 }
 if(!cloud&&!payload.large&&!hasLite){
   idle();
   if(batch&&batch.screenMessages&&batch.parts.length>1){
     // A clipped chat at the edge should not block later dictionary matches.
     return finishPart({translation:'本机词库未收录',engine:'本机词库',untranslated:true,
        aside:'部分消息保留原文，点上方模式可切换联网翻译。'});
   }
   if(batch)batch.needsEngine=true;
   pauseBatch((fallback?fallback+'。':'')+(scanning?'这句超出了本机词库。请切换到联网点译。':'精简版仅内置常用句。请从顶部选择 DeepSeek 或豆包，再点翻译。'));
   return;
 }
 if(scanning)scanBusy(engine);
 if(!batch)label($('translate'),'stop',cloud?'联网翻译中 · 点此取消':payload.large?'混元翻译中 · 点此取消':'翻译中 · 点此取消');
 $('online').disabled=true;
 if(native)native.translate(job,JSON.stringify(payload.frame?{text:payload.frame.content,thai:true}:payload),cloud);
 else receive('error',job,'离线模型在安卓安装包内，请在手机中试用。');
}
function accept(info){
 let {text,thai,context:ctx,entities=[],fallback='',engine}=request;
 let translation=info.translation.trim();
 idle();
 if(!info.online){
   if(!thai && !(info.special && termsIn(text,false).some(h=>h.key===text))){
     if(!info.registerForm&&(!info.large||reg===2)){
       const adjusted=adaptForm(translation,reg,text);
       info.adapted=adjusted!==translation;
       translation=adjusted;
     }
     translation=styleThai(translation,style,text);
   }
   else if(thai && !info.known)translation=translation.replace(/,/g,'，').replace(/\?/g,'？').replace(/!/g,'！').replace(/\.$/,'。').replace(/([，。！？]) +/g,'$1');
 }
 if(thai&&info.large&&analyze(text).laughter){
    translation=translation.replace(/(^|[^0-9])5{3,}([。！？!]*)$/u,'$1哈哈哈$2');
 }
 const th=thai?text:translation;
 if(info.online)entities=cloudNames(th,info.entities);
 const estimated=termsIn(th,true,entities).some(h=>h.item.source);
 let aside='';
 if(!info.online && ctx&&(!batch||context.value.trim()))aside=info.large?'混元已收到你填写的上文。':info.used?'已结合上一句判断。':'本句离线翻译未采用上文，可用联网精译。';
 if(!thai&&!info.online&&!info.large&&!info.registerForm&&!info.adapted&&reg!==0){
   aside+=' 暂无专门的'+registers[reg]+'改写，保留基础译文。';
 }
 if(!info.known && !new RegExp(thai?'[\u3400-\u9fff]':'[ก-ฮ]').test(translation)){
   pauseBatch('没有得到可靠译文，请检查方向或使用联网精译。');return;
 }
 let tone=info.tone||explain(th,info);
 if(!info.known){
  const unmatched=missingTerms(termsIn(text,thai).filter(h=>!h.item.source),translation,thai);
  if(unmatched.length)aside+=' 译文可能遗漏专名，请核对「'+unmatched.map(h=>h.item.cn).join('、')+'」。';
 }
 if(!info.known){
   const numbers=t=>t.replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-3664)).match(/[0-9]+(?:[.,][0-9]+)*/g)||[];
   const original=numbers(thai&&analyze(text).laughter?text.replace(/5{3,}(?=[^0-9]*$)/,''):text);
   const translated=numbers(translation);
   if(original.length&&original.join('|')!==translated.join('|'))aside+=' 请核对原文中的数字或金额。';
   const checks=[];
   const cn=thai?translation:text;
   if(/(明天|明早|明晚)/.test(cn)!==/พรุ่งนี้|พรุ้งนี้/.test(th))checks.push('明天');
   if(/今天/.test(cn)!==/วันนี้/.test(th))checks.push('今天');
   if(/昨天/.test(cn)!==/เมื่อวาน/.test(th))checks.push('昨天');
   if(checks.length)aside+=' 时间信息可能有出入，请核对「'+checks.join('、')+'」。';
   if(/(?:不|没|别|勿)/.test(cn.replace(/^不是说「/,''))!==/(?:ไม่|อย่า|มิได้|ห้าม)/.test(th.replace(/หรือไม่(?:ครับ|คะ)?[?？]?$/,'')))aside+=' 请核对句中的否定语气。';
 }
 const result={text,thai,translation,th,tone,aside,entities,reg:thai?undefined:reg,style:thai?undefined:style,alt:info.alternative||'',fallback,template:!!info.known,engine:info.online?(engine==='doubao'?'豆包':'DeepSeek'):info.large?'混元 · 本机':info.chat?(info.known?'聊天语境':'离线 AI · 语境'):estimated?'离线 AI · 推测':info.special?'泰国专名':info.known?'常用表达':hasLocal?'轻量离线':'离线 AI'};
 if(info.online)result.words=checkedGlosses(th,info.words);
 if(batch)return finishPart({...result,translations:info.translations});
 current=result;
 publishResult();
}
function publishResult(){
 const aside=current.aside;
 if(!scanning&&historyOn){recent=[Object.assign({},current,{fallback:'',aside:aside.replace('已结合上一句判断。','当时已参考上文。')}),...recent.filter(r=>!same(r,current))].slice(0,80);persist();}
 renderResult();
}
function checkThai(){
 if(!native || !current || request)return;
 const known=match(current.translation,true)||reverseForm(current.translation)||phraseWithTerms(current.translation,true);
 if(known){$('backText').textContent='常用意思 · '+known.translation;return;}
 stopLookup();job++;request={back:true};$('check').disabled=true;
 $('backText').textContent='正在离线回译…';
 native.translate(job,JSON.stringify({thai:true,text:current.translation}),false);
}
$('check').onclick=checkThai;
$('jumpUsage').onclick=()=>{silence();$('usage').scrollIntoView({block:'start'});};
let readParts=[],readAt=0;
function readSelection(){return readParts[readAt]?readParts[readAt].text:current.th;}
function readPage(index){
 const r=current;
 if(index<0||index>=readParts.length)return;
 readAt=index;
 const th=readSelection();
 show('readNav',readParts.length>1);
 const paired=r.pairs&&!$('comparison').hidden;
 $('readerTitle').textContent=paired?'分词解析':'泰语跟读';
 label($('normal'),'sound',paired?'听整句':'泰语发音');
 $('readIndex').textContent=(paired?'第 ':'跟读 ')+(index+1)+' / '+readParts.length+(paired?' 句':'');
 $('prevPart').textContent=r.pairs?'上一句':'上一段';
 $('nextPart').textContent=r.pairs?'下一句':'下一段';
 $('prevPart').disabled=index===0;$('nextPart').disabled=index>=readParts.length-1;
 renderChips(th,inline,r.entities);
 renderTerms({...r,th,text:r.pairs?r.pairs[index].zh:r.article?'':r.text});
 renderUsage(r);
 if(r.pairs)show('jumpUsage',false);
}
function resetLineRequest(){
 if(request&&request.line){
   if(native&&native.cancel)native.cancel();
   job++;idle();
 }
 show('lineResult',false);
}
function chooseLineTranslation(){
 if(!current||!current.pairs||busy())return;
 silence();
 const index=readAt,entry=readParts[index],text=entry.text;
 const providers=['local','lite','deepseek','doubao'].filter(k=>isNetwork(k)?configured(k):k==='local'?hasLocal:hasLite);
 if(!providers.length)return toast('精简版请先在首页设置 DeepSeek 或豆包密钥');
 if(text.length>360)return toast('本句过长，请分段重译');
 sheet(current.thai?'单独翻译这句泰语':'回译这句泰语');
 info(text);
 info('只翻这一句，原来的对照译文会保留。选择联网服务会发送本句泰语和匹配的专名，可能收费。');
 for(const k of providers)action(engines[k],isNetwork(k)?'联网翻译':'离线翻译',()=>{
    if(!current||busy()||index!==readAt||readParts[index]!==entry||!$('comparison').querySelector('.unfolded'))return;
    const cloud=isNetwork(k);
    if(cloud&&!configured(k))return toast('请先设置联网服务密钥');
    const payload={text,thai:true,context:'',style:styles[0],register:'',
      glossary:termsIn(text,true).filter(h=>!h.item.source).map(h=>[h.item.cn,h.item.th])};
    if(cloud){payload.provider=k;payload.wordHelp=glossRequests(text);}
    if(k==='local')payload.large=true;
    stopLookup();job++;request={line:entry,engine:k};
    $('lineTranslate').textContent='取消翻译';
    $('lineResult').textContent=engines[k]+' · 正在翻译…';show('lineResult',true);
    native.translate(job,JSON.stringify(payload),cloud);
 });
}
function lineActions(){
 const pair=current.pairs[readAt],entry=readParts[readAt];
 const frame=chatFrame(entry.text);
 const tone=explain(entry.text,frame||{});
 $('lineTone').textContent=tone?'语气 · '+tone:'';
 show('lineTone',!!tone);
 const canTranslate=hasLite||hasLocal||configured('deepseek')||configured('doubao');
 show('lineTranslate',!!native&&!!native.translate&&(canTranslate||pair.untranslated));
 label($('lineTranslate'),'translate',!current.thai?'回译核对':pair.untranslated?'翻译本句':'重译本句');
 show('lineCopy',(!pair.untranslated||!!entry.reference)&&!!native&&!!native.copy);
 label($('lineCopy'),'copy',entry.reference?(current.thai?'复制新译文':'复制回译'):'复制译文');
 $('lineCopy').onclick=()=>native.copy(entry.reference||(current.thai?pair.zh:pair.th));
 $('lineResult').textContent=entry.note||'';
 show('lineResult',!!entry.note);
}
$('lineTranslate').onclick=()=>{
 if(request&&request.line){resetLineRequest();lineActions();}
 else chooseLineTranslation();
};
function receiveLine(type,data){
 const {line,engine}=request;
 idle();
 if(line!==readParts[readAt]||!current||!current.pairs)return;
 const zh=type==='result'&&data&&typeof data.translation==='string'?data.translation.trim():'';
 if(!/[一-鿿]/.test(zh)){
    line.reference='';
    line.note=type==='error'&&typeof data==='string'?data:'未得到可靠译文，请换一种翻译方式。';
 }else{
    line.reference=zh;
    line.note=engines[engine]+' · '+zh;
    const words=checkedGlosses(line.text,data.words);
    if(Object.keys(words).length){
       line.words={...line.words,...words};
       if(!active)renderChips(line.text,inline,current.entities);
    }
 }
 lineActions();
}
function markExpanded(row,open){
 row.classList.toggle('unfolded',open);
 row.querySelector('.practice').setAttribute('aria-expanded',String(open));
 row.querySelector('.pairToggle').textContent=open?'收起':'解析';
}
function pairedStudy(index,open,focus=false){
 const list=$('comparison'),card=list.children[index];
 if(!card)return;
 resetLineRequest();silence();
 const last=list.querySelector('.unfolded');
 if(last)markExpanded(last,false);
 markExpanded(card,open);
 card.append($('study'));show('study',open);
 readPage(index);
 if(open){
   lineActions();
   if(scanning){show('expandScan',true);expandScan(true);}
 }
 if(focus)card.scrollIntoView({block:'start'});
}
function nextReading(delta){
 const at=readAt+delta;
 if(at<0||at>=readParts.length)return;
 if(!$('comparison').hidden)return pairedStudy(at,true,true);
 silence();readPage(at);
}
$('prevPart').onclick=()=>nextReading(-1);
$('nextPart').onclick=()=>nextReading(1);
function setComparison(on){
 resetLineRequest();silence();
 $('studyHome').append($('study'));show('study',!on);
 show('comparison',on);show('result',!on);
 $('compare').setAttribute('aria-pressed',String(on));
 $('plain').setAttribute('aria-pressed',String(!on));
 for(const c of $$('#comparison .unfolded'))markExpanded(c,false);
 readPage(readAt);
 if(scanning){
   show('scanOriginal',!on);
   $('scanSheet').scrollTop=0;
 }
}
$('compare').onclick=()=>setComparison(true);
$('plain').onclick=()=>setComparison(false);
function showPairs(r){
 const list=$('comparison');
 $('studyHome').append($('study'));list.textContent='';
 readAt=0;
 const paired=!!(r.pairs&&r.pairs.length);
 show('pairMode',paired);
 if(paired){
   readParts=r.pairs.map(p=>({text:p.th,words:p.words}));
   const split=r.pairs.some(p=>p.grouped);
   $('compare').textContent=(split?'分段对照':'逐句对照')+' · '+r.pairs.length;
   r.pairs.forEach((p,i)=>{
     const row=node('article','','pairRow'),number=node('span',String(i+1).padStart(2,'0'),'number');
     const copy=node('span','','pairCopy'),cn=node('span',p.zh,'chinese'),th=node('span',p.th,'original');
     if(p.untranslated)cn.classList.add('untranslated');
     th.lang='th';cn.lang='zh-CN';copy.append(cn,th);
     const listen=node('button','','playLine'),learn=node('button','','practice');
     const more=node('span','解析','pairToggle');
     learn.append(number,copy,more);
     label(listen,'sound');
     listen.setAttribute('aria-label','听第 '+(i+1)+' 句泰语');
     learn.setAttribute('aria-expanded','false');
     learn.setAttribute('aria-controls','study');
     listen.onclick=()=>{
       if(active&&active.b===listen)return silence();
       if(i!==readAt)pairedStudy(i,false);
       speak(p.th,false,listen,-1,r.entities);
     };
     learn.onclick=()=>{
       const open=!row.classList.contains('unfolded');
       pairedStudy(i,open,open);
     };
     if(!/[ก-ฮ๐-๙0-9]/.test(p.th)){
       listen.hidden=more.hidden=true;
       learn.disabled=true;
     }
     row.append(learn,listen);list.append(row);
   });
 }else readParts=r.th.length>360||r.article?splitArticle(r.th,185):[{text:r.th}];
 setComparison(paired);
}
function renderResult(){
 const r=current;
 silence();
 showPairs(r);
 show('answer',true);show('starter',false);show('more',true);
 show('verify',hasLite&&!r.thai && r.translation.length<=360);$('check').disabled=false;
 $('backText').textContent='';$('lang').textContent=r.thai?'中文':'泰语';$('engine').textContent=r.engine+(r.thai||r.reg==null?'':' · '+['口语','社交','书面'][r.reg]);
 $('result').classList.toggle('long',!!r.article);
 $('fallback').textContent=r.fallback||'';
 show('retryLocal',hasLocal&&r.template&&!isNetwork(engineMode)&&engineMode==='local');
 $('result').textContent=r.translation;$('result').lang=r.thai?'zh':'th';
 $('tone').textContent=r.tone;$('alt').textContent=r.alt?'另一种理解 · '+r.alt:'';
 show('toneBox',!!(r.tone||r.alt));
 $('aside').textContent=r.aside;$('star').classList.toggle('saved',starred(r));
 if(scanning){scanResult();return;}
 if(r.article){requestAnimationFrame(()=>$('answer').scrollIntoView({block:'start'}));return;}
 requestAnimationFrame(()=>{const y=$('normal').getBoundingClientRect().bottom-window.innerHeight+93;if(y>0)window.scrollBy(0,Math.max(80,y));});
}
function receive(type,id,data){
 if(type==='bubble'){refreshBubble();return;}
 if(type==='voiceKey'){if(!data&&cloudVoice(voiceProfile))localStorage.thaiVoice=voiceProfile='th_f_2';voiceMenu();return;}
 if(type==='scanPreview'&&scanning)return scanPreview(data);
 if(type==='scan'&&scanning)return showScreen(data);
 if(scanning&&type==='key'&&isNetwork(data))return scanChoose(id===-1?preferredLocal():data);
 if(type==='gloss')return receiveGloss(id,data);
 if(type==='input'||type==='paste'){setText(data,type==='input');if(type==='input')run();return;}
 if(type==='key'&&isNetwork(data)){
   refreshBubble();
   if(id===1)return selectEngine(data);
   if(id===-1&&engineMode===data)selectEngine(preferredLocal());
   showEngine();return toast(id===-1?'密钥已移除':'密钥已在本机保存，可从顶部选择联网模式');
 }
 if(type==='notice')return toast(data);
 if(type==='stopped')return silence();
 if(id===voice && active){
  if(type==='word')markWord(data);
  if(type==='playing' && active.single<0)label(active.b,'stop',active.preview?'停止':active.text?'停止播放':'');
  if(type==='voiceError'||type==='voiceFallback')toast(data);
  if(type==='ended')finishSound();
 }
 if(id!==job||!request||(type!=='result'&&type!=='error'))return;
 if(request.line)return receiveLine(type,data);
 if(request.back){
   $('check').disabled=false;idle();
   $('backText').textContent=type==='result'?'参考意思 · '+data.translation+'（回译也可能出错）':'这次无法回译，请稍后重试。';return;
 }
 if(request.original){
    const restored=type==='result'?restoreTerms(data.translation,request.hits,request.thai):null;
    return accept(restored?{translation:restored,recovered:true}:request.original);
 }
 if(type==='result'&&(request.large||isNetwork(request.engine))){
    const output=data&&typeof data.translation==='string'?data.translation.trim():'';
    const valid=request.thai?/[一-鿿]/:/[ก-ฮ]/,original=request.thai?/[ก-ฮ]/:/[一-鿿]/;
    if(request.sentences&&data&&data.translations&&(!Array.isArray(data.translations)||
       request.sentences.length!==data.translations.length||request.sentences.some((s,i)=>
       typeof data.translations[i]!=='string'||!data.translations[i].trim()||(original.test(s)&&!valid.test(data.translations[i]))))){
       type='error';data='逐句译文不完整，请重试当前段';
    }else if(!valid.test(output)||/(.{3,24})\1{5,}/u.test(output)){
       type='error';data='未得到可靠译文';
    }
 }
 if(type==='result'){
    if(!data.online&&!data.large){
     const hits=termsIn(request.text,request.thai);
     const masked=protectTerms(request.text,hits);
     if(masked && masked.length<=360 && missingTerms(hits,data.translation,request.thai).length){
       request.hits=hits;request.original=data;
       native.translate(++job,JSON.stringify({text:masked,thai:request.thai}),false);return;
     }
    }
    accept(request.frame?wrapChat(request.frame,data):data);
 }
 if(type==='error'){
    const {engine,fallback}=request;
    idle();
    if(batch&&isNetwork(engine))return pauseBatch(engines[engine]+'请求未完成。'+data);
    if(isNetwork(engine)||engine==='local'){
      const next=isNetwork(engine)?preferredLocal():'lite';
      const reason=(fallback?fallback+'。':'')+engines[engine].split(' · ')[0]+'未能完成翻译（'+data+'）';
      if(!batch)return run(false,next,reason);
      // Re-split only the untranslated suffix for the smaller offline model.
      const rest=batch.parts.slice(batch.index).map(p=>p.before+p.text).join('');
      const smaller=articleRequests(rest,thai,segmentLimit(next),false);
      smaller[0].before=batch.parts[batch.index].before;
      batch.parts=batch.parts.slice(0,batch.index).concat(smaller);
      batch.engine=next;batch.fallback=reason;
      return nextPart();
    }
    pauseBatch((fallback?fallback+'。':'')+data);
 }
}
function example(th,zh,cb,highlight='',record=false,entities=[]){
 const line=node('div','','phrase'+(record?' panel':'')),desc=node('button','','desc');
 const main=node('strong',th);
 if(highlight){main.textContent=th.slice(0,-highlight.length);main.append(node('mark',highlight));}
 desc.append(main,node('span',zh));desc.onclick=cb;
 const listen=node('button','','hear');label(listen,'sound');listen.setAttribute('aria-label','朗读 '+th);
 listen.onclick=()=>speak(th,false,listen,-1,entities);
 line.append(desc,listen);return line;
}
function tryOne(th){setText(th);direction(true);run();}
[['ได้สิ','当然可以呀','สิ'],['ก็ได้','也行吧，可能带点勉强',''],['ได้เหรอ','真的可以吗？','เหรอ']].forEach(([t,z,p])=>$('examples').append(example(t,z,()=>tryOne(t),p)));
const categories=groups.concat(['地名','景点','节日','文化']);
$('search').oninput=()=>{silence();book();};
function book(){
 $('groups').textContent='';$('phraseList').textContent='';
 const q=$('search').value.trim().toLowerCase();
 categories.forEach((name,i)=>{const b=node('button',name,!q&&i===group?'active':'');b.onclick=()=>{silence();group=i;$('search').value='';book();};$('groups').append(b);});
 for(const p of places.filter(p=>q?p.zh.concat(p.names).some(t=>t.toLowerCase().includes(q)):p.kind===categories[group])){
   $('phraseList').append(example(p.th,p.cn,()=>tryOne(p.th)));
 }
 if(q){
  const matches=browseNames.filter(p=>p.zh.concat(p.names,p.roman||'').some(t=>t.toLowerCase().includes(q)));
  for(const p of matches.slice(0,50))$('phraseList').append(example(p.th,p.cn,()=>tryOne(p.th)));
  if(matches.length>50)$('phraseList').append(node('small','匹配地点较多，可继续输入以缩小范围。'));
 }
 for(const phrase of phrases.filter(p=>q?p.zh.concat(p.th).some(t=>t.toLowerCase().includes(q)):p.group===group)){
   const t=phrase.th[0];$('phraseList').append(example(t,phrase.zh[0],()=>tryOne(t)));
 }
}
function historyPage(){
 $$('#filters button').forEach((b,i)=>{b.classList.toggle('active',filter===i);b.onclick=()=>{silence();filter=i;historyPage();};});
 const items=filter?stars:recent;$('records').textContent='';
 show('clear',items.length>0);$('clear').textContent=filter?'清空收藏':'清空记录';
 if(!items.length)$('records').append(node('p',filter?'点译文旁的星标，收藏想练习的句子。':historyOn?'翻译过的句子会保存在这里。':'记录已关闭，可在设置中开启。','empty'));
 for(const r of items){
  $('records').append(example(r.th,r.thai?r.translation:r.text,()=>{setText(r.text);if(!r.thai){reg=r.reg||0;style=r.style||0;}direction(r.thai);current=r;renderResult();},'',true,r.entities));
 }
}
function nav(n){
 if(request&&request.line){resetLineRequest();lineActions();}
 silence();tab=n;
 ['home','book','history'].forEach((id,i)=>show(id,i===n));
 $$('nav button').forEach((b,i)=>b.classList.toggle('selected',i===n));
 if(n===1){$('search').value='';book();}if(n===2)historyPage();
 window.scrollTo(0,0);
}
function goBack(){
 if(!$('shade').hidden){closeSheet();return true;}
 if(active||!$('mini').hidden){silence();return true;}
 const expanded=$('comparison').querySelector('.unfolded');
 if(current&&tab===0&&expanded&&!$('answer').hidden){pairedStudy(readAt,false);return true;}
 if(scanning)return scanBack();
 if(tab!==0){nav(0);return true;}
 return false;
}
$('erase').onclick=()=>{setText('');direction(true);source.focus();};
source.oninput=change;context.oninput=reset;
$('plus').onclick=()=>{const on=$('above').hidden;above(on);if(on)context.focus();else reset();};
$('paste').onclick=()=>native?native.paste():source.focus();
$('translate').onclick=()=>run(isNetwork(engineMode),engineMode);
$('online').onclick=()=>run(!isNetwork(engineMode));
$('retryLocal').onclick=()=>run(false,'local','',true);
for(const x of ['swap','left','right'])$(x).onclick=flip;
$('normal').onclick=()=>current&&speak(readSelection(),false,$('normal'));
$('read').onclick=()=>speak(source.value,false,$('read'));
$('slow').onclick=()=>current&&speak(readSelection(),true,$('slow'));
$('star').onclick=toggleStar;$('copy').onclick=()=>{if(current&&native)native.copy(current.translation);};
$('clear').onclick=()=>{sheet(filter?'清空所有收藏？':'清空最近记录？');info(filter?'最近记录会保留。':'已收藏的句子会保留。');action('确认清空','无法恢复',()=>{if(filter)stars=[];else recent=[];persist();historyPage();},'danger');};
$('gear').onclick=settings;$('mode').onclick=chooseEngine;$('style').onclick=chooseStyle;
$('dismiss').onclick=closeSheet;$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet();};
$('all').onclick=()=>{group=4;nav(1);};
$$('nav button').forEach((b,i)=>b.onclick=()=>nav(i));
direction(true);
showEngine();
