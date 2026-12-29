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
const result=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s),tap=id=>q('[data-filter='+id+']').click();
 for(let i=0;i<300&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 const link=q('#apps a[href*="reader-sia.html"]');
 if(!link)throw Error('Missing Sia route');
 const card=link.closest('details'),id=card.querySelector('summary').dataset.app;
 card.open=true;
 const {downloads,sources}=await (await import('./sia-index.mjs')).siaIndex();
 const expected=sources.entries.find(e=>e.route.data.id===id).route.data.sha256;
 const blobs=new Map(),make=URL.createObjectURL.bind(URL);
 URL.createObjectURL=b=>{const url=make(b);blobs.set(url,b);return url};
 let saved;
 HTMLAnchorElement.prototype.click=function(){saved=blobs.get(this.href)};
 const url=location.href;
 await card.querySelector('button').onclick();
 if(!saved||location.href!==url)throw Error(card.innerText);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await saved.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
 const m=downloads.data.entries.find(e=>e.envelope.manifest.artifact.sha256===digest)?.envelope.manifest;
 if(digest!==expected||!m||m.artifact.bytes!==saved.size||localStorage.getItem('saved-release:'+m.project)!==String(m.sequence))throw Error('Download mismatch');
 tap('mine');
 if(q('#apps summary')?.dataset.app!==id||document.documentElement.scrollWidth>360)throw Error('My apps');
 return [m.project,saved.size,digest];
})()`);
console.log(result);
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
