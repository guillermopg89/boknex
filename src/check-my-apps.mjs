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
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*']});
const result=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s),tap=id=>q('[data-filter='+id+']').click();
 for(let i=0;i<300&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 const item=()=>q('#apps article summary')?.dataset.app;
 const first=item();
 if(first!=='com.guillermo.trinab'||!q('#apps details').open||!q('#apps .links button').getClientRects().length||!q('.filters').hidden)throw Error('First visit');
 if(!q('#apps img').naturalWidth)throw Error('Missing icon');
 q('#apps .star').click();tap('mine');
 if(q('#libraryFilters').hidden||!q('[data-collection=stars]').textContent.endsWith('1'))throw Error('Count');
 if(item()!==first||q('#following').hidden||q('#apps details').open)throw Error('favorite');
 const field=q('#findApp');
 field.value='not-in-catalog-773919';field.oninput();
 if(item()||q('#results').hidden)throw Error('Search results');
 q('#appInfo button').click();
 if(field.value||item()!==first||q('#following').hidden||!q('#results').hidden)throw Error('Reset left My apps');
 q('#apps .star').click();if(item())throw Error('remove');
 const m=(await import('./beta.mjs')).betaPackage.envelope.manifest;
 localStorage.setItem('saved-release:'+m.project,String(m.sequence));
 tap('all');tap('mine');
 if(item()!==first||!q('[data-collection=saved]').textContent.endsWith('1')||!q('#apps').textContent.includes('Downloaded'))throw Error('download history');
 tap('all');tap('play');tap('play');
 if(q('#following').hidden===false||q('[data-filter=play]').getAttribute('aria-pressed')!=='false')throw Error('filters');
 return 'Favorite, removal, saved release and filters verified';
})()`);
console.log(result);
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
