import {sha256} from './hash/sha2.js';
export const MAX_STREAM_BYTES=20*1024*1024*1024;
export async function hashStream(stream,{expectedBytes,expectedHash,onProgress=()=>{}}){
 if(!Number.isSafeInteger(expectedBytes)||expectedBytes<1||expectedBytes>MAX_STREAM_BYTES)throw Error('Invalid stream size');
 if(expectedHash!==undefined&&!/^[a-f0-9]{64}$/.test(expectedHash))throw Error('Invalid expected digest');
 const hash=sha256.create();let bytes=0;
 try{
  for await(const chunk of stream){
   if(!(chunk instanceof Uint8Array)||bytes+chunk.byteLength>expectedBytes)throw Error('Unexpected stream length');
   hash.update(chunk);bytes+=chunk.byteLength;onProgress(bytes,expectedBytes);
  }
  if(bytes!==expectedBytes)throw Error('Incomplete stream');
  const digest=Array.from(hash.digest(),v=>v.toString(16).padStart(2,'0')).join('');
  if(expectedHash!==undefined&&digest!==expectedHash)throw Error('Artifact integrity failure');
  return {bytes,sha256:digest};
 }finally{hash.destroy();}
}
