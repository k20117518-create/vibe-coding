'use strict';
// The bubble and quick tile keep the original viewport. Gallery and share still use
// the scrollable image viewer, including for screenshots taller than the phone.
const instant=scanning&&native.instant&&native.instant();
let dockLow=false;
function positionDock(low){
 dockLow=low;
 $('scanDock').classList.toggle('low',low&&$('scanSheet').hidden);
 $('moveDock').setAttribute('aria-label',low?'移到顶部':'移到底部');
}
function instantControls(){
 document.documentElement.classList.add('instant');
 const bar=$('scanControls');
 bar.prepend($('scanExit'),$('scanMode'),$('unitMode'),$('multi'),$('allLines'));
 if(tapMode){
   $('scanDock').classList.add('withBall');
   const head=node('div','','ballHead');
   head.append($('scanExit'),$('scanMode'),$('stopBall'));
   $('scanDock').prepend(head);
   label($('scanExit'),'back','返回');
   $('scanExit').setAttribute('aria-label','返回原应用，保留悬浮球');
   show('stopBall',true);
   $('stopBall').onclick=()=>{autoTap=false;reset();native.stopBubble();};
 }
 $('scanDock').append($('scanStatus'),$('combine'));
 $('moveDock').onclick=()=>positionDock(!dockLow);
 positionDock(false);
 show('scanDock',true);
}
function syncDock(){
 if(!instant)return;
 const open=!$('scanSheet').hidden;
 const direct=open&&tapResult;
 if($('scanDock').classList.contains('direct')!==direct){
   $('scanDock').classList.toggle('direct',direct);
   if(!tapMode)label($('scanExit'),'close',direct?'返回':'');
   if(direct)$('scanHide').textContent='手选';
   else label($('scanHide'),'close');
   $('scanHide').setAttribute('aria-label',direct?'收起译文，手动选段':'收起译文');
 }
 $('scanDock').classList.toggle('low',!open&&dockLow);
 $('scanDock').classList.toggle('reading',open);
 show('moveDock',!open);
 show('scanStatus',!open&&!lineBoxes.length);
}
function usableBubble(mode){
 return mode==='pick'||mode==='lite'||mode==='local'&&hasLocal||isNetwork(mode)&&configured(mode);
}
function bubbleName(mode){
 return mode==='pick'?'高亮后手选':mode==='lite'&&!hasLite?'本机查常用句':engines[mode].split(' · ')[0]+' · 全屏';
}
function refreshBubble(){
 if(scanning)return;
 const live=native&&native.bubbleMode?native.bubbleMode():'';
 // Remember only a session that has actually received Android's permission.
 if(live)localStorage.ballPreset=live;
 const mode=live||(usableBubble(localStorage.ballPreset)?localStorage.ballPreset:'');
 $('ballBox').classList.toggle('running',!!live);
 $('ballToggle').setAttribute('aria-pressed',String(!!live));
 $('ballLabel').textContent=live?'悬浮球已开':'开启悬浮球';
 $('ballDesc').textContent=mode?bubbleName(mode):'点此设置并开启';
 if($('sheet').classList.contains('ballSetup')&&!$('shade').hidden&&
    $('sheet').dataset.session!==live)bubbleSetup();
}
$('ballToggle').onclick=()=>{
 silence();
 if(!native||!native.bubbleMode)return toast('请在安卓应用中使用');
 // Keep the one-tap shortcut once a mode has been explicitly enabled.
 const mode=localStorage.ballPreset;
 if(!native.bubbleMode()&&usableBubble(mode))return native.startBubble(mode);
 bubbleSetup();
};
$('ballOptions').onclick=()=>{silence();bubbleSetup();};
refreshBubble();
function bubbleSetup(){
 if(!native||!native.bubbleMode)return toast('请在安卓应用中使用');
 const current=native.bubbleMode(),services=['deepseek','doubao'].filter(configured);
 let selected=usableBubble(current)?current:usableBubble(localStorage.ballPreset)?localStorage.ballPreset:preferredLocal();
 sheet(current?'管理悬浮球':'悬浮球翻译');
 const panel=$('sheet'),options=$('options'),confirm=$('ballConfirm');
 panel.classList.add('ballSetup');panel.dataset.session=current;
 options.scrollTop=panel.scrollTop=0;
 const help=node('div','','ballIntro');
 help.append(icon('scan'),node('span',current?'点球扫屏，点「返回」继续浏览。点「关闭悬浮球」会停止共享。':
   native.canOverlay&&!native.canOverlay()?'开启后，先在系统设置里允许「泰听」显示悬浮窗，再返回确认屏幕共享。':'确认系统共享后，切回微信即可点球翻译。只在点球时取一帧。'));
 options.append(help,node('h3','点球后怎么翻译','modeTitle'));
 const modes=node('div','','ballModes');
 modes.setAttribute('role','group');modes.setAttribute('aria-label','悬浮球翻译方式');options.append(modes);
 const choice=(key,title,desc)=>{
   const row=node('button','','ballChoice');
   row.dataset.mode=key;
   const copy=node('span');
   copy.append(node('b',title),node('small',desc));
   row.append(node('span','','radioMark'),copy);
   row.onclick=()=>{selected=key;update();};
   modes.append(row);
 };
 if(hasLocal)choice('local','混元 · 本机译全屏','离线翻译，文字留在手机上');
 choice('lite',hasLite?'轻量离线 · 译全屏':'本机查常用句','只在手机上处理'+(hasLite?'，占用内存较少':'，支持常用句和专名'));
 choice('pick','先高亮再手选','点选一段或下滑连选，只翻选中的内容');
 for(const k of services)choice(k,engines[k].split(' · ')[0]+' · 联网译全屏','将屏幕中的全部泰文发送给所选平台');
 if(!services.length&&!hasLite){
   info('需要联网翻译新句子时，可先配置以下任一服务。');
   action('设置 DeepSeek','API 密钥',()=>keySettings('deepseek',false));
   action('设置豆包','火山方舟密钥',()=>keySettings('doubao',false));
 }
 if(current)action('关闭悬浮球','停止屏幕共享',()=>native.stopBubble(),'danger');
 const update=()=>{
   for(const row of modes.children)row.setAttribute('aria-pressed',String(row.dataset.mode===selected));
   const cloud=isNetwork(selected);
   $('ballSummary').classList.toggle('cloud',cloud);
   $('ballSummary').textContent=cloud?'每次点球将全部泰文和匹配专名发送给 '+engines[selected].split(' · ')[0]+'，图片不上传，可能收费。':
     '已选 · '+bubbleName(selected);
   label(confirm,'scan',current?(current===selected?'完成':'保存翻译方式'):'开启悬浮球');
 };
 confirm.onclick=()=>{
   if(!usableBubble(selected))return bubbleSetup();
   closeSheet();
   if(selected!==current)native.startBubble(selected);
 };
 update();
}
function scanMenu(){
 silence();sheet('扫屏与图片翻译');
 $('sheet').scrollTop=0;
 if(native&&native.bubbleMode){
    const mode=native.bubbleMode();
    const text=mode==='pick'?'手选点译':mode==='lite'&&!hasLite?'本机查常用句':mode?engines[mode].split(' · ')[0]+' · 译全屏':'点球即译';
    action(mode?'悬浮球已开启':'开启悬浮球',text+'  ›',bubbleSetup,'bubbleEntry');
    $('options').lastElementChild.prepend(node('span','ก','bubbleMark'));
    if(mode){
       info('拖动靠边，点一下扫屏。点上方按钮可切换方式，点球后可关闭悬浮球并停止共享。');
       action('关闭悬浮球','结束屏幕共享',()=>native.stopBubble(),'danger');
       if(native.needsNotification&&native.needsNotification())
          action('显示常驻通知','可直接停止共享',()=>native.bubbleNotification());
    }else info('选好方式，点底部「开启悬浮球」。之后在微信里点球就能翻译。');
 }
 action('添加「泰听扫屏」','下拉快捷开关',()=>native&&native.addTile?native.addTile():toast('请在安卓应用中使用'));
 action('从相册选择截图','本机识别',()=>native&&native.scanPhoto?native.scanPhoto():toast('请在安卓应用中使用'));
 info('也可以把截图分享给「泰听识图」。点高亮选整段，上下拖动连续选择。点工具条的 × 回到原应用。');
 info('未开悬浮球时，快捷开关只取一帧就结束共享。图片和扫屏译文不存入记录，受保护的页面可能无法读取。');
}
$('scanEntry').onclick=scanMenu;
let scanEngine=localStorage.scanEngine;
if(!['local','lite','doubao','deepseek'].includes(scanEngine)||(scanEngine==='local'&&!hasLocal)||
   (isNetwork(scanEngine)&&!configured(scanEngine)))scanEngine=preferredLocal();
