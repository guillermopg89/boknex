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
 if(response.exceptionDetails)throw Error(path+' '+response.result.description);return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*']});
const flow=await check('portal/publish.html',`(async()=>{
 const g=id=>document.getElementById(id), d=new DataTransfer();
 d.items.add(new File(['hello'],'Mi Aplicación 1.2.3.apk'));
 g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:d}));
 g('continueFile').click();
 if(!g('first').open||g('returning').open||g('identity').hidden)throw Error('first step');
 HTMLAnchorElement.prototype.click=function(){window.lastName=this.download};
 g('pass').value='short';await g('create').onclick();
 if(!g('backup').hidden||!g('notice').textContent)throw Error('weak password');
 g('pass').value=crypto.randomUUID();await g('create').onclick();
 if(g('backup').hidden||g('pass').value||!g('nextAccess').disabled||window.lastName!=='boknex-access.boknex')throw Error('backup '+g('notice').textContent);
 g('lang').click();
 g('saved').click();
 if(g('nextAccess').disabled||document.documentElement.scrollWidth>360)throw Error('confirm or width');
 const result={version:g('version').value,backup:window.lastName,language:document.documentElement.lang};
 await g('nextAccess').onclick();
 result.approval=!g('approval').hidden&&new URL(g('approve').href).origin==='https://sia.storage';
 result.status=g('notice').textContent;
 return result;
})()`);
console.log(flow);
if(!flow.approval)throw Error('Approval not reached');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
