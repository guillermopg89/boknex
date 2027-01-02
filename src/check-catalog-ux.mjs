import {localStudio} from './local-studio.mjs';
import {createServer} from 'node:http';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const studio=localStudio(),dir=join(process.argv[2]||'android/out-catalog-qa','payload/assets');
const server=createServer((req,res)=>{
 if(req.url.startsWith('/boknex/'))return studio.emit('request',req,res);
 const p=req.url.split('?')[0].replace(/^\//,'');
 if(!/^[a-zA-Z0-9._/-]+$/.test(p)||p.includes('..')||!fs.existsSync(join(dir,p))||!fs.statSync(join(dir,p)).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('content-type',p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.wasm')?'application/wasm':p.endsWith('.png')?'image/png':'text/javascript');res.end(fs.readFileSync(join(dir,p)));
}).listen(0,'127.0.0.1');
await once(server,'listening');server.unref();
const profile=fs.mkdtempSync(join(tmpdir(),'boknex-cat-'));
const b=spawn(chrome,['--headless=new','--disable-background-networking','--no-first-run','--remote-debugging-pipe','--user-data-dir='+profile+'/browser'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let seq=0,buf='',sessionId;const callbacks=new Map();
function rpc(method,params={}){return new Promise((ok,fail)=>{callbacks.set(++seq,m=>m.error?fail(Error(method)):ok(m.result));b.stdio[3].write(JSON.stringify({id:seq,method,params,sessionId})+'\0')})}
b.stdio[4].on('data',d=>{buf+=d;while(buf.includes('\0')){let i=buf.indexOf('\0'),m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);callbacks.get(m.id)?.(m);callbacks.delete(m.id)}});
const exit=new Promise(resolve=>b.on('exit',()=>{for(const cb of callbacks.values())cb({error:true});resolve()}));
const timeout=setTimeout(()=>b.kill(),90000);
try{
 const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
 sessionId=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await rpc('Runtime.enable');await rpc('Page.enable');await rpc('Network.enable');
 await rpc('Network.setBlockedURLs',{urls:['https://*','wss://*']});
 const origin='http://127.0.0.1:'+server.address().port+'/';
 // Native bridge is simulated: installed status + eligibility only, no download/install.
 await rpc('Page.addScriptToEvaluateOnNewDocument',{source:"const params=new URLSearchParams(location.search);localStorage.setItem('boknex-language',params.get('locale')==='es'?'es':'en');if(location.pathname==='/index.html'){window.PrivateStage={shareInstaller:()=>{},localName:()=> 'TriNab',localVersion:id=>id==='com.guillermo.trinab'&&!params.has('new')?'0.1.93':'',localUpdateEligible:(id,n)=>id==='com.guillermo.trinab'&&n===95&&!params.has('new'),openApp:()=>true,savedApps:()=> '[]',openListing:()=>true}}"});
 async function check(path,width,es,newDevice=false){
  await rpc('Emulation.setDeviceMetricsOverride',{width,height:780,deviceScaleFactor:1,mobile:false});
  await rpc('Page.navigate',{url:origin+path+'?locale='+(es?'es':'en')+(newDevice?'&new=1':'')});
  const result=await rpc('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
   const q=s=>document.querySelector(s),wait=()=>new Promise(r=>setTimeout(r,80));
   for(let i=0;i<60&&!q('[data-app="com.guillermo.trinab"]');i++)await wait();
   if(!q('[data-app="com.guillermo.trinab"]'))throw Error('Missing current beta');
   const input=q('#findApp');input.value='v0.1.94';input.oninput();
   let row=q('[data-app="com.guillermo.trinab"]');if(!row)throw Error('Current version not searchable');
   const detail=row.closest('details');detail.open=true;
   if(!row.querySelector('.releaseMeta')?.textContent.includes('0.1.94'))throw Error('Missing release metadata');
   if(!detail.querySelector('.versionHistory'))throw Error('Missing release history');
   const history=detail.querySelector('.versionHistory');history.open=true;
   if(!history.textContent.includes('0.1.94')||!/(No earlier|No hay descargas anteriores)/.test(history.textContent))throw Error('False historical release data');
   if(q('[data-app="guillermopg89/boknex"]')||/Caderazo|Bobak Pro/.test(q('#apps').textContent))throw Error('Hidden sample or withdrawn app surfaced');
   if(document.documentElement.scrollWidth>innerWidth)throw Error('Overflow');
   const img=row.querySelector('img');for(let i=0;i<30&&img&&!img.complete;i++)await wait();
   if(!img||!img.naturalWidth)throw Error('Missing real app icon');
   const b=await import('./beta.mjs');
   const h=await import('./release-info.mjs'),m=b.betaPackage.envelope.manifest;
   // Synthetic prior receipt, not a released APK or history claim.
   h.recordReleaseReceipt(localStorage,{...m,sequence:94,version:'0.1.93'},h.betaReleasePin);
   localStorage.setItem('saved-release:'+m.project,'94');input.value='com.guillermo.trinab';input.oninput();
   row=q('[data-app="com.guillermo.trinab"]');if(${newDevice&&path==='index.html'}){if(row?.querySelector('.updateLabel'))throw Error('Update offered to uninstalled app')}else if(!row?.querySelector('.updateLabel'))throw Error('Missing update label');
   const second=row.closest('details');second.open=true;
   const earlier=second.querySelector('.versionHistory');earlier.open=true;if(!earlier.textContent.includes('0.1.93')||!/(local records|registros locales)/.test(earlier.textContent)||earlier.querySelector('a'))throw Error('Historical receipt presentation');
   localStorage.removeItem('boknex-receipts:'+m.project+':'+h.betaReleasePin);localStorage.removeItem('saved-release:'+m.project);
   input.value='missing';input.oninput();if(q('#apps summary[data-app]'))throw Error('Irrelevant match');input.value='';input.oninput();
   return {width:innerWidth,scroll:document.documentElement.scrollWidth,locale:document.documentElement.lang};
  })()`});
  if(result.exceptionDetails)throw Error(path+' '+JSON.stringify(result.exceptionDetails).slice(0,800));
  const resultValue=result.result.value;assert.ok(resultValue.scroll<=width);assert.equal(resultValue.locale,es?'es':'en');console.log(path,width,resultValue);
 }
 await check('boknex/catalogo/index.html',360,false);
 if(!process.argv.includes('--web-only')){
  await check('index.html',360,false);
  await check('index.html',1000,false);
  await check('index.html',360,true,true);
 }
 await check('boknex/catalogo/index.html',1000,false);
 await check('boknex/catalogo/index.html',360,true);
}catch(e){console.error(e.message);process.exitCode=1}
finally{server.close();clearTimeout(timeout);await rpc('Browser.close').catch(()=>b.kill());await exit;fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
