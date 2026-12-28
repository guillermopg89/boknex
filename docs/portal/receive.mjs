import {normalizeManifest,exactKeys} from './manifest-schema.mjs';
import {hashStream,MAX_STREAM_BYTES} from './stream-hash.mjs';
import {openSharedStream} from './publisher.mjs';

export const memoryLimit=128*1024**2;
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
export function decodePackage(code){
 if(!/^[a-zA-Z0-9_-]{1,8183}$/.test(code))throw Error('Invalid link');
 const bytes=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function inspectPackage(p,now=Date.now()){
 exactKeys(p,['schema','envelope','publicPem']);
 exactKeys(p.envelope,['manifest','signature']);
 if(p.schema!==1||typeof p.publicPem!=='string'||p.publicPem.length>1024||!/^-----BEGIN PUBLIC KEY-----\s+[A-Za-z0-9+/=\s]+-----END PUBLIC KEY-----\s*$/.test(p.publicPem))throw Error('Invalid key');
 const manifest=normalizeManifest(p.envelope.manifest),sig=p.envelope.signature,a=manifest.artifact;
 if(typeof sig!=='string'||!/^[a-f0-9]{128}$/.test(sig)||a.indexer!=='https://sia.storage'||a.objectId==='local-only'||!(/^[a-zA-Z0-9:_-]{1,256}$/).test(a.objectId)||/^0+$/.test(a.sharingSeed)||a.bytes>MAX_STREAM_BYTES||!(Date.parse(manifest.expiresAt)>now))throw Error('Invalid release');
 const spki=Uint8Array.from(atob(p.publicPem.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('spki',spki,'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,Uint8Array.from(sig.match(/../g),s=>parseInt(s,16)),new TextEncoder().encode(JSON.stringify(manifest))))throw Error('Invalid signature');
 return {manifest,fingerprint:hex(await crypto.subtle.digest('SHA-256',spki))};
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
