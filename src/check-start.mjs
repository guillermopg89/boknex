import {release} from '../docs/android/release.mjs';
import {portablePackage} from '../docs/portal/portable.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

import fs from 'node:fs';
import {spawn} from 'node:child_process';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');

const profile=fs.mkdtempSync(join(tmpdir(),'boknex-check-'));
 const b=spawn(chrome,['--headless=new','--host-resolver-rules='+(process.argv[2]?'':'MAP *.github.io ~NOTFOUND,')+'MAP github.com ~NOTFOUND,MAP *.github.com ~NOTFOUND,MAP *.githubusercontent.com ~NOTFOUND','--disable-background-networking','--no-first-run','--remote-debugging-pipe','--user-data-dir='+profile+'/browser'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
 let seq=0,buf='',sessionId;const callbacks=new Map();
 function rpc(method,params={}){return new Promise((ok,fail)=>{callbacks.set(++seq,m=>m.error?fail(Error(method)):ok(m.result));b.stdio[3].write(JSON.stringify({id:seq,method,params,sessionId})+'\0')})}
 b.stdio[4].on('data',d=>{buf+=d;while(buf.includes('\0')){let i=buf.indexOf('\0'),m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);callbacks.get(m.id)?.(m);callbacks.delete(m.id)}});
 const exit=new Promise(resolve=>b.on('exit',()=>{for(const cb of callbacks.values())cb({error:true});resolve()}));
 const timer=setTimeout(()=>b.kill(),240000);
 try{
 const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
 sessionId=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await rpc('Runtime.enable');
await rpc('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
await rpc('Network.enable');
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*']});
await rpc('Page.navigate',{url:new URL('../docs/Boknex-Start.html',import.meta.url).href});
await new Promise(r=>setTimeout(r,1400));
async function run(id){
 const response=await rpc('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
  const g=id=>document.getElementById(id);
  if(!g('apk').onclick)throw Error('Missing script');
  if(document.documentElement.scrollWidth>360)throw Error('Layout');
  const create=URL.createObjectURL;let blob,name;
  URL.createObjectURL=b=>{if(!b.type)blob=b;return create(b)};
  HTMLAnchorElement.prototype.click=function(){name=this.download};
  try{
   await g('${id}').onclick();
   return [name,blob&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join(''),g('status').textContent];
  }finally{URL.createObjectURL=create}
 })()`});
 if(response.exceptionDetails)throw Error(response.result.description);
 return response.result.value;
}
for(const [id,pkg] of [['apk',release],['zip',portablePackage]]){
 const [name,hash,message]=await run(id);
 console.log(name,hash,message);
 if(name!==pkg.envelope.manifest.artifact.name||hash!==pkg.envelope.manifest.artifact.sha256)throw Error('Download mismatch');
}
await rpc('Network.setBlockedURLs',{urls:['*sia.storage*','*sia.host*','*github*']});
await rpc('Runtime.evaluate',{expression:"document.getElementById('lang').click()"});
const [name,hash,message]=await run('apk');
if(name||hash||!message.includes('No se pudo verificar'))throw Error('Unverified download');
console.log('Blocked Sia, no file offered');
}finally{clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
