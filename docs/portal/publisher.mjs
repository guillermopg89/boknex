import {uploadParts} from './upload-checkpoint.mjs';
import {normalizeManifest} from './manifest-schema.mjs';
import {hashStream} from './stream-hash.mjs';
import {createUploadProgress,createReadbackProgress} from './upload-progress.mjs';
import {uploadProfile} from './upload-profile.mjs';
import {resumeStream} from './resume-stream.mjs';
import {loadSia} from "./sdk.mjs";
const MAX_DESKTOP_ARTIFACT_BYTES=20*1024**3;
export const LOGICAL_SLAB_BYTES=40*1024**2;
export const BROWSER_PUBLISH_BYTES=MAX_DESKTOP_ARTIFACT_BYTES;
export const BROWSER_DISK_BYTES=2*1024**3;
export const MAX_PLANNING_BYTES=1024**4; // Offline estimates only; never authorizes transfers.
// Account quota is logical, not the threefold encoded payload. Reject unknown or lossy values.
export function accountCapacity(info){
 const raw=info?.remainingStorage;
 const valid=typeof raw==='bigint'?raw>=0n:typeof raw==='number'&&Number.isSafeInteger(raw)&&raw>=0;
 if(!valid||info?.ready!==true)return null;
 const remaining=BigInt(raw),slab=BigInt(LOGICAL_SLAB_BYTES),usable=remaining/slab*slab;
 const cap=limit=>Number(usable<BigInt(limit)?usable:BigInt(limit));
 return {remainingBytes:remaining,usableBytes:usable,browserMaxBytes:cap(BROWSER_PUBLISH_BYTES),desktopMaxBytes:cap(MAX_DESKTOP_ARTIFACT_BYTES)};
}
// Observed default 10+20 coding. Estimates, not billing or actual reserved quota.
export function storagePlan(bytes){
 if(!Number.isSafeInteger(bytes)||bytes<1||bytes>MAX_DESKTOP_ARTIFACT_BYTES)throw Error('Choose an artifact between 1 byte and 20 GiB');
 return estimateStorage(bytes);
}
export function estimateStorage(bytes){
 if(!Number.isSafeInteger(bytes)||bytes<1||bytes>MAX_PLANNING_BYTES)throw Error('Choose an artifact between 1 byte and 1 TiB for offline planning');
 const slabs=Math.ceil(bytes/LOGICAL_SLAB_BYTES),logical=slabs*LOGICAL_SLAB_BYTES;
 return {bytes,slabs,logicalBytes:logical,encodedBytes:logical*3,verificationReadBytes:bytes,browserPublish:bytes<=BROWSER_PUBLISH_BYTES,browserDisk:bytes<=BROWSER_DISK_BYTES,desktop:bytes<=MAX_DESKTOP_ARTIFACT_BYTES};
}

