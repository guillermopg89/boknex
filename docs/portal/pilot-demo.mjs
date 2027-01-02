// A local, synthetic rehearsal. Never connects, publishes, exports a key or counts adoption.
import {normalizeManifest} from './manifest-schema.mjs';
import {inspectPackage,receivePackage} from './receive.mjs';
import {buildBinaryDelta,receiveDeltaPackage} from './binary-delta.mjs';
import {sha} from '../catalogo/download.js';
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
async function digest(blob){return sha(new Uint8Array(await blob.arrayBuffer()))}
export async function runPilotDemo(){
 const first=new Uint8Array(512*1024);let x=1234567;
 for(let i=0;i<first.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;first[i]=x&255}
 const next=first.slice();next.fill(66,400*1024,448*1024);
 const base=new Blob([first]),target=new Blob([next]);
 const delta=await buildBinaryDelta(base,target);
 if(!delta)throw Error('No smaller local patch');
 const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const spki=new Uint8Array(await crypto.subtle.exportKey('spki',key.publicKey));
 const publicPem='-----BEGIN PUBLIC KEY-----\n'+btoa(String.fromCharCode(...spki))+'\n-----END PUBLIC KEY-----\n';
 const expiresAt=new Date(Date.now()+15*60*1000).toISOString();
 const project='offline-demo';
 const objects=new Map();
 async function pack(blob,id,name,sequence,releaseProject){
  objects.set(id,blob);
  const manifest=normalizeManifest({schema:1,project:releaseProject,version:'1.0.'+sequence,sequence,expiresAt,artifact:{name,bytes:blob.size,sha256:await digest(blob),indexer:'https://sia.storage',objectId:id,sharingSeed:hex(crypto.getRandomValues(new Uint8Array(32)))}});
  const signature=hex(await crypto.subtle.sign('Ed25519',key.privateKey,new TextEncoder().encode(JSON.stringify(manifest))));
  return {schema:1,publicPem,envelope:{manifest,signature}};
 }
 const basePackage=await pack(base,'local-synthetic-base','sample.bin',1,project);
 const targetPackage=await pack(target,'local-synthetic-target','sample.bin',2,project);
 const patchPackage=await pack(delta.blob,'local-synthetic-patch','sample.srd',2,project+'-from-1');
 async function* open(a){const b=objects.get(a.objectId);if(!b)throw Error('Unknown local sample');yield new Uint8Array(await b.arrayBuffer())}
 const verifiedBase=await receivePackage(basePackage,{open});
 const verifiedFull=await receivePackage(targetPackage,{open});
 const targetSha256=targetPackage.envelope.manifest.artifact.sha256;
 if(await digest(verifiedBase)!==basePackage.envelope.manifest.artifact.sha256||await digest(verifiedFull)!==targetSha256)throw Error('Local full verification failed');
 const pin=(await inspectPackage(basePackage)).fingerprint;
 const options={basePackage,targetPackage,patchPackage,baseFile:verifiedBase,pin,project,minimumSequence:2};
 const result=await receiveDeltaPackage({...options,open});
 if(await digest(result.blob)!==targetSha256)throw Error('Local reconstruction failed');
 const corrupt=new Uint8Array(await delta.blob.arrayBuffer());corrupt[corrupt.length-1]^=1;
 let tamperRejected=false;
 try{await receiveDeltaPackage({...options,open:async function*(a){if(a.objectId!=='local-synthetic-patch')throw Error('Unexpected artifact');yield corrupt}})}catch(e){if(e.message!=='Artifact integrity failure')throw e;tamperRejected=true}
 if(!tamperRejected)throw Error('Tampering accepted');
 return {mode:'offline-synthetic',transfer:'none',signedVersions:2,verified:true,tamperRejected,baseBytes:base.size,fullBytes:target.size,patchBytes:result.received,savedBytes:result.saved,targetSha256};
}