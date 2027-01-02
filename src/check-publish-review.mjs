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
const flow=await check('portal/publish.html',`(async()=>{
 const g=id=>document.getElementById(id), d=new DataTransfer();
 d.items.add(new File(['hello'],'Mi Aplicación 1.2.3.apk'));
 g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:d}));
 for(let i=0;i<100&&g('continueFile').disabled;i++)await new Promise(r=>setTimeout(r,20));
 g('notes').value='Fix offline mode';g('continueFile').click();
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
 window.testQuota=83886080;window.writes=0;
 await g('finish').onclick();
 if(g('review').hidden||!g('publish').disabled)throw Error('Missing review');
 g('consent').click();
 g('byCatalog').click();
 if(g('appCard').hidden)throw Error('Missing app card');
 g('appCard').open=true;g('cardText').value='Sample app';
 const canvas=document.createElement('canvas');canvas.width=360;canvas.height=720;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#17554a';ctx.fillRect(0,0,360,720);
 const screenshot=await new Promise(r=>canvas.toBlob(r));
 const transfer=new DataTransfer();
 for(let i=0;i<2;i++)transfer.items.add(new File([screenshot],'shot'+i+'.png',{type:'image/png'}));
 g('shots').files=transfer.files;await g('shots').onchange();
 if(g('preview').children.length!==2||document.documentElement.scrollWidth>360)throw Error('Screenshot preview');
 await Promise.all([...g('preview').children].map(img=>img.decode()));
 if(!g('summary').textContent.includes('120 MiB'))throw Error('Preview quota');
 g('cardText').value='';g('shots').value='';await g('shots').onchange();
 result.preview=true;
 if(g('consent').checked||!g('publish').disabled||!g('summary').textContent.includes('80 MiB'))throw Error('Consent');
 window.testQuota=41943040;g('consent').click();await g('publish').onclick();
 if(window.writes||!g('publish').disabled||!g('consent').disabled||g('shareMode').disabled)throw Error('Quota');
 if(g('recheck').hidden)throw Error('Missing quota retry');
 window.testQuota=83886080;await g('recheck').onclick();
 if(!g('recheck').hidden||g('consent').disabled||g('consent').checked||!g('publish').disabled||window.writes)throw Error('Unsafe recheck');
 g('byLink').click();
 if(!g('appCard').hidden||g('consent').disabled||g('consent').checked||!g('publish').disabled)throw Error('Retry');
 g('consent').click();await g('publish').onclick();
 if(g('done').hidden||window.writes!==1||g('copyPrivate').hidden)throw Error('Receipt '+g('notice').textContent);
 Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('blocked')}}});
 await g('copyPrivate').onclick();
 const {decodePackage,inspectPackage}=await import('./receive.mjs');
 const pkg=decodePackage(g('manualCopy').value.split('=')[1]);
 const {manifest}=await inspectPackage(pkg);
 if(manifest.details?.notes!=='Fix offline mode')throw Error('Missing signed notes');
 if(!g('publishedFile').textContent.includes(manifest.artifact.name)||g('publishedUntil').dateTime!==manifest.expiresAt||!g('publishedUntil').textContent)throw Error('Wrong receipt');
 const date=g('publishedUntil').textContent;g('lang').click();
 if(date===g('publishedUntil').textContent||document.documentElement.scrollWidth>360||!g('share').hidden)throw Error('Receipt layout');
 result.receipt=true;
 return result;
})()`);
console.log(flow);
if(!flow.approval||!flow.receipt)throw Error('Approval not reached');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