import {inspect} from './inspect.mjs';
const INDEXER='https://sia.storage';
export const MAX_PUBLISH_BYTES=BROWSER_PUBLISH_BYTES;
export const MAX_BYTES=128*1024*1024;
const toHex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const fromPem=(pem,label)=>{
  const s=pem.trim(),start='-----BEGIN '+label+'-----',end='-----END '+label+'-----';
  if(!s.startsWith(start)||!s.endsWith(end))throw Error('Expected '+label+' PEM');
  return Uint8Array.from(atob(s.slice(start.length,-end.length).replace(/\s/g,'')),c=>c.charCodeAt(0));
};
export async function beginPublisher({load=loadSia,origin=location.origin}={}){
  const sdk=await load();
  const appId=toHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('boknex-studio-github-v1')));
  const builder=new sdk.Builder(INDEXER,{appId,name:'Boknex Studio',description:'Publisher-controlled software releases',serviceUrl:origin+'/boknex/portal/'});
  await builder.requestConnection();
  const url=new URL(builder.responseUrl());
  if(url.origin!==INDEXER)throw Error('Unexpected approval origin');
  return {builder,sdk,url:url.href};
}
export async function finishPublisher(session,phrase,{timeoutMs=45000,onStage=()=>{}}={}){
  if(typeof phrase!=='string'||!phrase.trim())throw Error('Enter your dedicated app recovery phrase');
  const mnemonic=phrase.trim();
  session.sdk.validateRecoveryPhrase(mnemonic);
  if(session.finishing)throw Error('Connection already in progress');
  session.finishing=true;
  let timer;
  try{
    onStage('Waiting for official approval. Open the approval link and confirm access in Sia.');
    // Reuse the pending SDK promise if the user retries. A timeout does not register anything.
    session.approval??=Promise.resolve().then(()=>session.builder.waitForApproval()).catch(e=>{session.approval=undefined;throw e;});
    await Promise.race([session.approval,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('Approval timed out'),{code:'APPROVAL_TIMEOUT'})),timeoutMs);})]);
    clearTimeout(timer);
    onStage('Checking existing application account...');
    if(session.builder.reconnecting()&&!await session.builder.matchesExistingAppKey(mnemonic)){
      throw Object.assign(Error('Recovery phrase does not match an existing application account'),{code:'PHRASE_MISMATCH'});
    }
    onStage('Approval received. Connecting to storage...');
    return await session.builder.register(mnemonic);
  }finally{clearTimeout(timer);session.finishing=false;}
}
export async function importSigner(pem){
  const encoded=fromPem(pem,'PRIVATE KEY');
  let privateKey,jwk;
  try{
    const temporary=await crypto.subtle.importKey('pkcs8',encoded,{name:'Ed25519'},true,['sign']);
    jwk=await crypto.subtle.exportKey('jwk',temporary);
    privateKey=await crypto.subtle.importKey('pkcs8',encoded,{name:'Ed25519'},false,['sign']);
  }finally{encoded.fill(0);}
  const publicKey=await crypto.subtle.importKey('jwk',{kty:'OKP',crv:'Ed25519',x:jwk.x,ext:true,key_ops:['verify']},{name:'Ed25519'},true,['verify']);
  const spki=new Uint8Array(await crypto.subtle.exportKey('spki',publicKey));
  const b64=btoa(String.fromCharCode(...spki));
  return {privateKey,publicPem:'-----BEGIN PUBLIC KEY-----\n'+b64.match(/.{1,64}/g).join('\n')+'\n-----END PUBLIC KEY-----\n'};
}
function needsExtra(bytes,card,binary=false){
 return !!binary||!!card||(bytes>13*1048576&&bytes<=MAX_BYTES);
}
export function requiredStorage(bytes,includeListing=false,card=false,binary=false){
 return storagePlan(bytes).logicalBytes+(includeListing?LOGICAL_SLAB_BYTES*(needsExtra(bytes,card,binary)?2:1):0);
}
export async function publishArtifact({card,binary,includeListing=false,lib,account,file,metadata,signer,onProgress=()=>{},load=loadSia,clock=()=>performance.now(),profile='default',store,confirmResume=()=>false}){
  if(!file||!Number.isSafeInteger(file.size)||file.size<1||file.size>MAX_PUBLISH_BYTES)throw Error('Browser publication limit: 20 GiB');
  const selectedProfile=uploadProfile(profile,{deviceMemory:globalThis.navigator?.deviceMemory});
  const started=clock();
  onProgress('Hashing source artifact...');
  const digest=await inspect(file,n=>onProgress('Hash '+Math.floor(100*n/file.size)+'%'));
  const hashMs=Math.round(clock()-started);
  const m=normalizeManifest({...metadata,artifact:{name:file.name,bytes:file.size,sha256:digest,indexer:INDEXER,objectId:'pending',sharingSeed:'0'.repeat(64)}});
  if(Date.parse(m.expiresAt)<=Date.now())throw Error('Release already expired');
  if(!signer?.privateKey||signer.privateKey.algorithm.name!=='Ed25519'||!signer.privateKey.usages.includes('sign'))throw Error('Signing key required');
  if(includeListing){
    const manifest={...m,artifact:{...m.artifact,objectId:'0'.repeat(64)}};
    const listing={schema:1,envelope:{manifest,signature:'0'.repeat(128)},publicPem:signer.publicPem};
    if(new TextEncoder().encode(JSON.stringify(listing)).length>1024)throw Object.assign(Error('Shorten public release notes'),{code:'LISTING_SIZE'});
  }
  if(binary&&!includeListing)throw Error('Binary offer requires catalog release');
  const binaryOffer=binary?await (await import('./binary-offer.mjs')).createBinaryOffer(m,binary.basePackage,binary.patchPackage,signer):null;
  const capacity=accountCapacity(await account.account());
  if(!capacity||capacity.usableBytes<BigInt(requiredStorage(file.size,includeListing,card,!!binaryOffer))){
    throw Object.assign(Error('Account not ready or insufficient estimated storage quota'),{code:'CAPACITY',available:capacity?.usableBytes??0n});
  }
  const checkpoint=store&&file.size>LOGICAL_SLAB_BYTES?JSON.stringify([signer.publicPem,m.project,digest,file.size]):null;
  let object,key,extra,extraPinned=false,complete=false,pinned=false;
  try{
    onProgress('Uploading to Sia hosts...');
    const uploadStart=clock();
    const uploadProgress=createUploadProgress({clock,notify:onProgress});
    const options={...selectedProfile.options,onShardUploaded:uploadProgress.onShardUploaded};
    object=checkpoint?await uploadParts({lib,account,file,options,store,id:checkpoint,step:LOGICAL_SLAB_BYTES,progress:onProgress,confirmResume}):await account.upload(new lib.PinnedObject(),file.stream(),options);
    const uploadMs=Math.round(clock()-uploadStart);
    if(Number(object.size())!==file.size)throw Error('Uploaded size mismatch');
    if(binaryOffer&&!object.updateMetadata)throw Error('Binary offer metadata unsupported');
    if(includeListing&&object.updateMetadata){
      let data={};
      if(file.size>1048576&&file.size<=MAX_BYTES){
        const {makeMap}=await import('./delta.mjs');
        data=JSON.parse(new TextDecoder().decode(await makeMap(file,digest,signer)));
      }
      if(card){
        const {signCard}=await import('./card.mjs');
        Object.assign(data,await signCard(m,card,signer));
      }
      if(binaryOffer)data.binaryOffer=binaryOffer;
      if(card||data.hashes||binaryOffer){
        const bytes=new TextEncoder().encode(JSON.stringify(data));
        if(bytes.length>16384)throw Error('Preview too large');
        if(needsExtra(file.size,card,!!binaryOffer)){
          extra=await account.upload(new lib.PinnedObject(),new Blob([bytes]).stream(),{maxBufferedSlabs:1});
          if(Number(extra.size())!==bytes.length||!/^[a-f0-9]{64}$/.test(extra.id()))throw Error('Invalid attachment');
          await account.pinObject(extra);extraPinned=true;
          object.updateMetadata(new TextEncoder().encode(JSON.stringify({extra:extra.id()})));
        }else object.updateMetadata(bytes);
      }
    }
    const pinStart=clock();
    await account.pinObject(object);pinned=true;
    if(checkpoint)await store.remove(checkpoint).catch(()=>{});
    const pinMs=Math.round(clock()-pinStart);
    key=await account.createSharingKey('Release '+m.project+' '+m.version,new Date(m.expiresAt));
    if(extra)await account.shareObject(key,extra);
    await account.shareObject(key,object);
    m.artifact.objectId=object.id();m.artifact.sharingSeed=key.seed();
    const manifest=normalizeManifest(m);
    onProgress('Reading back and verifying the shared object...');
    const readbackStart=clock();
    const readbackProgress=createReadbackProgress({clock,notify:onProgress});
    await hashStream(openSharedStream(manifest.artifact,{load,onRetry:r=>onProgress('Resuming verification at '+r.offset+' bytes...')}),{expectedBytes:file.size,expectedHash:digest,onProgress:readbackProgress.update});
    readbackProgress.verified();
    const readbackMs=Math.round(clock()-readbackStart);
    if(Date.parse(m.expiresAt)<=Date.now())throw Error("Release expired during verification");
    const signature=toHex(await crypto.subtle.sign('Ed25519',signer.privateKey,new TextEncoder().encode(JSON.stringify(manifest))));
    complete=true;
    return {envelope:{manifest,signature},publicPem:signer.publicPem,metrics:{profile:selectedProfile.name,estimatedEncodedBufferMiB:selectedProfile.estimatedEncodedBufferMiB,hashMs,uploadMs,pinMs,readbackMs,uploadProgress:uploadProgress.summary(),totalMs:Math.round(clock()-started)}};
  }finally{
    if(!complete&&key){try{await account.revokeSharingKey(key);}catch{}}
    if(!complete&&extraPinned)try{await account.deleteObject(extra.id())}catch{}
    extra?.free?.();
    if(!complete&&pinned)onProgress('Publication incomplete; uploaded object may remain pinned. Review account before retrying.');
    key?.free?.();object?.free?.();
  }
}

