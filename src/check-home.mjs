import {localStudio} from './local-studio.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!fs.existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
const server=localStudio().listen(0,'127.0.0.1');
const handle=server.listeners('request')[0];
server.removeListener('request',handle);
server.on('request',(req,res)=>{
 if(!['/boknex/','/boknex/demo.js'].includes(req.url))return handle(req,res);
 const js=req.url.endsWith('.js');
 res.setHeader('content-type',js?'text/javascript':'text/html');
 res.end(fs.readFileSync(new URL('../docs/'+(js?'demo.js':'index.html'),import.meta.url)));
});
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
await rpc('Network.setBlockedURLs',{urls:process.argv[2]?[]:['*github*','*jsdelivr*']});
const mobile=await check('',`(async()=>{
 const g=id=>document.getElementById(id);
 if(document.documentElement.lang!=='en'||document.documentElement.scrollWidth>360||g('live').getBoundingClientRect().bottom>650)throw Error('Mobile layout '+[document.title,document.documentElement.lang,document.documentElement.scrollWidth,g('live')?.getBoundingClientRect().bottom]);
 if(!document.querySelector('.actions a[href="./catalogo/"]')||!document.querySelector('.actions a[href="./portal/publish.html"]'))throw Error('Navigation');
 g('local').open=true;
 for(const [id,expected] of [['change','blocked'],['ok','accepted'],['old','blocked']]){
  g(id).click();for(let i=0;i<60&&g('result').dataset.result==='waiting';i++)await new Promise(r=>setTimeout(r,50));
  if(g('result').dataset.result!==expected)throw Error(id);
 }
 g('local').open=false;
 g('lang').click();
 await g('live').onclick();
 if(document.documentElement.scrollWidth>360||!g('liveStatus').textContent.includes('Archivo verificado'))throw Error('Live demo '+g('liveStatus').textContent);
 return g('liveStatus').textContent;
})()`);
console.log(mobile);
await rpc('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await rpc('Network.setBlockedURLs',{urls:['*sia.storage*','*sia.host*']});
const desktop=await check('',`(async()=>{
 const g=id=>document.getElementById(id);
 if(document.documentElement.lang!=='es'||document.documentElement.scrollWidth>1280)throw Error('Desktop');
 g('lang').click();await g('live').onclick();
 if(g('liveStatus').dataset.state!=='error'||g('live').disabled)throw Error('Failed demo');
 return g('liveStatus').textContent;
})()`);
console.log(desktop);
await rpc('Network.setBlockedURLs',{urls:[]});
const catalog=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s);
 for(let i=0;i<200&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 const card=q('#apps a[href*="reader-sia.html"]')?.closest('article');
 if(!card||!card.querySelector('summary').innerText.includes('Sia · v'))throw Error('Missing source');
 card.querySelector('summary').click();
 if(!card.querySelector('details').open||document.documentElement.scrollWidth>1280)throw Error('Catalog layout');
 return card.querySelector('summary').innerText;
})()`);
console.log(catalog);
const publish=await check('portal/publish.html',`!!document.querySelector('#file') && !!document.querySelector('#trial') && document.documentElement.scrollWidth<=1280`);
if(!publish)throw Error('Publish page');
console.log('Desktop publication entry verified');
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})}
