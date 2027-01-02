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
await rpc('Network.setBlockedURLs',{urls:process.argv[2]?[]:['*github*','*jsdelivr*']});
const result=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s),tap=id=>q('[data-filter='+id+']').click();
 for(let i=0;i<300&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 if(q('#apps [data-app="guillermopg89/boknex"]'))throw Error('Sample listed as app');
 const searchFor=value=>{q('#findApp').value=value;q('#findApp').oninput()};
 for(const query of ['caderazo','bobak pro','iptv']){
  searchFor(query);
  if(q('#apps [data-app]')||q('.suggestion'))throw Error('Removed listing shown');
 }
 searchFor('');
 const historyKey='saved-release:boknex-reader-web';
 const before=localStorage.getItem(historyKey);
 const bytes=await q('#sampleCheck').onclick();
 if(!bytes||!q('#sampleResult').textContent.includes(bytes.toLocaleString('en-GB'))||localStorage.getItem(historyKey)!==before||!q('#sampleResult').textContent.includes('verified'))throw Error('Sample failed');
 q('#findApp').value='reader';q('#findApp').oninput();
 const link=q('#apps a[href*="reader-sia.html"]');
 if(!link)throw Error('Missing Sia route');
 const card=link.closest('details'),id=card.querySelector('summary').dataset.app;
 const quick=card.closest('article').querySelector('.quick');
 if(card.open||!quick?.offsetWidth||!quick.getAttribute('aria-label')?.includes('Download'))throw Error('Missing direct download');
 const rect=quick.getBoundingClientRect();
 if(document.elementFromPoint(rect.x+20,rect.y+20)?.closest('button')!==quick)throw Error('Hidden shortcut');
 const {downloads,sources}=await (await import('./sia-index.mjs')).siaIndex();
 const expected=sources.entries.find(e=>e.route.data.id===id).route.data.sha256;
 const blobs=new Map(),make=URL.createObjectURL.bind(URL);
 URL.createObjectURL=b=>{const url=make(b);blobs.set(url,b);return url};
 let saved;
 HTMLAnchorElement.prototype.click=function(){saved=blobs.get(this.href)};
 const url=location.href;
 await quick.onclick();
 if(card.open||!card.closest('article').querySelector('[role=status]').innerText.includes('verified'))throw Error('No inline status');
 if(!saved||location.href!==url)throw Error(card.innerText);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await saved.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('');
 const m=downloads.data.entries.find(e=>e.envelope.manifest.artifact.sha256===digest)?.envelope.manifest;
 if(digest!==expected||!m||m.artifact.bytes!==saved.size||localStorage.getItem('saved-release:'+m.project)!==String(m.sequence))throw Error('Download mismatch');
 tap('mine');
 if(q('#apps summary')?.dataset.app!==id||document.documentElement.scrollWidth>360)throw Error('My apps');
 const group=q('#libraryFilters');
 if(group.hidden||!group.children[1].textContent.includes('Downloads'))throw Error('Missing library filters');
 q('#apps .star').click();group.children[2].click();
 if(q('#apps summary')?.dataset.app!==id||group.children[2].getAttribute('aria-pressed')!=='true')throw Error('Favorite filter');
 q('#apps .star').click();
 if(group.children[0].getAttribute('aria-pressed')!=='true'||!group.children[2].disabled)throw Error('Empty favorites');
 group.children[1].click();
 if(q('#apps summary')?.dataset.app!==id||document.documentElement.scrollWidth>360)throw Error('Saved filter');
 tap('all');if(!group.hidden)throw Error('Explore reset');
 return [m.project,saved.size,digest];
})()`);
console.log(result);
await rpc('Emulation.setDeviceMetricsOverride',{width:320,height:680,deviceScaleFactor:1,mobile:false});
await rpc('Runtime.evaluate',{expression:"document.getElementById('language').click()"});
await new Promise(r=>setTimeout(r,1400));
const narrow=await check('catalogo/',`(async()=>{
 const q=s=>document.querySelector(s);
 for(let i=0;i<300&&q('#reload').disabled;i++)await new Promise(r=>setTimeout(r,150));
 if(q('#sampleCheck').textContent!=='Probar una descarga')throw Error('Missing translation');
 q('#findApp').value='ejemplo de descarga';q('#findApp').oninput();
 if(!q('#apps .star')?.getAttribute('aria-label').includes('Ejemplo de descarga'))throw Error('Localized sample');
 const b=q('#apps .quick'),row=b.closest('article');
 if(document.documentElement.lang!=='es'||document.documentElement.scrollWidth>320||!b.title.includes('Descargar'))throw Error('Spanish mobile layout '+[document.documentElement.lang,document.documentElement.scrollWidth,b.title]);
 if(b.getBoundingClientRect().right>row.querySelector('.star').getBoundingClientRect().left)throw Error('Buttons overlap');
 row.querySelector('summary').click();
 if(b.offsetWidth||!row.querySelector('details button').offsetWidth)throw Error('Duplicate actions');
 return 'Spanish 320px, accessible shortcut and expanded action verified';
})()`);
console.log(narrow);
if(!process.argv[2]){
 const opened=await rpc('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`(async()=>{
  const input=document.querySelector('#findApp'),button=document.querySelector('#openLocalCode');
  const paste=value=>{input.value=value;input.dispatchEvent(new Event('input'))};
  paste('https://github.com/#sia=invalid');
  if(!button.hidden)throw Error('Invalid link accepted');
  const {release}=await import('../android/release.mjs');
  const code=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(release)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  paste('https://guillermopg89.github.io/boknex/portal/receive.html#package='+code);
  if(button.hidden||document.documentElement.scrollWidth>320)throw Error('Open action');
  setTimeout(()=>button.click(),30);return true;
 })()`});
 if(!opened.result.value)throw Error('Portable link '+opened.result.description);
 await new Promise(r=>setTimeout(r,2200));
 const ok=await rpc('Runtime.evaluate',{expression:"location.hostname==='127.0.0.1'&&location.pathname.endsWith('/portal/receive.html')&&!location.hash&&!document.getElementById('valid').hidden"});
 if(!ok.result.value)throw Error('Local signature check failed');
 console.log('Verified signed link locally with GitHub blocked');
}
}finally{server.close();clearTimeout(timer);await rpc('Browser.close').catch(()=>b.kill());await exit;await new Promise(r=>setTimeout(r,700));await fs.promises.rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:300}).catch(e=>console.warn('Temporary browser cleanup',e.code))}
