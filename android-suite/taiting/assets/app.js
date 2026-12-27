'use strict';
const $=id=>document.getElementById(id), $$=q=>Array.from(document.querySelectorAll(q));
const icons={
 chip:'M4 4h16v16H4z M9 9h6v6H9z M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3',
 gear:'M9 4l1-2h4l1 2 2 1 3 .2 2 3.6-1.8 2.1v2.3l1.8 2-2 3.7-3 .1-2 1-1 2h-4l-1-2-2-1-3-.1-2-3.7 1.8-2v-2.3L2 8.8l2-3.6L7 5z M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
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
let historyOn=localStorage.save!=='off';
function readList(key){
 const saved=JSON.parse(localStorage.getItem(key)||'[]');
 // Re-evaluate only deterministic corrections to old offline translations.
 // Keep cloud results, context-dependent phrases and saved metadata intact.
 for(const r of saved){
  if(!r.thai||r.engine!=='离线 AI')continue;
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
function warn(text){$('warning').textContent=text;show('warning',!!text);}
function persist(){localStorage.recent=JSON.stringify(recent);localStorage.stars=JSON.stringify(stars);}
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
 if(!native||!native.gloss||active||request||lookupWord||document.hidden)return;
 lookupTimer=setTimeout(()=>{
  if(active||request||reader.offsetHeight===0||document.hidden)return;
  const index=hints.findIndex(h=>!h.zh&&!h.checked);
  if(index<0)return;
  lookupWord=units[index].text;
  native.gloss(++lookupId,lookupWord);
 },350);
}
document.addEventListener('visibilitychange',()=>document.hidden?stopLookup():scheduleLookup());
function setHint(i){
 const b=cells[i],h=hints[i];
 const meaning=h.zh||'待确认';
 b.querySelector('.tokenZh').textContent=meaning;
 b.setAttribute('aria-label',['单独听 '+units[i].text,h.kind,meaning].filter(Boolean).join('，'));
}
function receiveGloss(id,value){
 if(id!==lookupId||!lookupWord)return;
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
 hints=units.map((_,i)=>wordHint(units,i));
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
 show('simpleVoice',units.some(w=>!w.phone));
 const estimated=hints.some(h=>h.source);
 $('glossHelp').textContent=estimated?'疑似专名按语境标注，≈ 为参考译名。':'≈ 表示离线单词试译，待确认的词请结合整句理解。';
 show('glossHelp',estimated||hints.some(h=>!h.zh));
 $('where').textContent='点词重听';
 $('rate').textContent=rate+'×';
 $('parts').scrollTop=0;
 scheduleLookup();
}
function markWord(i){
 if(!cells[i])return;
 cells.forEach((cell,k)=>{cell.classList.toggle('now',k===i);cell.classList.toggle('past',k<i);});
 const gloss=hints[i].zh;
 $('where').textContent=(i+1)+' / '+cells.length+(gloss?' · '+gloss:'');
 const box=$('parts'),pos=cells[i].getBoundingClientRect(),row=box.getBoundingClientRect();
 if(pos.top<row.top||pos.bottom>row.bottom)box.scrollTop+=pos.top-row.top-4;
 if(reader.parentElement===inline && (row.bottom>window.innerHeight-84||row.top<10))reader.scrollIntoView({block:'center'});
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
 if(reader.parentElement!==inline){inline.append(reader);show('mini',false);if(current)renderChips(current.th,inline,current.entities);}
}
function speak(text,practice,b,single=-1,entities=[]){
 const sameButton=active&&active.b===b;
 const inMini=single>=0?reader.parentElement===$('mini'):tab!==0||!current||current.th!==text;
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
 native.speak(voice,JSON.stringify(audioGroups(units,practice,single)),speed);
}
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
function closeSheet(){show('shade',false);}
function sheet(title){
 $('title').textContent=title;$('options').textContent='';show('shade',true);
}
function action(text,sub,cb,cls=''){
 const b=node('button',text,cls);b.append(node('small',sub));b.onclick=()=>{closeSheet();cb();};$('options').append(b);
}
function info(text){$('options').append(node('p',text));}
function chooseStyle(){
 sheet('我说泰语时的口吻');
 info('只影响中文译泰语。按说话人习惯选择，跟对方的性别无关。');
 styles.forEach((s,i)=>action(s,i===style?'✓':'',()=>{style=i;localStorage.style=i;direction(false);if(current)run(false);}));
}
function settings(){
 silence();sheet('设置');
 action('朗读速度','连续 '+rate+'× · 跟读 '+Math.min(rate,practiceRate)+'×',chooseRate);
 info('翻译和泰语朗读默认在手机上完成，无需登录、联网或安装额外语音包。');
 action('DeepSeek 联网精译',native&&native.configured()?'已设置 · 管理':'设置密钥',()=>native&&native.settings());
 info('仅点击「联网精译」时向 DeepSeek 发送本句、手填上文、口吻及匹配的中泰专名。密钥由系统加密保存，调用可能收费。离线翻译不使用密钥。');
 action('保留翻译记录',historyOn?'已开启':'已关闭',()=>{historyOn=!historyOn;localStorage.save=historyOn?'on':'off';settings();});
 info('最近 80 条保存在本机，不保存手填上文。关闭后不再新增，已有记录可在记录页清空。');
 action('模型与使用说明','泰听 1.3',about);
}
function about(){
 sheet('模型与使用说明');
 info('泰文下方显示常用词义。多义词请结合整句理解。「≈」是本机对单个词的试译，不能确定时显示「待确认」。');
 info('部分词义来自中文维基词典贡献者，经 Kaikki.org 和 Wiktextract 提取、筛选、简化，按 CC BY-SA 4.0 共享。来源和作者可在 zh.wiktionary.org 搜索对应泰文并查看历史。许可见 creativecommons.org/licenses/by-sa/4.0/。');
 info('离线版自动识别泰语专名。手机上的 CRF 模型根据前后文推测地名和节日，短答还会参考「加上文」中的地点或节日提问。推测可能出错，无法确认的名字保留泰文。联网精译也能按本次对话标注新专名。');
 info('泰国行政区资料来自 Thailand Geography JSON（MIT），中文地名参考 Wikidata（CC0）。本机识别模型使用自编聊天例句和地名训练，详见 APK 内 assets/GEO-NOTICE.txt。');
 info('按词组点读可单独练习。高亮按合成音长跟随播放，蓝牙设备可能有延迟。生僻词会切换到备用语音，数字、人名和混合语言仍可能读错。');
 info('翻译模型为 Meta NLLB-200 distilled 600M，使用 Xenova 的 ONNX 量化版，已精简词表。huggingface.co/Xenova/nllb-200-distilled-600M');
 info('主音色为 PyThaiNLP 的 MakHam Paradee Thai，使用 FastThaiG2P 词典及专名校音。许可详情见 APK 内 assets/THAI-NOTICE.txt。');
 info('备用语音基于 Meta MMS-TTS，VIZINTZOR 泰语女声 V2，tranhuyluyen 转换，另作权重量化。huggingface.co/tranhuyluyen/piper-voices-thai');
 info('NLLB 和备用 MMS 模型按 CC BY-NC 4.0 授权，限非商业使用。creativecommons.org/licenses/by-nc/4.0/ 。推理引擎为 Microsoft ONNX Runtime，MIT 许可，声明见 APK 内 assets/ONNX-*.txt。');
}
function direction(th){
 thai=th;
 $('left').textContent=th?'泰语':'中文';$('right').textContent=th?'中文':'泰语';
 $('left').classList.toggle('th',th);$('right').classList.toggle('th',!th);
 show('style',!th);$('style').textContent=['自然口吻','男性礼貌','女性礼貌'][style]+' ﹀';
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
 if(termsIn(t.trim(),false).some(h=>h.key===t.trim()))return false;
 const a=(t.match(/[ก-๙]/g)||[]).length,b=(t.match(/[\u3400-\u9fff]/g)||[]).length;
 return /^5{3,}$/.test(t.trim())||a>b?true:b>0?false:thai;
}
function idle(){request=null;label($('translate'),'arrow','翻译');$('online').disabled=false;scheduleLookup();}
function reset(){
 silence();stopLookup();if(request && native)native.cancel();job++;idle();warn('');current=null;
 show('starter',true);show('answer',false);show('more',false);
}
function change(){
 reset();direction(guess(source.value));resize();
}
function setText(s,clearContext=true){
 nav(0);closeSheet();if(clearContext)above(false);
 source.value=s.slice(0,360);change();if(s.length>360)warn('超过 360 字，请分段翻译。当前只填入前 360 字。');
}
function run(cloud=false){
 if(request){if(native)native.cancel();job++;idle();$('check').disabled=false;$('backText').textContent='';show('starter',!current);show('more',!!current);return;}
 const text=source.value.trim();
 if(!text){source.focus();return toast('先输入一句话');}
 if(cloud&&(!native||!native.configured()))return settings();
 silence();stopLookup();source.blur();context.blur();warn('');
 if(!cloud){show('answer',false);current=null;}
 show('starter',false);show('more',true);
 const hits=termsIn(text,thai);
 const kind=thai&&!hits.length&&previousQuestion(text,context.value);
 const payload={text,thai,style:styles[style],context:context.value.trim(),entities:kind?[{th:text,kind}]:[],
  glossary:hits.filter(h=>!h.item.source).map(h=>[h.item.cn,h.item.th])};
 job++;request=payload;
 if(!cloud){
   const info=match(text,thai,payload.context)||phraseWithTerms(text,thai,payload.entities);
   if(info&&info.special&&kind)info.used=true;
   if(info&&!info.special)payload.entities=[];
   if(info)return accept(info);
 }
 label($('translate'),'stop',cloud?'精译中 · 点此取消':'翻译中 · 点此取消');
 $('online').disabled=true;
 if(native)native.translate(job,JSON.stringify(payload),cloud);
 else receive('error',job,'离线模型在安卓安装包内，请在手机中试用。');
}
function accept(info){
 let {text,thai,context:ctx,entities=[]}=request;
 let translation=info.translation.trim();
 idle();
 if(!info.online){
   if(!thai && !(info.special && termsIn(text,false).some(h=>h.key===text)))translation=styleThai(translation,style,text);
   else if(thai && !info.known)translation=translation.replace(/,/g,'，').replace(/\?/g,'？').replace(/!/g,'！').replace(/\.$/,'。').replace(/([，。！？]) +/g,'$1');
 }
 const th=thai?text:translation;
 if(info.online)entities=cloudNames(th,info.entities);
 const estimated=termsIn(th,true,entities).some(h=>h.item.source);
 let aside='';
 if(!info.online && ctx)aside=info.used?'已结合上一句判断。':'本句离线翻译未采用上文，可用联网精译。';
 if(!info.known && !new RegExp(thai?'[\u3400-\u9fff]':'[ก-ฮ]').test(translation)){
   warn('没有得到可靠译文，请检查方向或使用联网精译。');return;
 }
 let tone=info.tone||explain(th,info);
 if(!info.known){
  const unmatched=missingTerms(termsIn(text,thai).filter(h=>!h.item.source),translation,thai);
  if(unmatched.length)aside+=' 译文可能遗漏专名，请核对「'+unmatched.map(h=>h.item.cn).join('、')+'」。';
 }
 if(!info.known){
   const checks=[];
   const cn=thai?translation:text;
   if(/(明天|明早|明晚)/.test(cn)!==/พรุ่งนี้|พรุ้งนี้/.test(th))checks.push('明天');
   if(/今天/.test(cn)!==/วันนี้/.test(th))checks.push('今天');
   if(/昨天/.test(cn)!==/เมื่อวาน/.test(th))checks.push('昨天');
   if(checks.length)aside+=' 时间信息可能有出入，请核对「'+checks.join('、')+'」。';
   if(/(?:不|没|别|勿)/.test(cn)!==/(?:ไม่|อย่า|มิได้|ห้าม)/.test(th))aside+=' 请核对句中的否定语气。';
 }
 current={text,thai,translation,th,tone,aside,entities,alt:info.alternative||'',engine:info.online?'DeepSeek':estimated?'离线 AI · 推测':info.special?'泰国专名':info.known?'常用表达':'离线 AI'};
 if(historyOn){recent=[Object.assign({},current,{aside:aside.replace('已结合上一句判断。','当时已参考上文。')}),...recent.filter(r=>!same(r,current))].slice(0,80);persist();}
 renderResult();
}
function checkThai(){
 if(!native || !current || request)return;
 const known=match(current.translation,true)||phraseWithTerms(current.translation,true);
 if(known){$('backText').textContent='常用意思 · '+known.translation;return;}
 stopLookup();job++;request={back:true};$('check').disabled=true;
 $('backText').textContent='正在离线回译…';
 native.translate(job,JSON.stringify({thai:true,text:current.translation}),false);
}
$('check').onclick=checkThai;
function renderResult(){
 const r=current;
 silence();renderChips(r.th,inline,r.entities);renderTerms(r);
 show('answer',true);show('starter',false);show('more',true);
 show('verify',!r.thai && r.translation.length<=360);$('check').disabled=false;
 $('backText').textContent='';$('lang').textContent=r.thai?'中文':'泰语';$('engine').textContent=r.engine;
 $('result').textContent=r.translation;$('result').lang=r.thai?'zh':'th';
 $('tone').textContent=r.tone;$('alt').textContent=r.alt?'另一种理解 · '+r.alt:'';
 show('toneBox',!!(r.tone||r.alt));
 $('aside').textContent=r.aside;$('star').classList.toggle('saved',starred(r));
 requestAnimationFrame(()=>{const y=$('normal').getBoundingClientRect().bottom-window.innerHeight+93;if(y>0)window.scrollBy(0,Math.max(80,y));});
}
function receive(type,id,data){
 if(type==='gloss')return receiveGloss(id,data);
 if(type==='input'||type==='paste'){setText(data,type==='input');if(type==='input'&&data.length<=360)run();return;}
 if(type==='key')return toast(data?'密钥已保存在本机':'密钥已移除');
 if(type==='notice')return toast(data);
 if(type==='stopped')return silence();
 if(id===voice && active){
  if(type==='word')markWord(data);
  if(type==='playing' && active.single<0)label(active.b,'stop',active.text?'停止播放':'');
  if(type==='voiceError')toast(data);
  if(type==='ended')finishSound();
 }
 if(id!==job||!request||(type!=='result'&&type!=='error'))return;
 if(request.back){
   $('check').disabled=false;idle();
   $('backText').textContent=type==='result'?'参考意思 · '+data.translation+'（回译也可能出错）':'这次无法回译，请稍后重试。';return;
 }
 if(request.original){
    const restored=type==='result'?restoreTerms(data.translation,request.hits,request.thai):null;
    return accept(restored?{translation:restored,recovered:true}:request.original);
 }
 if(type==='result'){
    if(!data.online){
     const hits=termsIn(request.text,request.thai);
     const masked=protectTerms(request.text,hits);
     if(masked && masked.length<=360 && missingTerms(hits,data.translation,request.thai).length){
       request.hits=hits;request.original=data;
       native.translate(++job,JSON.stringify({text:masked,thai:request.thai}),false);return;
     }
    }
    accept(data);
 }
 if(type==='error' && request.original)return accept(request.original);
 if(type==='error'){idle();warn(data);}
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
  $('records').append(example(r.th,r.thai?r.translation:r.text,()=>{setText(r.text);direction(r.thai);current=r;renderResult();},'',true,r.entities));
 }
}
function nav(n){
 silence();tab=n;
 ['home','book','history'].forEach((id,i)=>show(id,i===n));
 $$('nav button').forEach((b,i)=>b.classList.toggle('selected',i===n));
 if(n===1){$('search').value='';book();}if(n===2)historyPage();
 window.scrollTo(0,0);
}
function goBack(){
 if(!$('shade').hidden){closeSheet();return true;}
 if(active||!$('mini').hidden){silence();return true;}
 if(tab!==0){nav(0);return true;}
 return false;
}
$('erase').onclick=()=>{setText('');direction(true);source.focus();};
source.oninput=change;context.oninput=reset;
$('plus').onclick=()=>{const on=$('above').hidden;above(on);if(on)context.focus();else reset();};
$('paste').onclick=()=>native?native.paste():source.focus();
$('translate').onclick=()=>run();$('online').onclick=()=>run(true);
for(const x of ['swap','left','right'])$(x).onclick=flip;
$('normal').onclick=()=>current&&speak(current.th,false,$('normal'));
$('read').onclick=()=>speak(source.value,false,$('read'));
$('slow').onclick=()=>current&&speak(current.th,true,$('slow'));
$('star').onclick=toggleStar;$('copy').onclick=()=>{if(current&&native)native.copy(current.translation);};
$('clear').onclick=()=>{sheet(filter?'清空所有收藏？':'清空最近记录？');info(filter?'最近记录会保留。':'已收藏的句子会保留。');action('确认清空','无法恢复',()=>{if(filter)stars=[];else recent=[];persist();historyPage();},'danger');};
$('gear').onclick=settings;$('mode').onclick=settings;$('style').onclick=chooseStyle;
$('dismiss').onclick=closeSheet;$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet();};
$('all').onclick=()=>{group=4;nav(1);};
$$('nav button').forEach((b,i)=>b.onclick=()=>nav(i));
direction(true);
