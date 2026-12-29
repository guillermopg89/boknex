import {inspectPackage} from './package-check.mjs';
export {inspectPackage};
import {hashStream} from './stream-hash.mjs';
import {openSharedStream} from './publisher.mjs';

export const memoryLimit=128*1024**2;
export function decodePackage(code){
 if(!/^[a-zA-Z0-9_-]{1,8183}$/.test(code))throw Error('Invalid link');
 const bytes=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function receivePackage(p,{open=openSharedStream,handle,progress=()=>{},now=Date.now}={}){
 const {manifest}=await inspectPackage(p,now()),a=manifest.artifact;
 if(a.bytes>memoryLimit&&!handle)throw Error('Disk required');
 const valid=()=>{if(!(Date.parse(manifest.expiresAt)>now()))throw Error('Expired')};
 const sink=handle?await handle.createWritable({keepExistingData:false}):null;
 const parts=[];
 try{
  valid();
  async function* read(){
   for await(const part of open(a)){
    valid();
    yield part;
    if(sink)await sink.write(part);else parts.push(new Blob([part]));
   }
  }
  await hashStream(read(),{expectedBytes:a.bytes,expectedHash:a.sha256,onProgress:progress});
  valid();
  if(sink){await sink.close();return null}
  return new Blob(parts,{type:'application/octet-stream'});
 }catch(e){
  if(sink)try{await sink.abort()}catch{}
  throw e;
 }
}