// Only a live, explicitly configured ball tap can authorize automatic translation.
// The normal scan preference never opts the whole screen into a network request.
const tapMode=instant&&native.tapMode?native.tapMode():'';
let autoTap=['lite','local','deepseek','doubao'].includes(tapMode);
if(autoTap){
 if(isNetwork(tapMode)&&!configured(tapMode)||tapMode==='local'&&!hasLocal){
    autoTap=false;scanEngine=preferredLocal();
 }else scanEngine=tapMode;
}
let tapResult=false;
let lineBoxes=[],picked=new Set(),multi=false,zoomed=false;
function scanLabel(){
 label($('scanMode'),isNetwork(scanEngine)?'magic':'chip',engines[scanEngine].split(' · ')[0]);
 $('scanNote').textContent=isNetwork(scanEngine)?'仅所选文字发送给 '+engines[scanEngine].split(' · ')[0]+'，图片不上传':hasLite?'本机识别 · 图片不上传，不存入记录':'精简版 · 翻译生句请点顶部「本机词库」选 AI';
 $('scanConfirm').textContent=isNetwork(scanEngine)?'用 '+engines[scanEngine].split(' · ')[0]+' 翻译':'确认翻译';
}
function scanChoose(engine){
 if(isNetwork(engine)&&!configured(engine))return keySettings(engine,true);
 scanEngine=engine;localStorage.scanEngine=engine;scanLabel();
 const manual=tapMode&&tapMode!=='pick'&&engine!==tapMode;
 if(manual&&native.manualNext)native.manualNext();
 if(!$('scanSheet').hidden){
    reset();show('scanActions',false);show('scanProgress',false);
    show('scanOriginal',$('scanInput').hidden);show('scanConfirm',true);
 }
 toast('已切换到'+engines[engine]+(manual?'，下次点球先手选':'，点选泰文即可翻译'));
}
function scanPreferences(){
 autoTap=false;silence();sheet('扫屏点译方式');
 if(tapMode&&tapMode!=='pick')info('切换翻译方式后，悬浮球会改为先高亮再手选。可在首页「扫屏」中重新选择点球译全屏。');
 info('识别图片始终在本机完成。选择联网点译后，点单行、确认校对或合译时，只发送选中文字和匹配的专名给所选平台，长文会分次请求，可能收费。');
 const choice=(k,title,subtitle)=>action(title,scanEngine===k?'✓ 当前使用':subtitle,()=>scanChoose(k),scanEngine===k?'chosen':'');
 if(hasLocal)choice('local','混元 · 本机','离线大模型');
 choice('lite',engines.lite,hasLite?'省内存':'仅常用句和专名');
 for(const k of ['deepseek','doubao'])choice(k,engines[k].split(' · ')[0]+' 联网点译',configured(k)?'启用点译':'设置密钥并启用');
 if(instant)action(zoomed?'恢复画面大小':'放大画面',zoomed?'100%':'175%',()=>$('magnify').click());
 info('这里的设置只影响扫屏和识图。应用会记住选择，可随时切回本机。');
}
let byLine=false,drag=null,scrollFrame=0;
let scanWidth=1,scanHeight=1,regions=[];
function drawSelection(){
 const layer=$('outlines');
 regions=selectionRects(lineBoxes,picked,byLine);
 const elements=document.createDocumentFragment();
 for(const r of regions){
   const frame=node('div','',r.active?'outline chosen':'outline');
   Object.assign(frame.style,{left:r.x/scanWidth*100+'%',top:r.y/scanHeight*100+'%',
      width:(r.right-r.x)/scanWidth*100+'%',height:(r.bottom-r.y)/scanHeight*100+'%'});
   elements.append(frame);
 }
 layer.textContent='';layer.append(elements);
}
function scanTip(){
 drawSelection();syncDock();
 $('scanStatus').textContent=!lineBoxes.length?'未找到可辨认的泰文':multi?'已选 '+picked.size+' / '+lineBoxes.length+' 行':
   !byLine?'点整段 · 下滑连选':'点单行 · 下滑连选';
 $('unitMode').textContent=byLine?'单行':'整段';
 $('unitMode').setAttribute('aria-label',byLine?'切换为点选整段':'切换为点选单行');
 show('unitMode',!multi&&!!lineBoxes.length);
 $('multi').textContent=multi?'取消':'多选';
 $('allLines').textContent=multi&&picked.size===lineBoxes.length?'清空':'全文';
 show('combine',multi&&!(drag&&drag.moved));
 $('combine').disabled=!picked.size;
 const first=lineBoxes[picked.values().next().value];
 const whole=!byLine&&first&&picked.size>1&&lineBoxes.every((b,i)=>picked.has(i)===(b.group===first.group));
 const provider=isNetwork(scanEngine)?engines[scanEngine].split(' · ')[0]+' ':'';
 $('combine').textContent=picked.size?provider+'翻译'+(whole?'整段':' '+picked.size+' 行')+' · '+selectedText().length+' 字':'在高亮处下滑，或点选多行';
 lineBoxes.forEach((l,i)=>{
   const state=String(picked.has(i));
   if(l.el.getAttribute('aria-pressed')!==state)l.el.setAttribute('aria-pressed',state);
 });
}
function scanPreview({width,height,viewport}){
 const p=$('picture');
 p.style.paddingTop=100*height/width+'%';
 if(instant&&viewport){
   const v=viewport;
   p.style.width=v.displayW*100/v.w+'%';
   p.style.paddingTop=v.displayH*100/v.w+'%';
   p.style.marginLeft=-v.x*100/v.w+'%';
   p.style.marginTop=-v.y*100/v.w+'%';
 }
 $('snapshot').src='screen.jpg';
}
function pickLine(i){
 if(multi){
   if(picked.has(i))picked.delete(i);else picked.add(i);
   return scanTip();
 }
 picked=new Set();
 lineBoxes.forEach((b,k)=>{
   if(i===k||(!byLine&&b.group===lineBoxes[i].group))picked.add(k);
 });
 // Explicitly review any inferred multi-line scope before sending it online.
 if(isNetwork(scanEngine)&&picked.size>1){
   if(!$('scanSheet').hidden)hideSelection();
   multi=true;scanTip();return;
 }
 scanTip();translateSelection();
}
function dragRange(){
 const d=drag,rect=$('boxes').getBoundingClientRect();
 const x=(d.x-rect.left)*d.width/rect.width,y=(d.y-rect.top)*d.height/rect.height;
 let end=d.start,distance=Infinity;
 lineBoxes.forEach((b,i)=>{
   const dy=Math.abs(y-b.y-b.h/2);
   const dx=Math.max(b.x-x,x-b.x-b.w,0);
   const score=dy+Math.min(dx*.14,b.h*.45);
   if(score<distance){distance=score;end=i;}
 });
 if(end===d.end)return;
 d.end=end;picked=new Set(d.base);
 for(let i=Math.min(d.start,end);i<=Math.max(d.start,end);i++)picked.add(i);
 scanTip();
}
function autoPan(){
 if(!drag||!drag.moved)return;
 const pane=$('picturePane'),r=pane.getBoundingClientRect();
 const dy=drag.y<r.top+38?drag.y-r.top-38:Math.max(0,drag.y-r.bottom+38);
 if(dy){
   pane.scrollTop+=Math.sign(dy)*Math.min(15,Math.ceil(Math.abs(dy)/4));
   dragRange();
 }
 scrollFrame=requestAnimationFrame(autoPan);
}
function bindLine(b,i,width,height){
 let swiped=false;
 b.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||drag)return;
   swiped=false;
   drag={id:e.pointerId,start:i,width,height,x:e.clientX,y:e.clientY,base:multi?new Set(picked):new Set(),original:picked,wasMulti:multi};
   b.setPointerCapture(e.pointerId);
 };
 b.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved){
     if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
     swiped=drag.moved=true;
     if(!$('scanSheet').hidden)hideSelection();
     multi=true;
     scrollFrame=requestAnimationFrame(autoPan);
   }
   drag.x=e.clientX;drag.y=e.clientY;dragRange();
 };
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   cancelAnimationFrame(scrollFrame);
   if(drag.moved&&e.type==='pointerup'){
     drag.x=e.clientX;drag.y=e.clientY;dragRange();
   }else if(drag.moved){picked=drag.wasMulti?drag.original:new Set();multi=drag.wasMulti;}
   drag=null;
   if(swiped)scanTip();
 };
 b.onclick=e=>{if(!swiped||!e.detail)pickLine(i);};
 b.oncontextmenu=e=>e.preventDefault();
}
function showScreen(data){
 const {width,height,lines}=data;
 scanWidth=width;scanHeight=height;
 const area=$('boxes');
 area.onclick=e=>{
    if(e.target!==area||multi)return;
    const b=area.getBoundingClientRect();
    const x=(e.clientX-b.left)*width/b.width,y=(e.clientY-b.top)*height/b.height;
    const r=regions.find(r=>x>=r.x&&x<=r.right&&y>=r.y&&y<=r.bottom);
    if(r)pickLine(r.first);
 };
 area.textContent='';picked.clear();multi=false;
 if(!$('snapshot').getAttribute('src'))scanPreview(data);
 $('magnify').disabled=false;
 lineBoxes=readingOrder(lines,width);
 lineBoxes.forEach((l,i)=>{
    const b=node('button','','hotspot');
    b.setAttribute('aria-label','翻译 '+l.text);
    b.lang='th';
    Object.assign(b.style,{left:l.x/width*100+'%',top:l.y/height*100+'%',width:l.w/width*100+'%',height:l.h/height*100+'%'});
    bindLine(b,i,width,height);
    area.append(b);l.el=b;
 });
 show('multi',!!lineBoxes.length);show('allLines',!!lineBoxes.length);
 if(instant){
   const area=(from,to)=>lineBoxes.reduce((n,l)=>n+(l.y+l.h>=from&&l.y<to?l.w:0),0);
   positionDock(area(0,height*.18)>=area(height*.82,height));
 }
 scanTip();
 if(autoTap){
   autoTap=false;
   if(lineBoxes.length&&scanEngine===tapMode&&!document.hidden){
     tapResult=true;
     picked=new Set(lineBoxes.map((_,i)=>i));
     return translateSelection();
   }
 }
 if(!lineBoxes.length)$('scanNote').textContent='可放大原文后重试。受保护页面可能只显示黑屏。';
}
function selectedText(){return gatherLines(lineBoxes,picked);}
function centerPicked(){
 if(instant&&!zoomed)return;
 const item=lineBoxes.find((b,i)=>picked.has(i));
 if(!item)return;
 const pane=$('picturePane'),view=pane.getBoundingClientRect(),b=item.el.getBoundingClientRect();
 if(b.top<view.top+8||b.bottom>view.bottom-8)pane.scrollTop+=b.top-view.top-(view.height-b.height)/2;
 if(b.left<view.left||b.right>view.right)pane.scrollLeft+=b.left-view.left-(view.width-b.width)/2;
}
function expandScan(on){
 $('scanSheet').classList.toggle('expanded',on);
 $('expandScan').textContent=on?'半屏':'展开';
 $('expandScan').setAttribute('aria-expanded',String(on));
}
function translateSelection(value=selectedText()){
 const s=value.trim();
 if(!s)return toast('请先选中或输入泰文');
 if(!/[ก-๎]/.test(s))return toast('请核对要翻译的泰文');
 multi=false;scanTip();
 setText(s);direction(true);
 show('expandScan',s.length>90||(tapResult&&s.includes('\n')));
 expandScan(!instant&&s.length>320);
 $('scanOriginal').textContent=s;
 $('scanOriginal').scrollTop=0;
 $('scanSheet').querySelector('b').textContent=(s.length>90?'泰文':'选中的泰文')+' · '+s.length+' 字';
 $('scanEdit').classList.toggle('uncertain',Array.from(picked).some(i=>lineBoxes[i].score<.90));
 $('scanInput').value=s;$('scanInput').blur();
 $('scanEdit').textContent=$('scanEdit').classList.contains('uncertain')?'建议校对':'校对';
 show('scanEdit',true);show('scanOriginal',true);show('scanConfirm',false);show('scanInput',false);
 show('scanFoot',false);show('scanSheet',true);show('scanActions',false);show('scanProgress',false);
 $('scanSheet').scrollTop=0;syncDock();
 run(isNetwork(scanEngine),scanEngine);
 requestAnimationFrame(centerPicked);
}
function scanBusy(engine){
 show('scanProgress',true);
 $('scanProgress').textContent=engines[engine]+(batch?'翻译中，点此暂停':'翻译中，点此取消');
}
function scanFailure(){
 show('scanProgress',false);show('scanActions',true);
}
function scanResult(){
 show('scanProgress',false);show('scanActions',false);show('retryLocal',false);
 $('scanSheet').scrollTop=0;
 requestAnimationFrame(centerPicked);
}
function hideSelection(){
 reset();show('scanSheet',false);show('scanFoot',true);syncDock();
}
function closeSelection(){
 tapResult=false;hideSelection();
 picked.clear();multi=false;scanTip();
}
function scanBack(){
 if(tapResult&&!$('scanSheet').hidden&&$('scanInput').hidden)return false;
 if(!$('scanSheet').hidden&&$('scanSheet').classList.contains('expanded')){expandScan(false);return true;}
 if(multi||!$('scanSheet').hidden){closeSelection();return true;}
 return false;
}
if(scanning){
 document.body.classList.add('scanning');
 if(instant)instantControls();
 show('screenView',true);$('magnify').disabled=true;
 $('scanSheet').append($('batchPanel'),$('warning'),$('answer'));
 $('study').insertBefore($('normal').parentElement,inline);
 show('star',false);
 scanLabel();
 if(autoTap)$('scanStatus').textContent='正在识别全屏泰文…';
 $('scanMode').onclick=scanPreferences;
 $('scanSwitch').onclick=scanPreferences;
 $('expandScan').onclick=()=>expandScan(!$('scanSheet').classList.contains('expanded'));
 $('scanHide').onclick=closeSelection;
 $('scanExit').onclick=()=>{autoTap=false;reset();native.exitScan();};
 $('scanProgress').onclick=()=>{if(batch)return pauseBatch('已暂停，继续时从当前段开始。');reset();show('scanProgress',false);show('scanConfirm',true);};
 $('multi').onclick=()=>{
    if(multi)return closeSelection();
    hideSelection();multi=true;scanTip();
 };
 $('unitMode').onclick=()=>{closeSelection();byLine=!byLine;scanTip();};
 $('allLines').onclick=()=>{
    if(multi&&picked.size===lineBoxes.length){picked.clear();scanTip();return;}
    hideSelection();picked=new Set(lineBoxes.map((_,i)=>i));multi=true;scanTip();
    if(!isNetwork(scanEngine))translateSelection();
 };
 $('combine').onclick=()=>translateSelection();
 $('scanEdit').onclick=()=>{
    reset();show('scanActions',false);show('scanProgress',false);
    show('scanEdit',false);show('scanInput',true);show('scanOriginal',false);show('scanConfirm',true);
    $('scanInput').focus();
 };
 $('scanConfirm').onclick=()=>translateSelection($('scanInput').value);
 $('scanListen').onclick=()=>speak(source.value,false,$('scanListen'));
 $('magnify').onclick=()=>{
    const pane=$('picturePane'),top=(pane.scrollTop+pane.clientHeight/2)/Math.max(1,$('picture').offsetHeight);
    zoomed=!zoomed;
    if(instant){
       $('picture').style.width=(parseFloat($('picture').style.width)||100)*(zoomed?1.75:1/1.75)+'%';
       $('picturePane').classList.toggle('enlarged',zoomed);
    }else $('picture').style.width=zoomed?'175%':'100%';
    $('picture').style.paddingTop=parseFloat($('picture').style.paddingTop)*(zoomed?1.75:1/1.75)+'%';
    pane.scrollTop=top*$('picture').offsetHeight-pane.clientHeight/2;
    label($('magnify'),zoomed?'shrink':'zoom');$('magnify').setAttribute('aria-label',zoomed?'恢复大小':'放大画面');
    if(instant&&!zoomed)pane.scrollTop=pane.scrollLeft=0;
    centerPicked();
 };
}
