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
const result=await check('portal/publish.html',`(async()=>{
const g=id=>document.getElementById(id);
const {rememberRelease}=await import('./projects.mjs');
rememberRelease(localStorage,{project:'my-app',version:'1.2.3',sequence:4,expiresAt:new Date(Date.now()+86400000).toISOString()},'test-key');
const {saveChannel}=await import('./dashboard.mjs');
const key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const bytes=await crypto.subtle.exportKey('spki',key.publicKey);
const pin=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
const pem='-----BEGIN PUBLIC KEY-----'+btoa(String.fromCharCode(...new Uint8Array(bytes)))+'-----END PUBLIC KEY-----';
const row={project:'demo',version:'1.0.0',sequence:1,expiresAt:new Date(Date.now()+86400000).toISOString()};
rememberRelease(localStorage,row,pem);
saveChannel(localStorage,row,pem,'1'.repeat(64)+'/'+pin+'/demo');
g('lang').click();
await new Promise(r=>setTimeout(r,150));
if(!g('mine').querySelector('article details')||g('mine').querySelectorAll('article')[0].querySelectorAll('button').length<2)throw Error('Missing latest link');
let clicks=0;g('file').click=()=>clicks++;
if(!g('recentApp').getClientRects().length||!g('recentApp').textContent.includes('demo'))throw Error('Most recent app');
g('recentApp').click();
if(clicks!==1||g('project').value!=='demo'||g('seq').value!=='2')throw Error('Recent update');
clicks=0;
g('history').open=true;g('mine').querySelectorAll('article')[1].querySelector('button').click();
const d=new DataTransfer();d.items.add(new File(['sample'],'My-App-v2.0.0-rc.2-arm64-v8a.apk'));g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:d}));
g('track').value='beta';g('track').onchange();
if(g('project').value!=='my-app--beta'||g('seq').value!=='1')throw Error('Beta sequence');
g('track').value='stable';g('track').onchange();
if(g('recentApp').getClientRects().length)throw Error('Stale shortcut');
const state=[clicks,g('project').value,g('version').value,g('seq').value,g('shareMode').querySelector(':checked').value,g('space').textContent];
g('byCatalog').click();state.push(g('space').textContent);
for(let i=0;i<100&&g('continueFile').disabled;i++)await new Promise(r=>setTimeout(r,20));
g('continueFile').click();state.push(g('returning').open,g('identity').hidden,document.documentElement.scrollWidth);
if(!g('first').hidden||getComputedStyle(g('returning').querySelector('summary')).display!=='none')throw Error('New identity offered for update');
const dropKey=(name,size)=>{
 const dataTransfer=new DataTransfer();
 dataTransfer.items.add(new File([new Uint8Array(size)],name));
 g('vaultDrop').dispatchEvent(new DragEvent('drop',{dataTransfer}));
};
dropKey('wrong.apk',100);
if(g('vault').files.length||!g('notice').textContent.includes('.boknex'))throw Error('Wrong file accepted');
dropKey('original.boknex',128);
if(document.activeElement!==g('password')||!g('vault').files.length)throw Error('Focus after drop');
g('password').value='invalid';
await g('connect').onclick();
if(!g('approval').hidden||g('password').value||!g('first').hidden||g('connect').disabled)throw Error('Retry');
g('editRelease').click();
if(g('vault').files.length||!g('identity').hidden)throw Error('File retained on edit');
return state
})()`);
console.log(result);
if(result[0]!==1||result[1]!=='my-app'||result[2]!=='2.0.0-rc.2'||result[3]!=='5'||result[4]!=='link'||!result[5].includes('40 MiB')||!result[6].includes('80 MiB')||!result[7]||result[8]||result[9]>360)throw Error('Update screen');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
