import {inspectPackage,receivePackage} from './receive.mjs';
import {sha} from '../catalogo/download.js';

// Explicit opt-in only. The caller must provide independently pinned publisher identity,
// approved project/sequence, the exact old file and all three signed packages.
// This candidate is bounded to small files and never writes or installs anything.
export const binaryDeltaLimit=32*1024**2;
const MIN=16384,MAX=262144,HEADER=80;
const hex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
export async function receiveDeltaPackage({basePackage,targetPackage,patchPackage,baseFile,pin,project,minimumSequence,open,progress,now=Date.now}){
 if(typeof pin!=='string'||!/^[0-9a-f]{64}$/.test(pin)||typeof project!=='string'||!Number.isSafeInteger(minimumSequence)||minimumSequence<1||!(baseFile instanceof Blob))throw Error('Explicit trusted update and base required');
 const time=now();
 const rows=await Promise.all([basePackage,targetPackage,patchPackage].map(p=>inspectPackage(p,time)));
 if(rows.some(r=>r.fingerprint!==pin))throw Error('Unexpected publisher');
 const [base,target,patch]=rows.map(r=>r.manifest);
 const a=base.artifact,b=target.artifact,c=patch.artifact;
 const live=()=>{if(rows.some(r=>Date.parse(r.manifest.expiresAt)<=now()))throw Error('Expired')};
 if(base.project!==project||target.project!==project||target.sequence<minimumSequence||target.sequence<=base.sequence||patch.project!==project+'-from-'+base.sequence||patch.sequence!==target.sequence||patch.version!==target.version||!c.name.endsWith('.srd')||c.bytes<HEADER+8||c.bytes>=b.bytes||[a,b,c].some(x=>x.bytes>binaryDeltaLimit)||baseFile.size!==a.bytes)throw Error('Invalid patch relationship or size');
 live();
 const old=new Uint8Array(await baseFile.arrayBuffer());
 if(await sha(old)!==a.sha256)throw Error('Wrong base');
 live();
 const blob=await receivePackage(patchPackage,{open,progress,now});
 const data=new Uint8Array(await blob.arrayBuffer());
 if(data.length!==c.bytes||await sha(data)!==c.sha256)throw Error('Patch integrity');
 live();
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
 if(new TextDecoder().decode(data.subarray(0,8))!=='SIADELT1'||view.getUint32(8,true)!==a.bytes||view.getUint32(12,true)!==b.bytes||hex(data.subarray(16,48))!==a.sha256||hex(data.subarray(48,80))!==b.sha256)throw Error('Wrong base or signed target');
 const result=new Uint8Array(b.bytes);let pos=HEADER,produced=0;
 while(pos<data.length){
  live();if(pos+8>data.length)throw Error('Truncated patch');
  const offset=view.getUint32(pos,true),n=view.getUint32(pos+4,true);pos+=8;
  if(!n||n>MAX||produced+n>b.bytes||(n<MIN&&produced+n!==b.bytes))throw Error('Invalid patch block');
  if(offset===0xffffffff){if(pos+n>data.length)throw Error('Truncated literal');result.set(data.subarray(pos,pos+n),produced);pos+=n;}
  else{if(offset+n>a.bytes)throw Error('Invalid copy range');result.set(old.subarray(offset,offset+n),produced);}
  produced+=n;
 }
 if(produced!==b.bytes||await sha(result)!==b.sha256)throw Error('Target integrity');
 live();return {blob:new Blob([result],{type:'application/octet-stream'}),received:c.bytes,saved:b.bytes-c.bytes};
}
export const binaryDeltaProfiles=Object.freeze({default:65535,fine:32767,dense:8191,compact:2047});
let gearPromise;
const gearTable=()=>gearPromise??=Promise.all(Array.from({length:256},async(_,i)=>new DataView(await crypto.subtle.digest('SHA-256',Uint8Array.of(i))).getUint32(0,true)));
async function* chunks(data,mask,gear){
 for(let start=0;start<data.length;){let end=start,h=0;while(end<data.length&&end-start<MAX){h=((h<<1)+gear[data[end++]])>>>0;if(end-start>=MIN&&(h&mask)===0)break;}const bytes=data.subarray(start,end);yield {offset:start,bytes,digest:await sha(bytes)};start=end;}
}
// Returns a candidate patch or null when the full artifact is no larger.
// This only builds a file; Studio must sign and publish it independently.
export async function buildBinaryDelta(baseFile,targetFile,{profile='dense'}={}){
 if(!Object.hasOwn(binaryDeltaProfiles,profile)||[baseFile,targetFile].some(f=>!(f instanceof Blob)||f.size<1||f.size>binaryDeltaLimit))throw Error('Invalid delta input');
 const [old,next]=await Promise.all([baseFile,targetFile].map(async f=>new Uint8Array(await f.arrayBuffer())));
 const [baseSha256,targetSha256]=await Promise.all([sha(old),sha(next)]);
 if(baseSha256===targetSha256||next.length<=HEADER+8)return null;
 const mask=binaryDeltaProfiles[profile],gear=await gearTable(),index=new Map();
 for await(const part of chunks(old,mask,gear))if(!index.has(part.digest))index.set(part.digest,part.offset);
 const header=new Uint8Array(HEADER),view=new DataView(header.buffer);header.set(new TextEncoder().encode('SIADELT1'));view.setUint32(8,old.length,true);view.setUint32(12,next.length,true);
 const unhex=s=>Uint8Array.from(s.match(/../g),n=>parseInt(n,16));header.set(unhex(baseSha256),16);header.set(unhex(targetSha256),48);
 const parts=[header];let size=HEADER;
 for await(const part of chunks(next,mask,gear)){
  const offset=index.get(part.digest),record=new Uint8Array(8),v=new DataView(record.buffer);v.setUint32(0,offset??0xffffffff,true);v.setUint32(4,part.bytes.length,true);parts.push(record);size+=8;
  if(offset===undefined){parts.push(part.bytes);size+=part.bytes.length}
  if(size>=next.length)return null;
 }
 const blob=new Blob(parts,{type:'application/octet-stream'});
 if(blob.size!==size)throw Error('Invalid patch length');
 return {blob,profile,baseSha256,targetSha256,patchSha256:await sha(new Uint8Array(await blob.arrayBuffer())),saved:next.length-size};
}