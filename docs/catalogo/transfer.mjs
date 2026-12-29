import {assemble} from './blocks.mjs';

// The caller provides a verified catalog route and a trusted SDK loader.
// This module has no browser UI or Android bridge dependencies.
export async function transfer(reader,blocks,{load,cache=null,report=()=>{}}){
 const a=reader.artifact;
 if(a.indexer!=='https://sia.storage'||!(/^[a-f0-9]{64}$/).test(a.sharingSeed)||/^0+$/.test(a.sharingSeed))throw Error('Invalid Sia route');
 let shared,obj,reused=0;
 try{
  const bytes=await assemble(reader,blocks,async(offset,length)=>{
   if(!shared){
    const sdk=await load();
    shared=await sdk.SharedSdk.connect(a.indexer,a.sharingSeed);
    obj=await shared.object(a.objectId);
    if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Different object');
   }
   const data=new Uint8Array(length);let n=0;
   for(let attempt=0;attempt<2;attempt++){
    if(Date.now()>=reader.deadline)throw Error('Expired');
    try{
     for await(const part of shared.download(obj,{offset:offset+n,length:length-n,maxBufferedChunks:1})){
    if(!part.length||part.length+n>length)throw Error('Range overflow');
      data.set(part,n);n+=part.length;
     }
     break;
    }catch(error){
     if(attempt||!n||n===length||error.name==='AbortError'||error.message==='Range overflow')throw error;
    }
   }
   if(n!==length)throw Error('Incomplete range');
   return data;
  },cache,(done,saved)=>{reused=saved;report(done,saved)},32);
  return {bytes,reused};
 }finally{obj?.free?.();shared?.free?.()}
}
