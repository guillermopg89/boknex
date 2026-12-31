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
const trial=await check('portal/publish.html?try',`(async()=>{
 const g=id=>document.getElementById(id);
 if(!g('trial').open||!g('choose').hidden)throw Error('Trial only');
 await g('sample').onclick();
 if(!g('trialStatus').textContent.includes('Signature verified'))throw Error('sample');
 if(!g('useTrial').hidden)throw Error('Example must stay local');
 const d=new DataTransfer();d.items.add(new File(['abc'],'Mi Aplicación 1.2.3.apk'));
 g('trialFile').files=d.files;
 await g('trialFile').onchange();
 g('lang').click();
 if(!g('trialStatus').textContent.includes('Firma verificada')||!g('trialHash').textContent.includes('ba7816bf8f01cfea4141'))throw Error('file');
 g('trialInfo').open=true;
 if(document.documentElement.scrollWidth>360)throw Error('width');
 g('leaveTrial').click();
 await new Promise(r=>setTimeout(r,150));
 if(g('choose').hidden||g('file').files.length||g('trialFile').files.length||g('trialStatus').textContent||g('trialHash').textContent)throw Error('reset');
 if(!g('useTrial').hidden)throw Error('stale selection');
 if(g('continueFile').getClientRects().length)throw Error('Empty continue button');
 g('trial').querySelector('summary').click();
 for(let i=0;i<60&&g('trialInfo').hidden;i++)await new Promise(r=>setTimeout(r,50));
 if(!g('trialStatus').textContent.includes('Firma verificada')||g('sample').getClientRects().length||!g('useTrial').hidden)throw Error('One-click rehearsal');
 const second=new DataTransfer();second.items.add(new File(['abc'],'Example-1.2.3.apk'));
 g('byCatalog').checked=true;g('trialFile').files=second.files;
 const selected=g('trialFile').files[0];
 await g('trialFile').onchange();
 if(g('useTrial').hidden)throw Error('no handoff');
 g('useTrial').click();await new Promise(r=>setTimeout(r,150));
 if(g('file').files[0]!==selected||g('version').value!=='1.2.3'||g('continueFile').disabled||g('shareMode').querySelector(':checked').value!=='link'||!g('identity').hidden||g('trialFile').files.length||g('trial').open)throw Error('handoff '+[g('file').files.length,g('version').value,g('continueFile').disabled,g('shareMode').querySelector(':checked').value,g('identity').hidden,g('trialFile').files.length,g('trial').open,g('trialStatus').textContent]);
 if(!g('continueFile').getClientRects().length||!g('pilot').hidden||document.documentElement.scrollWidth>360)throw Error('unexpected report or overflow');
 return 'Trial, sample, file, EN/ES, reset and unpublished handoff verified';
})()`);
console.log(trial);
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
