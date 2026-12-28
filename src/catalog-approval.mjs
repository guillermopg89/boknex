import {createHash,createPublicKey,sign,verify} from 'node:crypto';
import {mkdir,writeFile,copyFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {destination,normalizeListings,verifyListings} from '../docs/catalogo/listings.js';
import {releases} from '../docs/catalogo/download.js';
import {publicApp,inspectProof} from '../docs/portal/proof.js';
import {reviewProof} from './public-review.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=v=>hash(JSON.stringify(v));
const bytes=(domain,data)=>Buffer.from(domain+'\n'+JSON.stringify(data));
const pack=(domain,data,key)=>({data,signature:sign(null,bytes(domain,data),key).toString('base64')});
const keyId=k=>createPublicKey(k).export({format:'der',type:'spki'}).toString('base64');
const history='boknex-review-history-v1';
const transient={getItem:()=>null,setItem:()=>{}};
const record=e=>({id:e.id,project:e.project,publisher:e.publisher,sequence:e.envelope.manifest.sequence});
async function validate(listings,downloads,key,now){
 const pk=keyId(key);
 await verifyListings(listings,pk,{revision:0});
 await releases(downloads,pk,transient,now);
 const ids=new Set(),projects=new Set();
 for(const e of downloads.data.entries){
  if(e.transport!=='https'||ids.has(e.id)||projects.has(e.project)||!listings.data.apps.some(a=>a.id===e.id))throw Error('Ambiguous catalog');
  ids.add(e.id);projects.add(e.project);
 }
}
function seal(listings,downloads,records,event,parent,key){
 const ledger=pack(history,{listings:digest(listings),downloads:digest(downloads),records,event,parent},key);
 return {listings,downloads,ledger,head:digest(ledger)};
}
// Run once on a known-good catalog. Keep the ledger outside of the published site.
export async function initialize({listings,downloads},key){
 await validate(listings,downloads,key,Date.now());
 return seal(listings,downloads,downloads.data.entries.map(record),{action:'initialize'},null,key);
}
export async function stage(state,head,key,decision){
 const {ledger,listings,downloads}=state;
 if(head!==digest(ledger)||!verify(null,bytes(history,ledger.data),createPublicKey(key),Buffer.from(ledger.signature,'base64'))||
    ledger.data.listings!==digest(listings)||ledger.data.downloads!==digest(downloads))throw Error('History mismatch');
 await validate(listings,downloads,key,0);
 const records=structuredClone(ledger.data.records),apps=structuredClone(listings.data.apps),entries=structuredClone(downloads.data.entries);
 const {action,id}=decision;
 const idx=apps.findIndex(a=>a.id===id),j=entries.findIndex(e=>e.id===id),old=records.find(r=>r.id===id);
 let event={action,id,at:new Date().toISOString()},artifact;
 if(action==='list'||action==='unlist'){
  if(decision.reviewed!==true||old||j>=0)throw Error('Listing decision refused');
  if(action==='list'){
   const app=publicApp(decision.app);
   const source=app.url.startsWith('https://github.com/')?'github':'play';
   if(idx>=0||destination({id,source})!==app.url||records.some(r=>r.id.toLowerCase()===id.toLowerCase()))throw Error('Reserved or mismatched ID');
   apps.push({id,name:app.name,author:app.author,category:decision.android===true?'Android':'App',description:app.description,source});
  }else{
   if(idx<0||decision.expectedDigest!==digest(apps[idx]))throw Error('Stale listing');
   apps.splice(idx,1);
  }
  const next=pack('boknex-list-v1',normalizeListings({schema:1,revision:listings.data.revision+1,apps}),key);
  if(Buffer.byteLength(JSON.stringify(next))>131072)throw Error('Feed size exceeded');
  await validate(next,downloads,key,Date.now());
  return seal(next,downloads,records,event,head,key);
 }
 if(action==='withdraw'){
  if(!old||old.withdrawn||idx<0||j<0||decision.sequence!==old.sequence)throw Error('Stale withdrawal');
  apps.splice(idx,1);entries.splice(j,1);old.withdrawn=true;
 }else if(action==='approve'||action==='adopt'){
  const {proof,file,pin,receipt}=decision;
  const {entry}=await inspectProof(proof);
  if(entry.id!==id||records.some(r=>r.id!==id&&(r.project===entry.project||r.id.toLowerCase()===id.toLowerCase())))throw Error('Identity conflict');
  // Bind the existing listing only to the independently reviewed public APK.
  const approvedArchive=action==='approve'&&idx>=0&&j<0&&!old&&id==='guillermopg89/bobak-pro-releases'&&
   apps[idx].source==='github'&&apps[idx].name==='Bobak Pro'&&apps[idx].author==='guillermopg89'&&
   receipt==='59315310b248b4af055f9c218b074a1485e1285f9edf3f5efb67b0fd1ad550b2'&&
   pin==='d646828acdecbe162a43ea42118a72dfef65802081ce5e3fd0aab462c13fb1ab'&&
   entry.envelope.manifest.artifact.sha256==='3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee';
  if(action==='adopt'){
   if(!old||old.receipt||j<0||digest(entries[j])!==digest(entry))throw Error('Only unchanged existing releases may be adopted');
  }else if(old?.withdrawn||(!old&&idx>=0&&!approvedArchive))throw Error('Reserved listing');
  const checked=await reviewProof(proof,file,pin,receipt,action==='adopt'?null:old??null);
  const a=entry.envelope.manifest.artifact;
  const reviewedReader=old?.receipt&&id==='guillermopg89/boknex'&&entry.project==='boknex-reader-web'&&
   entry.publisher==='MCowBQYDK2VwAyEABOXUIWTTbLvI3dEmlW2oiCjfWVeemsNI0fiOT7C+UNE='&&
   a.name==='Boknex-Reader-1.0.2.html'&&a.sha256==='439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e';
  if(action!=='adopt'&&!reviewedReader&&!approvedArchive&&!/\.(?:zip|tar\.gz)$/i.test(a.name))throw Error('Only non-active release archives permitted');
  const {name,author,url,description}=checked.app;
  const listing={id,name,author,category:apps[idx]?.category??'App',description,source:url.startsWith('https://github.com/')?'github':'play'};
  if(idx<0)apps.push(listing);else apps[idx]=listing;
  if(j<0)entries.push(entry);else entries[j]=entry;
  const next={...checked.candidate,receipt};
  if(old)Object.assign(old,next);else records.push(next);
  event={...event,receipt,pin,sequence:next.sequence};
  artifact={file,sha256:a.sha256,name:a.name};
 }else throw Error('Explicit decision required');
 const l=pack('boknex-list-v1',normalizeListings({schema:1,revision:listings.data.revision+1,apps}),key);
 const d=pack('boknex-delivery-v1',{revision:downloads.data.revision+1,entries,expiresAt:new Date(Date.now()+180*86400000).toISOString()},key);
 if([l,d].some(x=>Buffer.byteLength(JSON.stringify(x))>131072))throw Error('Feed size exceeded');
 await validate(l,d,key,Date.now());
 return {...seal(l,d,records,event,head,key),artifact};
}
// Stages a new directory only. Copy the contents of public/ into a reviewed deployment.
export async function writeStage(dir,result){
 const {artifact,ledger,listings,downloads,head}=result;
 if(head!==digest(ledger)||digest(listings)!==ledger.data.listings||digest(downloads)!==ledger.data.downloads)throw Error('Stage changed');
 await mkdir(dir,{mode:0o700});
 const folder=join(dir,'public');await mkdir(folder);
 if(artifact){
  const a=downloads.data.entries.find(e=>e.id===ledger.data.event.id)?.envelope.manifest.artifact;
  if(!a||a.sha256!==artifact.sha256||a.name!==artifact.name)throw Error('Wrong artifact');
  const base=join(folder,'files',a.sha256);await mkdir(base,{recursive:true});
  const out=join(base,a.name);await copyFile(artifact.file,out);
  if(hash(await readFile(out))!==a.sha256)throw Error('Changed during staging');
 }
 for(const [name,value] of [['listings',listings],['downloads',downloads]])await writeFile(join(folder,name+'.json'),JSON.stringify(value),{flag:'wx'});
 await writeFile(join(dir,'ledger.json'),JSON.stringify(ledger),{mode:0o600,flag:'wx'});
 await writeFile(join(dir,'head.txt'),head,{mode:0o600,flag:'wx'});
}
