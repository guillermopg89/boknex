import {extraData} from './extra.mjs';
import {blockSize,assemble,browserBlocks} from '../catalogo/blocks.mjs';
import {sha} from '../catalogo/download.js';
import {loadSia} from './sdk.mjs';
const utf=new TextEncoder();
const payload=(digest,hashes)=>utf.encode(JSON.stringify(['Boknex blocks v1',digest,hashes]));
export async function makeMap(file,digest,signer){
 const hashes=[];
 for(let i=0;i<file.size;i+=blockSize)hashes.push(await sha(await file.slice(i,i+blockSize).arrayBuffer()));
 const sig=await crypto.subtle.sign('Ed25519',signer.privateKey,payload(digest,hashes));
 return utf.encode(JSON.stringify({hashes,sig:btoa(String.fromCharCode(...new Uint8Array(sig)))}));
}
async function verifiedMap(data,pem,a){
 if(!data?.length||data.length>16384)return;
 try{
  const {hashes,sig}=JSON.parse(new TextDecoder().decode(data));
  const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  const key=await crypto.subtle.importKey('spki',decode(pem.replace(/-----[^-]+-----|\s/g,'')),'Ed25519',false,['verify']);
  if(await crypto.subtle.verify('Ed25519',key,decode(sig),payload(a.sha256,hashes)))return hashes;
 }catch{}
}
export async function differential(pkg,{load=loadSia,cache,progress=()=>{}}={}){
 const m=pkg.envelope.manifest,a=m.artifact;
 if(a.bytes>128*blockSize||a.bytes<=blockSize)return;
 let client,obj;
 try{
  client=await (await load()).SharedSdk.connect(a.indexer,a.sharingSeed);
  obj=await client.object(a.objectId);
  if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Incorrect object');
  const hashes=await verifiedMap(await extraData(client,obj),pkg.publicPem,a);
  if(!hashes)return;
  cache??=await browserBlocks().catch(()=>null);
  if(!cache)return;
  let reused=0;
  const bytes=await assemble({artifact:a,deadline:Date.parse(m.expiresAt)},hashes,async(offset,length)=>{
   const buf=new Uint8Array(length);let n=0;
   for await(const part of client.download(obj,{offset,length,maxBufferedChunks:1})){
    if(!part.length||n+part.length>length)throw Error('Bad range');
    buf.set(part,n);n+=part.length;
   }
   if(n!==length)throw Error('Short range');
   return buf;
  },cache,(n,r)=>{reused=r;progress(n,a.bytes)},4);
  return {blob:new Blob([bytes],{type:'application/octet-stream'}),reused};
 }finally{obj?.free?.();client?.free?.()}
}