// Direct stream from a shared object. The caller must consume or close the iterator.
export async function* openSharedStream(artifact,{load=loadSia,onRetry=()=>{},maxRetries=1,delay,idleTimeoutMs,cancelTimeoutMs,initialOffset=0,onStage=()=>{}}={}){
 if(artifact.indexer!==INDEXER||! /^[a-f0-9]{64}$/.test(artifact.sharingSeed)||/^0{64}$/.test(artifact.sharingSeed))throw Error('Invalid or local-only sharing reference');
 if(!Number.isSafeInteger(artifact.bytes)||artifact.bytes<1||artifact.bytes>MAX_PUBLISH_BYTES)throw Error('Stream verification limit: 20 GiB');
 if(!Number.isSafeInteger(initialOffset)||initialOffset<0||initialOffset>=artifact.bytes)throw Error('Invalid download offset');
 const stage=name=>{try{onStage(name);}catch{}};
 stage('sdkloading');
 const lib=await load();let shared,obj;
 try{
  stage('sdkconnect');
  shared=await lib.SharedSdk.connect(INDEXER,artifact.sharingSeed);
  stage('sdkobject');
  obj=await shared.object(artifact.objectId);
  if(obj.id()!==artifact.objectId||Number(obj.size())!==artifact.bytes)throw Error('Object identity or size mismatch');
  stage('sdkread');
  yield* resumeStream(relative=>{const offset=initialOffset+relative;return offset===0?shared.download(obj):shared.download(obj,{offset});},{bytes:artifact.bytes-initialOffset,maxRetries,onRetry:r=>onRetry({...r,offset:initialOffset+r.offset,bytes:artifact.bytes}),delay,idleTimeoutMs,cancelTimeoutMs});
 }finally{obj?.free?.();shared?.free?.();}
}
