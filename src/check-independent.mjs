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
 if(response.exceptionDetails)throw Error(path+' '+(response.exceptionDetails.exception?.description??response.result.description??response.exceptionDetails.text));return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*']});
const catalog=await check('catalogo/',`(async()=>{
 const net=await import('./network.mjs');
 const totals=await net.snapshot();
 const {demoId}=await import('./reader-route.mjs');
 const {listings}=await (await import('./sia-index.mjs')).siaIndex();
 const expected=(await import('./beta.mjs')).withBeta(listings.data.apps).map(app=>app.id).filter(id=>id!==demoId).sort();
 for(let i=0;i<300&&document.querySelector('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 const shown=[...document.querySelectorAll('#apps summary[data-app]')].map(row=>row.dataset.app).sort();
 if(!expected.length||JSON.stringify(shown)!==JSON.stringify(expected))throw Error('Catalog mismatch '+JSON.stringify({shown,expected}));
 return {...totals,visibleApps:shown.length};
})()`);
const studio=await check('portal/publish.html',`!!document.getElementById('dropZone')`);
if(!studio||!catalog.objects)throw Error('Missing catalog or Studio');
let count=0,stats;
for(const app of ['guillermopg89/boknex','guillermopg89/bobak-pro-releases']){
 stats=await check('catalogo/reader-sia.html?app='+encodeURIComponent(app),`(async()=>{
 const button=document.getElementById('get');
 for(let i=0;i<300&&!button.onclick;i++)await new Promise(r=>setTimeout(r,150));
 if(!button.onclick)throw Error('No Sia route');
 HTMLAnchorElement.prototype.click=function(){};
 await button.onclick();
 return (await import('./activity.mjs')).activity(localStorage);
 })()`);
 if(stats.verified!==++count)throw Error('Download not verified: '+app);
}
if(stats.received+stats.reused!==catalog.bytes)throw Error('Totals differ');
const panel=await check('catalogo/network.html',`document.getElementById('localStats').textContent`);
if(!panel.startsWith(stats.verified+' ')||!panel.includes(stats.received.toLocaleString('en')))throw Error('Incorrect local totals');
console.log(JSON.stringify({panel,checkedAt:new Date().toISOString(),scope:'isolated-local-browser',githubBlocked:true,studio,catalog,stats,externalAdoption:false}));
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
