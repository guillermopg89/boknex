import {loadSia} from '../portal/sdk.mjs';
import {sha} from './download.js';
export const pointer={"revision":5,"bytes":6120,"sha256":"36bb5fb65e386ea896f3ef5429f39c3dce35df34647229731ef6eea5d1d3b3b3","objectId":"ccbe33b2908ee76327af2b11c270e2d49526a1402b41f37058eb84fbccb4f85f","sharingSeed":"fb440bba61fa046ee11a9e5a73eeda72fb9f65e0deef44d4ea4b1217cd9e12c5"};
export async function decodeSnapshot(bytes){
 if(bytes.length!==pointer.bytes||await sha(bytes)!==pointer.sha256)throw Error('Incorrect catalog');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(data.listings.data.revision!==pointer.revision||data.downloads.data.revision!==pointer.revision||Date.parse(data.downloads.data.expiresAt)<=Date.now())throw Error('Invalid catalog version');
 return data;
}
export async function readSnapshot(load=loadSia){
 const sdk=await load();
 const client=await sdk.SharedSdk.connect('https://sia.storage',pointer.sharingSeed);
 let obj;
 try{
  obj=await client.object(pointer.objectId);
  if(obj.id()!==pointer.objectId||Number(obj.size())!==pointer.bytes)throw Error('Wrong object');
  const bytes=new Uint8Array(pointer.bytes);let n=0;
  for await(const part of client.download(obj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>bytes.length)throw Error('Invalid size');
   bytes.set(part,n);n+=part.length;
  }
  return await decodeSnapshot(bytes.subarray(0,n));
 }finally{obj?.free?.();client.free?.()}
}
let pending;
export async function siaIndex(){
 const key='boknex-sia-index:'+pointer.sha256;
 try{
  const saved=localStorage.getItem(key);
  if(saved)return await decodeSnapshot(new TextEncoder().encode(saved));
 }catch{}
 pending??=readSnapshot().finally(()=>pending=null);
 const data=await pending;
 try{localStorage.setItem(key,JSON.stringify(data))}catch{}
 return data;
}
