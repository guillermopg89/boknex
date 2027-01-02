import {inspectPackage} from './package-check.mjs';
import {binaryDeltaLimit,receiveDeltaPackage} from './binary-delta.mjs';
import {sha} from '../catalogo/download.js';
import {extraData} from './extra.mjs';
import {loadSia} from './sdk.mjs';
import {exactKeys} from './manifest-schema.mjs';
const utf=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const decode=s=>Uint8Array.from(atob(s.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
const validPin=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validProject=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const identity=m=>[m.project,m.version,m.sequence,m.artifact.bytes,m.artifact.sha256];
const payload=(target,base,patch)=>utf.encode(JSON.stringify(['Boknex binary offer v1',identity(target),base,patch]));
async function verifyRelation(target,basePackage,patchPackage,pin,now){
 const [a,p]=await Promise.all([basePackage,patchPackage].map(x=>inspectPackage(x,0)));
 const base=a.manifest,patch=p.manifest,b=target.artifact;
 if(a.fingerprint!==pin||p.fingerprint!==pin||base.project!==target.project||base.sequence>=target.sequence||patch.project!==target.project+'-from-'+base.sequence||patch.sequence!==target.sequence||patch.version!==target.version||!patch.artifact.name.endsWith('.srd')||patch.artifact.bytes>=b.bytes||[base.artifact,b,patch.artifact].some(x=>x.bytes>binaryDeltaLimit))throw Error('Invalid binary offer relationship');
 if(Date.parse(base.expiresAt)<=now||Date.parse(patch.expiresAt)<=now)return null;
 return {base,patch};
}
export async function createBinaryOffer(target,basePackage,patchPackage,signer,now=Date.now()){
 const pin=await sha(decode(signer.publicPem));
 if(!await verifyRelation(target,basePackage,patchPackage,pin,now))throw Error('Expired binary offer');
 const proof=hex(await crypto.subtle.sign('Ed25519',signer.privateKey,payload(target,basePackage,patchPackage)));
 return {basePackage,patchPackage,proof};
}
export async function readBinaryOffer(targetPackage,bytes,pin,now=Date.now()){
 if(!bytes?.length)return null;
 if(bytes.length>16384)throw Error('Oversized binary offer metadata');
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!Object.hasOwn(raw,'binaryOffer'))return null;
 const {manifest:target,fingerprint}=await inspectPackage(targetPackage,now),offer=raw.binaryOffer;
 exactKeys(offer,['basePackage','patchPackage','proof']);
 if(fingerprint!==pin||!/^[a-f0-9]{128}$/.test(offer.proof))throw Error('Invalid binary offer');
 const key=await crypto.subtle.importKey('spki',decode(targetPackage.publicPem),'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,Uint8Array.from(offer.proof.match(/../g),n=>parseInt(n,16)),payload(target,offer.basePackage,offer.patchPackage)))throw Error('Invalid binary offer signature');
 const checked=await verifyRelation(target,offer.basePackage,offer.patchPackage,pin,now);
 return checked?{...offer,...checked}:null;
}
export async function automaticBinaryUpdate(pkg,{pin,baseStore,load=loadSia,open,progress}){
 const {manifest:m}=await inspectPackage(pkg),a=m.artifact;
 if(!baseStore||a.bytes>binaryDeltaLimit)return null;
 const saved=await baseStore.get(pin,m.project).catch(()=>null);
 if(!saved||saved.sequence>=m.sequence)return null;
 let client,obj,bytes;
 try{client=await (await load()).SharedSdk.connect(a.indexer,a.sharingSeed);obj=await client.object(a.objectId);if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Different target object');bytes=await extraData(client,obj)}finally{obj?.free?.();client?.free?.()}
 const offer=await readBinaryOffer(pkg,bytes,pin);
 if(!offer||offer.base.sequence!==saved.sequence||offer.base.artifact.sha256!==saved.sha256)return null;
 return receiveDeltaPackage({basePackage:offer.basePackage,targetPackage:pkg,patchPackage:offer.patchPackage,baseFile:saved.file,pin,project:m.project,minimumSequence:m.sequence,open,progress});
}
// Keep only the four newest verified, small files. No signing keys or sharing capabilities are retained.
export async function browserBinaryBases(storage=globalThis.caches){
 if(!storage)return null;
 const bin=await storage.open('boknex-binary-bases-v1'),prefix=new URL('./.binary-bases/',import.meta.url).href;
 const route=(pin,project)=>{if(!validPin(pin)||!validProject(project))throw Error('Invalid cache identity');return prefix+pin+'/'+project};
 async function get(pin,project){const response=await bin.match(route(pin,project));if(!response)return null;const sequence=Number(response.headers.get('x-boknex-sequence')),digest=response.headers.get('x-boknex-sha256'),file=await response.blob();if(!Number.isSafeInteger(sequence)||sequence<1||!validPin(digest)||file.size<1||file.size>binaryDeltaLimit||await sha(new Uint8Array(await file.arrayBuffer()))!==digest)return null;return {sequence,sha256:digest,file};}
 return {get,async put(pin,m,file){const key=route(pin,m.project);if(!(file instanceof Blob)||file.size!==m.artifact.bytes||file.size<1||file.size>binaryDeltaLimit||!Number.isSafeInteger(m.sequence)||m.sequence<1||await sha(new Uint8Array(await file.arrayBuffer()))!==m.artifact.sha256)return false;const prior=await get(pin,m.project);if(prior&&prior.sequence>=m.sequence)return false;await bin.delete(key);await bin.put(key,new Response(file,{headers:{'x-boknex-sequence':String(m.sequence),'x-boknex-sha256':m.artifact.sha256}}));const keys=(await bin.keys()).filter(k=>k.url.startsWith(prefix));for(const old of keys.slice(0,Math.max(0,keys.length-4)))await bin.delete(old);return true;},clear:async()=>{for(const k of await bin.keys())if(k.url.startsWith(prefix))await bin.delete(k)}};
}