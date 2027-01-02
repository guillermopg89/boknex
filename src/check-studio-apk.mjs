import {localStudio} from './local-studio.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
const server=localStudio().listen(0,'127.0.0.1');
await once(server,'listening');
server.unref();
import fs from 'node:fs';import {spawn} from 'node:child_process'; const profile=fs.mkdtempSync(join(tmpdir(),'boknex-check-'));
 const b=spawn(chrome,['--headless=new','--host-resolver-rules=MAP *.github.io ~NOTFOUND,MAP github.com ~NOTFOUND,MAP *.github.com ~NOTFOUND,MAP *.githubusercontent.com ~NOTFOUND','--disable-background-networking','--no-first-run','--remote-debugging-pipe','--user-data-dir='+profile+'/browser'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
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
const origin='http://127.0.0.1:'+server.address().port+'/boknex/';
async function check(path,expression){
 await rpc('Page.navigate',{url:origin+path});
 await new Promise(r=>setTimeout(r,2700));
 const response=await rpc('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(response.exceptionDetails)throw Error(path+' '+response.exceptionDetails.text);return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*','*sia.storage*','*sia.host*']});
const result=await check('portal/publish.html',`(async()=>{
 const g=id=>document.getElementById(id);
 const apk=await (await fetch('../android/Boknex-1.0.24.apk')).blob();
 const choose=(file,drop=false)=>{
  const d=new DataTransfer();d.items.add(file);
  if(drop)g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:d,cancelable:true}));
  else{g('file').files=d.files;g('file').onchange()}
 };
 const wait=async()=>{for(let i=0;i<60&&g('continueFile').disabled;i++)await new Promise(r=>setTimeout(r,50))};
 choose(new File([apk],'renamed.apk'),true);await wait();
 if(g('version').value!=='1.0.24'||g('project').value!=='app-boknex-android'||g('apkMeta').hidden||!g('apkStatus').textContent.includes('not verified'))throw Error('APK preview');
 if(!g('consent').checked&&g('publish').disabled&&g('identity').hidden&&g('review').hidden&&g('byLink').checked){}else throw Error('publish consent changed');
 g('releaseEdit').open=true;g('version').value='2.0.0';g('version').dispatchEvent(new Event('input'));
 g('lang').click();
 if(g('version').value!=='2.0.0'||!g('apkStatus').textContent.includes('sin verificar'))throw Error('edit/language');
 choose(new File(['broken'],'other-3.1.9.apk'));await wait();
 if(g('version').value!=='3.1.9'||g('apkIcon').hasAttribute('src')||!g('releaseEdit').open||g('continueFile').disabled)throw Error('manual fallback');
 choose(new File([apk],'first.apk'));choose(new File(['other'],'second-2.0.0.zip'));await new Promise(r=>setTimeout(r,300));
 if(g('version').value!=='2.0.0'||!g('apkMeta').hidden)throw Error('stale preview');
 if(document.documentElement.scrollWidth>360)throw Error('width');
 return 'APK drop+manifest+manual edits+language+fallback+selection race; unsigned consent unchanged; 360px';
})()`);console.log(result);
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
