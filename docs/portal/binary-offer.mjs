import {inspectPackage} from './package-check.mjs';
import {receiveDeltaPackage} from './binary-delta.mjs';
import {sha} from '../catalogo/download.js';
import {extraData} from './extra.mjs';
import {loadSia} from './sdk.mjs';
import {readBinaryOffer,binaryDeltaLimit} from './binary-offer-verify.mjs';
export {createBinaryOffer,readBinaryOffer} from './binary-offer-verify.mjs';
const validPin=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validProject=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,62}$/.test(s);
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