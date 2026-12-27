const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const script=fs.readFileSync('assets/chat.js','utf8');
const {match,phrases,styleThai,explain}=vm.runInNewContext(script+';({match,phrases,styleThai,explain})');
for(const [s,ctx,want] of [
 ['ไม่เป็นไรค่ะ','谢谢你','不客气'],['ไม่เป็นไรครับ','ขอโทษ','没关系'],
 ['ไม่เป็นไรนะ','需要我帮你吗？','不用了，谢谢'],['คิดถึงนะ','','想你啦'],
 ['ได้สิ','','当然可以呀'],['ได้เหรอ','','真的可以吗'],['ก็ได้','','也行吧'],
 ['ก็ได้','一定要去','那好吧'],['คิดถึงนะครับ','','想你啦'],
 ['กินข้าวยังคะ','','吃饭了吗'],['55555','','哈哈哈'],
 ['คิดถึงน้าาา','','想你啦'],['คิดถึงนะ555','','想你啦，哈哈哈']
]){
 const info=match(s,true,ctx);
 assert.equal(info?.translation,want,s);
 if(ctx)assert.ok(info.used);
}
assert.equal(match('我想你',false).translation,'คิดถึงนะ');
assert.equal(styleThai('กินข้าวหรือยัง',2,'吃饭了吗'),'กินข้าวหรือยังคะ');
assert.equal(styleThai('ขอบคุณ',2,'谢谢'),'ขอบคุณค่ะ');
assert.equal(styleThai('ขอบคุณ',1,'谢谢'),'ขอบคุณครับ');
for(const entry of phrases){
 for(const th of entry.th)assert.ok(match(th,true),th);
 for(const zh of entry.zh)assert.ok(match(zh,false),zh);
}
console.log(phrases.length+' phrases; chat assertions passed.');
assert.equal(match('我想你🥺',false).translation,'คิดถึงนะ 🥺');
assert.equal(match('คิดถึงนะ🥺',true).translation,'想你啦 🥺');
assert.equal(styleThai('คิดถึงนะ 🥺',2,'我想你🥺'),'คิดถึงนะคะ 🥺');
assert.equal(styleThai('ว่างไหมครับ',2,'明天有空吗'),'ว่างไหมคะ');
