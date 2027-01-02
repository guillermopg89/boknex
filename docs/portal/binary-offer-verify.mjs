import {inspectPackage} from './package-check.mjs';
import {exactKeys} from './manifest-schema.mjs';
export const binaryDeltaLimit=32*1024**2;
const utf=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const decode=s=>Uint8Array.from(atob(s.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
const validPin=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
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
 const pin=hex(await crypto.subtle.digest('SHA-256',decode(signer.publicPem)));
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
