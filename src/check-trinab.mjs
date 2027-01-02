import {localStudio} from './local-studio.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
import {createServer} from 'node:http';
const studio=localStudio();
const server=createServer((req,res)=>{
 if(req.url.split('?')[0]==='/boknex/trinab.html'){res.setHeader('content-type','text/html');return res.end(fs.readFileSync('docs/trinab.html'))}
 studio.emit('request',req,res);
}).listen(0,'127.0.0.1');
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
const snap=async name=>{
 const {data}=await rpc('Page.captureScreenshot',{format:'webp',quality:90});
 if(process.argv.includes('--capture'))fs.writeFileSync('docs/'+name+'.webp',Buffer.from(data,'base64'));
};
const trial=await check('portal/publish.html?try',`(async()=>{await document.getElementById('sample').onclick();return document.getElementById('trialStatus').textContent})()`);
if(!trial.includes('Signature verified'))throw Error(trial);
await snap('studio-sample');
const catalog=await check('catalogo/',`(async()=>{
 for(let i=0;i<300&&document.querySelector('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 return document.querySelectorAll('#apps summary[data-app]').length;
})()`);
if(!catalog)throw Error('No apps');await snap('tri-catalog');
const beta=await check('trinab.html',`(async()=>{
const g=id=>document.getElementById(id);
if(g('get').disabled||!g('report').hidden||document.documentElement.lang!=='en')throw Error('initial');
let saved;HTMLAnchorElement.prototype.click=function(){saved=this.href};
const start=performance.now();await g('get').onclick();
if(!saved||g('report').hidden||!g('draft').href.includes('5631501'))throw Error(g('state').textContent);
const sha=await (await import('./catalogo/download.js')).sha(await (await fetch(saved)).arrayBuffer());
return {sha,ms:Math.round(performance.now()-start)};
})()`);
if(beta.sha!=='73f3d036aefb86a13640b69f8cb1b901245a5a4b531cac570aecd5f32f6c1e9d')throw Error('Wrong file');
console.log(beta);await snap('tri-download');
const fromCatalog=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s);
 for(let i=0;i<300&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 const search=q('#findApp');search.value='geografia';search.oninput();
 const row=q('[data-app="com.guillermo.trinab"]');
 if(!row||!row.closest('details').open||document.documentElement.scrollWidth>innerWidth)throw Error('Missing searchable beta');
 let saved,blob;const original=URL.createObjectURL;URL.createObjectURL=b=>{blob=b;return original(b)};HTMLAnchorElement.prototype.click=function(){saved=this.href};
 const btn=row.closest('details').querySelector('.links button');
 await btn.onclick();
 if(!saved)throw Error('Missing verified beta download');
 return (await import('./download.js')).sha(await blob.arrayBuffer());
})()`);
if(fromCatalog!==beta.sha)throw Error('Different APK from catalog');
console.log('Catalog APK matches direct link');
await rpc('Network.setBlockedURLs',{urls:['*sia.storage*','*sia.host*']});
const fail=await check('trinab.html?es',`(async()=>{
let saved=false;HTMLAnchorElement.prototype.click=function(){saved=true};
await document.getElementById('get').onclick();
return !saved&&document.getElementById('report').hidden&&document.getElementById('state').textContent.includes('No se pudo')&&document.documentElement.scrollWidth<=360;
})()`);
if(!fail)throw Error('offline');console.log('blocked Sia, no file or report');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
