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
 if(response.exceptionDetails)throw Error(path+' '+(response.exceptionDetails.exception?.description||response.exceptionDetails.text));return response.result.value;
}
await rpc('Network.enable');
await rpc('Network.setCacheDisabled',{cacheDisabled:true});
await rpc('Network.setBlockedURLs',{urls:['*github*','*jsdelivr*','*sia.storage*','*sia.host*']});
const url=await check("portal/index.html", `(()=>{const panel=document.getElementById("pilot");panel.querySelector("summary").click();const link=panel.querySelector('a[href$="pilot.html"]');if(!panel.open||!link.getClientRects().length)throw Error("pilot link inaccessible");return link.href})()`);
if(url!==origin+"portal/pilot.html")throw Error("incorrect guide route");
const result=await check("portal/pilot.html", `(()=>{const g=id=>document.getElementById(id);if(document.documentElement.lang!=="en"||g("progress").textContent!=="0 of 2 marked complete")throw Error("initial");g("v1").click();if(!g("progress").textContent.startsWith("1 of 2"))throw Error("first");g("v2").click();if(!g("progress").textContent.startsWith("2 of 2"))throw Error("second");g("lang").click();if(document.documentElement.lang!=="es"||!g("progress").textContent.startsWith("2 de 2"))throw Error("language");g("reset").click();if(!g("progress").textContent.startsWith("0 de 2")||g("v1").checked||g("v2").checked)throw Error("reset");if(document.documentElement.scrollWidth>360)throw Error("width");return "Studio entry, EN/ES, both checkmarks, reset and 360px viewport verified"})()`);
console.log(result);
await rpc("Page.navigate",{url:origin+"portal/pilot.html"});await new Promise(r=>setTimeout(r,2700));await rpc("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
const demoResponse=await rpc("Runtime.evaluate",{expression:`(async()=>{const g=id=>document.getElementById(id);if(document.documentElement.lang==='es')g('lang').click();g('runLocalDemo').click();for(let i=0;i<100&&g('localDemoResult').dataset.state==='running';i++)await new Promise(r=>setTimeout(r,50));const out=g('localDemoResult');if(out.dataset.state!=='done'||!out.textContent.includes('2 signatures verified')||!out.textContent.includes('Sample payload savings'))throw Error('Local demo failed: '+out.textContent);const en=out.textContent;if(g('v1').checked||g('v2').checked)throw Error('Synthetic demo marked real pilot');g('lang').click();if(!out.textContent.includes('2 firmas verificadas')||!out.textContent.includes('Ahorro de datos'))throw Error('Localized result');if(document.documentElement.scrollWidth>360)throw Error('Demo overflow');g('lang').click();return en})()`,awaitPromise:true,returnByValue:true});if(demoResponse.exceptionDetails)throw Error(demoResponse.exceptionDetails.exception?.description??demoResponse.exceptionDetails.text);const demo=demoResponse.result.value;
console.log(demo);
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
