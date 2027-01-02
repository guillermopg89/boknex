import {localStudio} from './local-studio.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
const server=localStudio().listen(0,'127.0.0.1');
// Browser integration only. Serve an in-memory SDK from this isolated loopback server.
const sdk=`
let blob;
const object={id:()=>'sample',size:()=>blob.size};
const account={
 account:()=>({ready:true,remainingStorage:window.testQuota}),
 async upload(_,stream){window.writes++;blob=await new Response(stream).blob();return object},
 pinObject(){},createSharingKey:()=>({seed:()=>'a'.repeat(64)}),shareObject(){},revokeSharingKey(){}
};
export async function loadSia(){
 return {
 generateRecoveryPhrase:()=>crypto.randomUUID(),validateRecoveryPhrase(){},
 Builder:class{requestConnection(){}responseUrl(){return 'https://sia.storage/'}waitForApproval(){}reconnecting(){return false}register(){return account}},
 PinnedObject:class{},SharedSdk:{connect:()=>({object:()=>object,download:()=>blob.stream()})}
 };
}
`;
const handler=server.listeners('request')[0];
server.removeListener('request',handler);
server.on('request',(req,res)=>{
 if(req.url!=='/boknex/portal/sdk.mjs')return handler(req,res);
 res.writeHead(200,{'Content-Type':'text/javascript'});res.end(sdk);
});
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
await rpc('Network.setBlockedURLs',{urls:['*sia.storage*','*sia.host*','*github*','*jsdelivr*']});

const setup=({same=false,low=false}={})=>`
(async()=>{
 const g=id=>document.getElementById(id);
 localStorage.clear();if(document.documentElement.lang==='es')g('lang').click();await caches.delete('boknex-binary-bases-v1');
 const {createVault,unlock}=await import('./vault.mjs');
 const {rememberRelease}=await import('./projects.mjs');
 const {rememberPublisherBase}=await import('./binary-publish.mjs');
 const {normalizeManifest}=await import('./manifest-schema.mjs');
 const {compareVersions}=await import('./estimate.mjs');
 const pass='local-only-test-passphrase';
 const vault=await createVault({generateRecoveryPhrase:()=>crypto.randomUUID()},pass),{signer}=await unlock(vault,pass);
 const base=new Uint8Array(512*1024);let x=1234567;
 for(let i=0;i<base.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;base[i]=x&255}
 const target=base.slice();if(!${same})target.fill(66,400*1024,448*1024);
 const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
 const m=normalizeManifest({schema:1,project:'demo',version:'1.0.1',sequence:1,expiresAt:new Date(Date.now()+3600000).toISOString(),artifact:{name:'demo-v1.0.1.zip',bytes:base.length,sha256:hex(await crypto.subtle.digest('SHA-256',base)),sharingSeed:'a'.repeat(64),objectId:'private-base',indexer:'https://sia.storage'}});
 const signature=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,new TextEncoder().encode(JSON.stringify(m))));
 const pkg={schema:1,publicPem:signer.publicPem,envelope:{manifest:m,signature}};
 if(!await rememberPublisherBase(pkg,new Blob([base])))throw Error('cache setup');
 rememberRelease(localStorage,m,signer.publicPem);
 const data=new DataTransfer();data.items.add(new File([target],'demo-v1.0.2.zip'));g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:data}));
 g('byCatalog').click();g('continueFile').click();
 if(g('identity').hidden||g('project').value!=='demo'||g('seq').value!=='2')throw Error('release setup');
 const access=new DataTransfer();access.items.add(new File([vault],'test.boknex'));g('vault').files=access.files;g('vault').onchange();g('password').value=pass;
 await g('connect').onclick();
 if(g('approval').hidden)throw Error('approval '+g('notice').textContent);
 window.testQuota=${low?83886080:167772160};window.writes=0;
 await g('finish').onclick();
 if(g('review').hidden||g('binaryEstimate').hidden||g('publish').disabled!==true||window.writes)throw Error('review '+g('notice').textContent);
 const result={summary:g('summary').textContent,estimate:g('binaryEstimate').textContent,optionHidden:g('binaryOption').hidden,checked:g('binaryOpt').checked,disabled:g('binaryOpt').disabled};
 if(${same}){
  if(!result.optionHidden||!result.estimate.includes('Same file')||!result.summary.includes('80 MiB'))throw Error('same '+JSON.stringify(result));return result;
 }
 const measured=await compareVersions(new Blob([base]),new Blob([target]));
 if(measured.mode!=='delta'||!result.estimate.includes('86.8%')||!result.estimate.includes('80 MiB')||result.optionHidden)throw Error('estimate '+JSON.stringify(result));
 if(${low}){
  if(!result.disabled||result.checked||!result.summary.includes('80 MiB')||!result.estimate.includes('Not enough space')||g('recheck').hidden)throw Error('low quota');window.testQuota=167772160;await g('recheck').onclick();if(g('binaryOpt').disabled||g('binaryOpt').checked||g('consent').checked||!g('publish').disabled||!g('recheck').hidden||window.writes)throw Error('Unsafe patch quota recheck');return {...result,recheckVerified:true};
 }
 if(!result.checked||result.disabled||!result.summary.includes('160 MiB'))throw Error('delta budget');
 g('cardText').value='Sample app';g('cardText').oninput();if(!g('binaryEstimate').textContent.includes('40 MiB'))throw Error('card adjustment');
 g('consent').click();g('byLink').click();if(!g('binaryEstimate').hidden||!g('binaryOption').hidden||!g('summary').textContent.includes('40 MiB')||g('consent').checked||!g('publish').disabled)throw Error('Private mode');
 g('byCatalog').click();g('binaryOpt').click();g('lang').click();if(!g('binaryEstimate').textContent.includes('86,8')||!g('binaryEstimate').textContent.includes('Espacio extra')||document.documentElement.scrollWidth>360||window.writes)throw Error('Spanish or width');
 return {...result,spanish:g('binaryEstimate').textContent,privateModeVerified:true,consentReset:true,networkWrites:window.writes};
})()`;
const results={normal:await check('portal/publish.html',setup()),low:await check('portal/publish.html',setup({low:true})),same:await check('portal/publish.html',setup({same:true}))};
console.log(JSON.stringify(results,null,2));
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
