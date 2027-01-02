
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
import {createServer} from 'node:http';
const dir=join(process.argv[2]||'android/out','payload/assets');
const server=createServer((req,res)=>{
 const path=req.url.split('?')[0].slice(1);
 if(!/^[a-zA-Z0-9._/-]+$/.test(path)||path.includes('..')||!fs.existsSync(join(dir,path))||!fs.statSync(join(dir,path)).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('content-type',path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.wasm')?'application/wasm':path.endsWith('.png')?'image/png':'text/javascript');
 if(path==='build-info.mjs'&&process.argv.includes('--older')){
  res.end(fs.readFileSync(join(dir,path),'utf8').replace(/installed=\{[^}]+\}/,'installed={"sequence":18,"version":"1.0.17"}'));return;
 }
 res.end(fs.readFileSync(join(dir,path)));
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
const origin='http://127.0.0.1:'+server.address().port+'/';
async function check(path,expression){
 await rpc('Page.navigate',{url:origin+path});
 await new Promise(r=>setTimeout(r,2700));
 const response=await rpc('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(response.exceptionDetails)throw Error(path+' '+JSON.stringify(response.exceptionDetails).slice(0,800));return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*']});
await rpc('Page.enable');await rpc('Page.addScriptToEvaluateOnNewDocument',{source:"window.PrivateStage={shareInstaller:()=>window.shared=true,localName:()=> 'TriNab',localVersion:id=>id==='com.guillermo.trinab'?'0.1.94':'',openApp:id=>{window.openedApp=id;return true},savedApps:()=> '[]'};localStorage.setItem('verified-summary',JSON.stringify([{name:'sample.apk',version:'1.0.0'}]))"});
const result=await check('index.html',`(async()=>{
const get=id=>document.getElementById(id);
if(window.shared||get('shareApp').hidden||get('shareApp').getAttribute('aria-label')!=='Share Boknex installer')throw Error('Share control');
get('shareApp').click();
if(!window.shared)throw Error('Missing chooser');
if(document.documentElement.scrollWidth>innerWidth)throw Error('Explore overflow');if(!window.PrivateStage)throw Error('Missing test bridge');document.querySelector('[data-app=\"com.guillermo.trinab\"]').closest('article').querySelector('.primaryAction').click();
for(let i=0;i<200&&get('reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
if(document.querySelector('[data-app="guillermopg89/boknex"]'))throw Error('Demo in catalog');
if(false){
 PrivateStage.localVersion=()=>'';get('findApp').oninput();
 const row=document.querySelector('[data-app="com.guillermo.trinab"]');
 if(!row)throw Error('Beta missing');
 const detail=row.closest('details');detail.open=true;
 let raw='',expected;
 Object.assign(PrivateStage,{
  startSia:(name,hash)=>{expected=hash;return name==='TriNab-0.1.94.apk'},
  appendSia:b=>{raw+=atob(b);return true},
  finishSia:()=>{setTimeout(()=>window.saved(1),5);return true}
 });
 const button=detail.querySelector('.links button');
 if(!button.textContent.includes('Download via Sia'))throw Error('Missing download button');
 await button.onclick();
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(actual!==expected||bytes.length!==5631501||!detail.textContent.includes('Files'))throw Error('Android beta download failed '+detail.textContent);
 PrivateStage.localVersion=id=>id==='com.guillermo.trinab'?'0.1.94':'';localStorage.setItem('verified-summary',JSON.stringify([{name:'sample.apk',version:'1.0.0'}]));
}
get('libTab').click();
if(!get('librarySearch').hidden||!get('mine').querySelector('.openApp'))throw Error('Compact library');
window.PrivateStage.savedApps=()=>JSON.stringify([{id:'com.iptv.salon',name:'Bobak Pro'}]);
localStorage.setItem('verified-summary',JSON.stringify(['sample.apk','Cámara','Travel','Bobak-Pro-1.0.22.apk'].map(name=>({name,version:'1.0'}))));
get('libTab').click();
if(/Bobak Pro|Bobak-Pro|Caderazo/i.test(get('libPage').textContent))throw Error('Withdrawn item');
const input=get('filterLibrary');
if(get('librarySearch').hidden)throw Error('Missing library search');
input.value='camara';input.oninput();
if(document.querySelectorAll('.recent:not([hidden])').length!==1||!get('libraryNone').hidden)throw Error('Filter');
input.value='missing';input.oninput();
if(get('libraryNone').hidden)throw Error('No results');
get('homeTab').click();get('libTab').click();
if(input.value||!get('libraryNone').hidden)throw Error('Reset');
await get('restore').onclick();
const before=localStorage.getItem('verified-summary');
if(${process.argv.includes('--older')}){
 if(get('selfUpdate').hidden||get('updateResult').textContent.includes('up to date'))throw Error('Missing update '+get('updateResult').textContent);
 let raw='',expected;
 Object.assign(PrivateStage,{
  startSia:(name,hash)=>{expected=hash;return name.endsWith('.apk')},
  appendSia:b=>{raw+=atob(b);return true},
  finishSia:()=>{setTimeout(()=>window.saved(1),5);return true}
 });
 await get('selfUpdate').onclick();
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(actual!==expected||!get('updateResult').textContent.includes('Verified'))throw Error('Update download failed');
 console.log('APK checked',bytes.length);
}else if(!get('selfUpdate').hidden)throw Error('Unexpected update');

if(!await get('sampleCheck').onclick()||localStorage.getItem('verified-summary')!==before)throw Error('In-memory download check');
return [window.openedApp,get('libPage').hidden,get('updateResult').textContent,innerWidth,document.documentElement.scrollWidth];
})()`);
console.log(result);
await rpc('Network.setBlockedURLs',{urls:['*github*','*sia.storage*','*sia.host*']});
const retry=await rpc('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:"(async()=>{const g=id=>document.getElementById(id);await g('restore').onclick();return g('selfUpdate').hidden&&!g('restore').disabled&&g('updateResult').textContent.includes('Could not check Boknex')})()"});
if(!retry.result.value)throw Error('Offline state');
console.log('Offline retry verified');
if(result[0]!=='com.guillermo.trinab'||result[1]||!result[2].includes(process.argv.includes('--older')?'Verified':'up to date')||result[3]<result[4])throw Error('My apps');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));await fs.promises.rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:300}).catch(e=>console.warn('Temporary browser cleanup',e.code))}
