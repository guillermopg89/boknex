// Read-only disaster recovery rehearsal from a trusted standalone launcher.
// Run from a checkout of the intended release: node src/check-sia-recovery.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {release} from '../docs/android/release.mjs';
import {portablePackage} from '../docs/portal/portable.mjs';
import {betaPackage} from '../docs/catalogo/beta.mjs';
import {checkArtifact,allowedSiaHost} from './recovery-guard.mjs';

const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
if(!existsSync(chrome))throw Error('Set CHROME_PATH to a Chrome executable');
const root=await fs.mkdtemp(join(tmpdir(),'boknex-recovery-'));
const downloads=join(root,'downloads'),boot=join(root,'boot'),recovered=join(root,'recovered');
await Promise.all([downloads,boot,recovered].map(x=>fs.mkdir(x)));
const launch=join(boot,'Boknex-Start.html'),source=new URL('../docs/Boknex-Start.html',import.meta.url);
await fs.copyFile(source,launch);
const digest=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
const launchSha=await digest(launch);
const declared=(await fs.readFile(new URL('../README.md',import.meta.url),'utf8')).match(/Boknex-Start[.]html\]\([^)]*\) \(SHA-256 ([a-f0-9]{64})\)/)?.[1];
assert.equal(launchSha,declared,'Trusted launcher bytes differ from published digest');

