import {inspectPackage} from './package-check.mjs';
import {loadSia} from './sdk.mjs';
const endpoint='https://sia.storage', utf=new TextEncoder();
const parse=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
const format=/^([a-f0-9]{64})\/([a-f0-9]{64})(?:\/([a-z0-9][a-z0-9-]{0,62}))?$/;
const max=16384;
export function channelParts(path){
 const match=typeof path==='string'&&path.match(format);
 if(!match||/^0+$/.test(match[1]))throw Error('Bad Sia link');
 return match.slice(1);
}
export async function catalog(client,pin){
 const latest=new Map();
 for(let offset=0;offset<=1000;){
  const rows=await client.objectSummaries(offset,50);
  if(!rows.length)return latest;
  offset+=rows.length;
  try{
   for(const row of rows){
    const data=row.metadata;
    if(!data.length||data.length>max||Number(row.size)!==data.length)throw Error('Invalid entry');
    const pkg=parse(data),{manifest:m,fingerprint}=await inspectPackage(pkg,0);
    if(fingerprint!==pin)throw Error('Key mismatch');
    const prior=latest.get(m.project);
    if(prior?.sequence===m.sequence&&prior.signature!==pkg.envelope.signature)throw Error('Conflicting releases');
    if(!prior||prior.sequence<m.sequence)latest.set(m.project,{id:row.id,sequence:m.sequence,signature:pkg.envelope.signature,manifest:m});
   }
  }finally{for(const r of rows)r.free?.()}
 }
 throw Error('Catalog too large');
}
export async function resolveSia(path,store,load=loadSia){
 const [seed,pin,project]=channelParts(path);
 const sdk=await load(),client=await sdk.SharedSdk.connect(endpoint,seed);
 let obj;
 try{
  const entries=await catalog(client,pin);
  if(!project)return [...entries.values()].map(x=>x.manifest).filter(m=>Date.parse(m.expiresAt)>Date.now());
  const entry=entries.get(project);
  if(!entry||Date.parse(entry.manifest.expiresAt)<=Date.now())throw Error('Unavailable');
  obj=await client.object(entry.id);
  const size=Number(obj.size());
  if(obj.id()!==entry.id||!Number.isSafeInteger(size)||size<1||size>max)throw Error('Bad reference');
  const bytes=new Uint8Array(size);let n=0;
  for await(const part of client.download(obj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>size)throw Error('Invalid length');
   bytes.set(part,n);n+=part.length;
  }
  if(n!==size)throw Error('Truncated');
  const pkg=parse(bytes),checked=await inspectPackage(pkg);
  if(checked.fingerprint!==pin||checked.manifest.project!==project||entry.signature!==pkg.envelope.signature)throw Error('Different release');
  const key='boknex-channel-v1:'+pin+':'+project;
  const last=JSON.parse(store.getItem(key)||'null');
  if(last&&(!Number.isSafeInteger(last.n)||last.n>entry.sequence||last.n===entry.sequence&&last.signature!==entry.signature))throw Error('Stale release');
  store.setItem(key,JSON.stringify({n:entry.sequence,signature:entry.signature}));
  return {pkg,checked};
 }finally{obj?.free?.();client.free?.()}
}
async function ownerKey(account,label){
 let key;
 for(let offset=0;offset<=1000;){
  const rows=await account.sharingKeys(offset,50);
  if(!rows.length)return key;
  offset+=rows.length;
  try{
   for(const row of rows)if(row.description===label){
    if(key)throw Error('Ambiguous channel');
    key=row.key;
   }
  }finally{for(const row of rows)row.free?.()}
 }
 throw Error('Too many shares');
}
export async function publishSia({account,lib,pkg,store,load=loadSia}){
 const {fingerprint:pin,manifest:m}=await inspectPackage(pkg);
 const data=utf.encode(JSON.stringify(pkg));
 if(data.length>max||BigInt((await account.account()).remainingStorage)<41943040n)throw Error('Insufficient catalog space');
 const label='Boknex catalog v1 '+pin;
 let key=await ownerKey(account,label),obj,client;
 const fresh=!key;
 let pinned=false,shared=false;
 try{
  key??=await account.createSharingKey(label);
  const seed=key.seed(),path=seed+'/'+pin+'/'+m.project;
  channelParts(path);
  const sdk=await load();
  client=await sdk.SharedSdk.connect(endpoint,seed);
  const entries=await catalog(client,pin);
  if((entries.get(m.project)?.sequence??0)>=m.sequence)throw Error('Stale release');
  obj=await account.upload(new lib.PinnedObject(),new Blob([data]).stream(),{maxBufferedSlabs:1});
  if(Number(obj.size())!==data.length)throw Error('Incorrect size');
  obj.updateMetadata(data);
  await account.pinObject(obj);pinned=true;
  await account.shareObject(key,obj);shared=true;
  const current=await resolveSia(path,store,load);
  if(current.pkg.envelope.signature!==pkg.envelope.signature)throw Error('Concurrent update');
  return path;
 }catch(e){
  if(shared)await account.unshareObject(key,obj.id());
  if(pinned)await account.deleteObject(obj.id());
  if(fresh&&key)await account.revokeSharingKey(key);
  throw e;
 }finally{obj?.free?.();client?.free?.();key?.free?.()}
}

export async function priorRelease(account,pin,project,load=loadSia){
 const key=await ownerKey(account,'Boknex catalog v1 '+pin);
 if(!key)return;
 let client;
 try{
  client=await (await load()).SharedSdk.connect(endpoint,key.seed());
  return (await catalog(client,pin)).get(project)?.manifest;
 }finally{client?.free?.();key.free?.()}
}
