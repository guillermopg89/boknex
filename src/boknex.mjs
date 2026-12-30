#!/usr/bin/env node
import {openAsBlob,readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {publishArtifact,requiredStorage,MAX_PUBLISH_BYTES} from '../docs/portal/publisher.mjs';
import {releaseTrackProject,normalizeManifest} from '../docs/portal/manifest-schema.mjs';
import {unlock} from '../docs/portal/vault.mjs';
import {suggestRelease} from '../docs/portal/projects.mjs';
import {publishSia,priorRelease} from '../docs/portal/sia-channel.mjs';

export function nativeSession(lib,sdk){
 const key=k=>({raw:k,seed:()=>Buffer.from(k.seed()).toString('hex')});
 const account={
  account:()=>sdk.account(),
  sharingKeys:async(o,n)=>(await sdk.sharingKeys(o,n)).map(r=>({description:r.description,get key(){return key(r.key)}})),
  createSharingKey:async(...args)=>key(await sdk.createSharingKey(...args)),
  revokeSharingKey:k=>sdk.revokeSharingKey(k.raw),
  upload:async(...args)=>{
   const raw=await sdk.upload(...args);
   return {raw,size:()=>Number(raw.size()),id:()=>raw.id(),updateMetadata:b=>raw.updateMetadata(Buffer.from(b))};
  },
  pinObject:o=>sdk.pinObject(o.raw),
  shareObject:(k,o)=>sdk.shareObject(k.raw,o.raw),
  unshareObject:(k,id)=>sdk.unshareObject(k.raw,id),
  deleteObject:id=>sdk.deleteObject(id)
 };
 const load=async()=>({SharedSdk:{connect:async(u,s)=>{
  const client=await lib.SharedSdk.connect(u,Buffer.from(s,'hex'));
  return {
   object:id=>client.object(id),
   objectSummaries:(o,n)=>client.objectSummaries(o,n),
   download:(obj,options={})=>{
    const opts={...options};
    for(const k of ['offset','length'])if(opts[k]!==undefined)opts[k]=BigInt(opts[k]);
    return client.download(obj,opts);
   }
  };
 }}});
 return {lib,load,account};
}

async function connect(){
 const {BOKNEX_VAULT,BOKNEX_PASSWORD,BOKNEX_APP_KEY,BOKNEX_APP_ID}=process.env;
 if(!BOKNEX_VAULT||!BOKNEX_PASSWORD||![BOKNEX_APP_KEY,BOKNEX_APP_ID].every(x=>/^[0-9a-f]{64}$/i.test(x||'')))throw Error('Missing vault or existing Sia app credentials');
 const {signer}=await unlock(new Blob([readFileSync(BOKNEX_VAULT)]),BOKNEX_PASSWORD);
 const lib=await import('@siafoundation/sia-storage');
 await lib.initSia();
 const builder=new lib.Builder('https://sia.storage',{id:Buffer.from(BOKNEX_APP_ID,'hex'),name:'Boknex Studio',description:'Publisher-controlled software releases',serviceUrl:'http://localhost:5173'});
 const sdk=await builder.connected(new lib.AppKey(Buffer.from(BOKNEX_APP_KEY,'hex')));
 if(!sdk)throw Error('Sia account unavailable');
 return {...nativeSession(lib,sdk),signer};
}

export async function publish(args,session=connect){
 const options={confirm:{type:'boolean'}};
 for(const k of ['version','track','project','notes','max-mib','sequence'])options[k]={type:'string'};
 const {positionals:[cmd,path,...rest],values:v}=parseArgs({args,options,allowPositionals:true});
 if(cmd!=='publish'||!path||rest.length)throw Error('Usage: boknex publish FILE [--track beta] [--confirm --max-mib 80]');
 const file=await openAsBlob(path);
 Object.defineProperty(file,'name',{value:basename(path)});
 if(file.size>MAX_PUBLISH_BYTES)throw Error('Limit: 20 GiB');
 const hint=suggestRelease(file.name,[]);
 const project=releaseTrackProject(v.project??hint.project,v.track??'stable');
 const storageMiB=requiredStorage(file.size,true)/1048576;
 const metadata={schema:1,project,version:v.version??hint.version,sequence:Number(v.sequence??1),expiresAt:new Date(Date.now()+30*86400000).toISOString()};
 if(v.notes)Object.assign(metadata,{schema:2,details:{notes:v.notes,platform:'any',architecture:'any'}});
 normalizeManifest({...metadata,artifact:{name:file.name,bytes:file.size,objectId:'pending',sha256:'0'.repeat(64),sharingSeed:'0'.repeat(64),indexer:'https://sia.storage'}});
 if(!v.confirm)return {preview:true,project,version:metadata.version,sequence:v.sequence?metadata.sequence:'auto',storageMiB};
 const cap=Number(v['max-mib']);
 if(!Number.isSafeInteger(cap)||cap<storageMiB)throw Error('Set --max-mib to cover '+storageMiB+' MiB');
 const ctx=await session();
 const pin=createHash('sha256').update(Buffer.from(ctx.signer.publicPem.replace(/-----[^-]+-----|\s/g,''),'base64')).digest('hex');
 const prior=await priorRelease(ctx.account,pin,project,ctx.load);
 if(prior){
  if(v.sequence===undefined)metadata.sequence=prior.sequence+1;
  if(metadata.sequence<=prior.sequence)throw Error('Stale sequence');
  if(!v.version&&hint.version==='1.0.0'&&prior.version!=='1.0.0')throw Error('Specify --version');
 }
 const {envelope,publicPem}=await publishArtifact({...ctx,file,metadata,includeListing:true,profile:'one-slab'});
 const store={getItem:()=>null,setItem(){}};
 const channel=await publishSia({...ctx,pkg:{schema:1,envelope,publicPem},store});
 return {...metadata,storageMiB,link:'#sia='+channel,sha256:envelope.manifest.artifact.sha256};
}
if(import.meta.main){
 try{console.log(JSON.stringify(await publish(process.argv.slice(2))))}
 catch(e){console.error(process.argv.includes('--confirm')?'Publication stopped. Check credentials, version, cap and Sia storage before retrying.':e.message);process.exitCode=1}
}
