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
 const b=spawn(chrome,['--headless=new','--host-resolver-rules='+(process.argv[2]?'':'MAP *.github.io ~NOTFOUND,')+'MAP github.com ~NOTFOUND,MAP *.github.com ~NOTFOUND,MAP *.githubusercontent.com ~NOTFOUND','--disable-background-networking','--no-first-run','--remote-debugging-pipe','--user-data-dir='+profile+'/browser'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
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
const origin=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/boknex/';
async function check(path,expression){
 await rpc('Page.navigate',{url:origin+path});
 await new Promise(r=>setTimeout(r,process.argv[2]?4500:2700));
 const response=await rpc('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(response.exceptionDetails)throw Error(path+' '+response.exceptionDetails.text);return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:process.argv[2]?['*sia.storage*']:['*github*','*jsdelivr*','*sia.storage*']});
for(const width of [320,1280]){
await rpc('Emulation.setDeviceMetricsOverride',{width,height:780,deviceScaleFactor:1,mobile:false});
const result=await check('portal/publish.html',`(async()=>{
 const g=id=>document.getElementById(id);if(document.documentElement.lang==='es')g('lang').click();
 function attach(name){
  const files=new DataTransfer();files.items.add(new File(['build'],name));
  g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:files}));
 }
 function edit(id,value){g(id).value=value;g(id).dispatchEvent(new Event('input'))}
 attach('Client-v2.1.0.apk');
 if(g('releaseEdit').open||g('releaseSummary').textContent!=='client · v2.1.0'||g('audience').hidden||!g('trial').hidden||g('continueFile').disabled)throw Error('Default preview');
 g('releaseEdit').open=true;edit('project','manual');edit('version','bad');
 g('releaseEdit').open=false;g('continueFile').click();
 if(!g('releaseEdit').open||document.activeElement!==g('version'))throw Error('Version error');
 edit('version','2.1.1');g('byCatalog').click();g('lang').click();
 if(g('releaseSummary').textContent!=='manual · v2.1.1'||g('shareMode').querySelector(':checked').value!=='catalog'||!g('space').textContent.includes('80 MiB'))throw Error('Lost edit '+[g('releaseSummary').textContent,g('byCatalog').checked,g('byCatalog').disabled,g('shareMode').querySelector(':checked').value,g('space').textContent]);
 attach('Another-3.0.0.zip');
 if(g('releaseSummary').textContent!=='another · v3.0.0'||g('shareMode').querySelector(':checked').value!=='link'||g('releaseEdit').open||!g('space').textContent.includes('40 MiB'))throw Error('Stale settings');
 g('continueFile').click();g('editRelease').click();
 if(!g('releaseEdit').open||g('file').files[0].name!=='Another-3.0.0.zip')throw Error('Back');
 g('removeFile').click();
 if(g('trial').hidden||!g('estimate').hidden||!g('removeFile').hidden||g('file').files.length||!g('continueFile').disabled)throw Error('Reset');
 attach('First.zip');
 const multi=new DataTransfer();
 for(const name of ['One.zip','Two.zip'])multi.items.add(new File(['build'],name));
 g('dropZone').dispatchEvent(new DragEvent('drop',{dataTransfer:multi}));
 if(g('file').files.length||!g('continueFile').disabled)throw Error('Stale file after multiple drop');
 attach('boknex-access.boknex');
 if(!g('audience').hidden||!g('continueFile').disabled||!g('publicName').textContent.includes('privado'))throw Error('Access file');
 attach('long-name-for-mobile-and-desktop-build-1.0.0-arm64-v8a.apk');
 if(document.documentElement.scrollWidth>innerWidth||g('continueFile').getBoundingClientRect().bottom>650)throw Error('Layout '+document.documentElement.scrollWidth);
 return [innerWidth,g('releaseSummary').textContent,g('continueFile').getBoundingClientRect().bottom];
})()`);
console.log(result);
}
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
