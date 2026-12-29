import {loadSia} from '../portal/sdk.mjs';
import {sha} from './download.js';
export const pointer={"revision":5,"bytes":6120,"sha256":"36bb5fb65e386ea896f3ef5429f39c3dce35df34647229731ef6eea5d1d3b3b3","objectId":"ccbe33b2908ee76327af2b11c270e2d49526a1402b41f37058eb84fbccb4f85f","sharingSeed":"fb440bba61fa046ee11a9e5a73eeda72fb9f65e0deef44d4ea4b1217cd9e12c5"};
import {currentOperator} from './reader-route.mjs';
const utf=new TextEncoder(),parse=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
export const signingBytes=d=>utf.encode('boknex-sia-index-v1\n'+JSON.stringify([d.revision,d.bytes,d.sha256]));
const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export async function verifyHead(d,operator=currentOperator){
 if(!d||!Number.isSafeInteger(d.revision)||d.revision<=pointer.revision||
    !Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>2359296||
    !/^[a-f0-9]{64}$/.test(d.sha256)||typeof d.signature!=='string'||d.signature.length!==88)throw Error('Invalid head');
 const key=await crypto.subtle.importKey('spki',unpack(operator),'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,unpack(d.signature),signingBytes(d)))throw Error('Unsigned update');
 return d;
}
export async function latest(client,prior=pointer,operator=currentOperator){
 let best=prior;
 for(let offset=0;offset<500;){
  const rows=await client.objectSummaries(offset,50);
  if(!rows.length)return best;
  offset+=rows.length;
  try{
   for(const row of rows){
    if(row.id===pointer.objectId)continue;
    const raw=row.metadata;
    if(!raw?.length||raw.length>1024)throw Error('Invalid metadata');
    const d=await verifyHead(parse(raw),operator);
    if(Number(row.size)!==d.bytes)throw Error('Bad size');
    if(d.revision===best.revision&&d.sha256!==best.sha256)throw Error('Conflicting revision');
    if(d.revision>best.revision)best={...d,objectId:row.id};
   }
  }finally{for(const r of rows)r.free?.()}
 }
 throw Error('Catalog history limit');
}
export async function decodeSnapshot(bytes,head=pointer){
 if(bytes.length!==head.bytes||await sha(bytes)!==head.sha256)throw Error('Incorrect catalog');
 const data=parse(bytes),deadline=Date.parse(data.downloads.data.expiresAt);
 if(data.listings.data.revision!==head.revision||data.downloads.data.revision!==head.revision||!(deadline>Date.now()))throw Error('Invalid catalog version');
 return data;
}
async function download(client,head){
 const obj=await client.object(head.objectId);
 try{
  if(obj.id()!==head.objectId||Number(obj.size())!==head.bytes)throw Error('Wrong object');
  const bytes=new Uint8Array(head.bytes);let n=0;
  for await(const part of client.download(obj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>bytes.length)throw Error('Invalid size');
   bytes.set(part,n);n+=part.length;
  }
  return await decodeSnapshot(bytes.subarray(0,n),head);
 }finally{obj.free?.()}
}
const key='boknex-sia-head:'+pointer.sha256;
async function cached(store){
 const record=JSON.parse(store.getItem(key)||'null');
 if(!record)return;
 const head=record.head.revision===pointer.revision?pointer:await verifyHead(record.head);
 return {head,data:await decodeSnapshot(utf.encode(JSON.stringify(record.data)),head)};
}
export async function readSnapshot(load=loadSia,store=globalThis.localStorage){
 let old,client;
 try{old=await cached(store)}catch{}
 try{
  if(old&&globalThis.navigator?.onLine===false)throw Error('Offline');
  const sdk=await load();
  client=await sdk.SharedSdk.connect('https://sia.storage',pointer.sharingSeed);
  const head=await latest(client,old?.head);
  if(old&&head.revision===old.head.revision)return old.data;
  const data=await download(client,head);
  try{
   const current=await cached(store);
   if(current&&current.head.revision>head.revision)return current.data;
   store.setItem(key,JSON.stringify({head,data}));
  }catch{}
  return data;
 }catch(error){
  if(!old)throw error;
  Object.defineProperty(old.data,'offline',{value:true});
  return old.data;
 }finally{client?.free?.()}
}
let pending;
export function siaIndex(){
 return pending??=readSnapshot().finally(()=>pending=null);
}

export async function hasSnapshot(bundle){
 const local=await cached(localStorage);
 return !!local&&JSON.stringify(local.data)===JSON.stringify(bundle);
}