const rules='MAP * ~NOTFOUND, EXCLUDE sia.storage, EXCLUDE *.sia.storage, EXCLUDE *.sia.host, EXCLUDE localhost, EXCLUDE 127.0.0.1';
const b=spawn(chrome,['--headless=new','--host-resolver-rules='+rules,'--disable-background-networking','--no-first-run','--remote-debugging-pipe','--user-data-dir='+join(root,'browser')],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let seq=0,buf='',sessionId;const callbacks=new Map(),origins=new Set(),violations=new Set(),transport=new Map(),blocked=new Set();
let server;
function checkRemote(raw){try{
 const u=new URL(raw);
 if(!['https:','http:'].includes(u.protocol)||['127.0.0.1','localhost'].includes(u.hostname))return;
 origins.add(u.origin);
 if(!allowedSiaHost(u.hostname))violations.add(u.origin);
}catch{}}
function rpc(method,params={},session=sessionId){return new Promise((ok,fail)=>{
 const id=++seq;callbacks.set(id,m=>m.error?fail(Error(method+': '+m.error.message)):ok(m.result));
 b.stdio[3].write(JSON.stringify({id,method,params,...(session?{sessionId:session}:{})})+'\0');
})}
b.stdio[4].on('data',d=>{
 buf+=d;
 while(buf.includes('\0')){
  const i=buf.indexOf('\0'),m=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);
  if(m.id){callbacks.get(m.id)?.(m);callbacks.delete(m.id)}
  if(m.method==='Network.responseReceived'&&m.params.response.status>=200&&m.params.response.status<400)checkRemote(m.params.response.url);
  if(m.method==='Network.webTransportCreated')transport.set(m.params.transportId,m.params.url);
  if(m.method==='Network.webTransportConnectionEstablished')checkRemote(transport.get(m.params.transportId));
 }
});
const exit=new Promise(ok=>b.on('exit',()=>{for(const fn of callbacks.values())fn({error:{message:'Browser exited'}});ok()}));
const timer=setTimeout(()=>b.kill(),5*60*1000);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function js(expression){
 const out=await rpc('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
 if(out.exceptionDetails)throw Error(out.exceptionDetails.exception?.description??out.result?.description??out.exceptionDetails.text);
 return out.result.value;
}
async function navigate(url){
 const r=await rpc('Page.navigate',{url});
 if(r.errorText)throw Error(r.errorText);
 for(let i=0;i<200;i++){
  if(await js('document.readyState==="complete"').catch(()=>false))return;
  await delay(100);
 }
 throw Error('Navigation timed out');
}
async function downloaded(pkg){
 const file=join(downloads,pkg.envelope.manifest.artifact.name);
 for(let i=0;i<300;i++){
  if(existsSync(file))return checkArtifact(file,pkg);
  await delay(100);
 }
 throw Error('Download not saved: '+pkg.envelope.manifest.artifact.name);
}

try{
 const {targetId}=await rpc('Target.createTarget',{url:'about:blank'});
 sessionId=(await rpc('Target.attachToTarget',{targetId,flatten:true})).sessionId;
 await rpc('Network.enable');
 await rpc('Network.setCacheDisabled',{cacheDisabled:true});
 await rpc('Runtime.enable');
 await rpc('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
 await rpc('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads},null);
 // Use navigation to distinguish real DNS failure from a mere cross-origin CORS error.
 for(const url of ['https://github.com/','https://cdn.jsdelivr.net/','https://example.com/']){
  const r=await rpc('Page.navigate',{url});
  assert.match(r.errorText??'',/ERR_NAME_NOT_RESOLVED|ERR_DNS|ERR_BLOCKED_BY_CLIENT/,url+' was not blocked');
  blocked.add(new URL(url).hostname);
 }
 await navigate(pathToFileURL(launch).href);
 assert.ok(await js('!!document.querySelector("#apk").onclick&&document.documentElement.scrollWidth<=360'));
 const results=[];
 for(const [id,pkg] of [['apk',release],['zip',portablePackage]]){
  const start=Date.now();
  await js('document.getElementById('+JSON.stringify(id)+').onclick()');
  results.push({...await downloaded(pkg),ms:Date.now()-start});
  console.log('Verified from Sia:',results.at(-1).name,results.at(-1).sha256);
 }
 const archive=join(downloads,portablePackage.envelope.manifest.artifact.name);
 if(process.platform==='win32'){
  const ps=s=>"'"+s.replaceAll("'","''")+"'";
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath '+ps(archive)+' -DestinationPath '+ps(recovered)]);
 }else execFileSync('unzip',['-q',archive,'-d',recovered]);
 assert.equal(await digest(join(recovered,'docs','Boknex-Start.html')),launchSha,'Recovered launcher is not the trusted copy');
 assert.equal((await checkArtifact(join(recovered,'docs','android',release.envelope.manifest.artifact.name),release)).sha256,results[0].sha256);
 // Start only the SHA-verified ZIP's Studio, never the source checkout's server.
 const {localStudio}=await import(pathToFileURL(join(recovered,'src','local-studio.mjs')).href);
 server=localStudio().listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port+'/boknex/';
 await navigate(base+'portal/publish.html?try');
 const sample=await js('(async()=>{await document.getElementById("sample").onclick();return document.getElementById("trialStatus").textContent})()');
 assert.match(sample,/Signature verified/);
 await navigate(base+'catalogo/');
 const catalog=await js('(async()=>{for(let i=0;i<300&&document.querySelector("#reload").disabled;i++)await new Promise(r=>setTimeout(r,150));const row=document.querySelector("[data-app=\\"com.guillermo.trinab\\"]");if(!row)throw Error("TriNab missing");return [...document.querySelectorAll("#apps summary[data-app]")].map(x=>x.dataset.app)})()');
 assert.deepEqual(catalog,['com.guillermo.trinab']);
 const logo=await js('(()=>{const img=document.querySelector("[data-app=\\"com.guillermo.trinab\\"] img");return !!img&&img.complete&&img.naturalWidth>0})()');
 const begin=Date.now();
 await js('document.querySelector("[data-app=\\"com.guillermo.trinab\\"]").closest("details").querySelector(".links button").onclick()');
 results.push({...await downloaded(betaPackage),ms:Date.now()-begin});
 assert.equal(violations.size,0,'Unexpected remote origins: '+[...violations].join(', '));
 const report=JSON.stringify({checkedAt:new Date().toISOString(),scope:'cold-browser-to-verified-restored-portable-to-public-app',initialTrustedFile:'Boknex-Start.html',launcherSha256:launchSha,blocked:[...blocked],allowedRemoteOrigins:[...origins].sort(),restoredCatalog:catalog,restoredStudioSample:true,restoredLauncherMatches:true,embeddedAndroidMatches:true,restoredCatalogIcon:logo,results,externalAdoption:false,networkWrites:false,installed:false},null,2);
 const reportArg=process.argv.indexOf('--report');if(reportArg>0){assert.ok(process.argv[reportArg+1]);await fs.writeFile(resolve(process.argv[reportArg+1]),report+'\n',{flag:'wx'})}
 console.log(report);
}finally{
 server?.close();clearTimeout(timer);
 await rpc('Browser.close',{},null).catch(()=>b.kill());await exit;
 await delay(1000);await fs.rm(root,{recursive:true,force:true,maxRetries:5});
}
