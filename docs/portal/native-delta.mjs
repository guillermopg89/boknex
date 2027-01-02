import {inspectPackage} from './package-check.mjs';
import {readBinaryOffer,binaryDeltaLimit} from './binary-offer-verify.mjs';
import {extraData} from './extra.mjs';
import {loadSia} from './sdk.mjs';

// The caller provides a package obtained from the pinned channel or bundled catalog.
// The native bridge independently hashes every staged byte and reconstructs the APK.
export async function stageNativeRelease(pkg,{bridge,load=loadSia,progress=()=>{}}){
 const {manifest:m,fingerprint:pin}=await inspectPackage(pkg),a=m.artifact;
 const expires=Date.parse(m.expiresAt);
 if(a.bytes>134217728||!/[.](zip|tar[.]gz|apk)$/i.test(a.name))throw Error('Unsupported file');
 const sdk=await load();
 let client,obj,patchClient,patchObj,started=false;
 try{
  client=await sdk.SharedSdk.connect(a.indexer,a.sharingSeed);
  obj=await client.object(a.objectId);
  if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Different target object');
  let streamClient=client,streamObj=obj,expected=a.bytes,until=expires;
  if(a.name.toLowerCase().endsWith('.apk')&&a.bytes<=binaryDeltaLimit&&bridge.hasDeltaBase?.(pin,m.project,m.sequence)){
   const offer=await readBinaryOffer(pkg,await extraData(client,obj),pin);
   if(offer&&offer.base.artifact.name.toLowerCase().endsWith('.apk')){
    const b=offer.base.artifact,p=offer.patch.artifact;
    const deadline=Math.min(expires,Date.parse(offer.base.expiresAt),Date.parse(offer.patch.expiresAt));
    if(bridge.startSiaDelta(pin,m.project,m.sequence,a.name,a.sha256,a.bytes,deadline,offer.base.sequence,b.sha256,b.bytes,p.sha256,p.bytes)){
     started=true;until=deadline;expected=p.bytes;
     patchClient=await sdk.SharedSdk.connect(p.indexer,p.sharingSeed);
     patchObj=await patchClient.object(p.objectId);
     if(patchObj.id()!==p.objectId||Number(patchObj.size())!==p.bytes)throw Error('Different patch object');
     streamClient=patchClient;streamObj=patchObj;
    }
   }
  }
  if(!started){
   if(!bridge.startSia(a.name,a.sha256,a.bytes,expires))throw Error('Storage unavailable');
   started=true;
   if(a.name.toLowerCase().endsWith('.apk')&&a.bytes<=binaryDeltaLimit)bridge.retainSiaBase?.(pin,m.project,m.sequence);
  }
  let n=0;
  for await(const part of streamClient.download(streamObj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>expected||Date.now()>=until)throw Error('Invalid data');
   for(let i=0;i<part.length;i+=32768){
    const chunk=part.subarray(i,i+32768);
    if(!bridge.appendSia(btoa(String.fromCharCode(...chunk))))throw Error('Write failed');
    n+=chunk.length;
    if(i%1048576===0)await new Promise(r=>setTimeout(r,0));
   }
   progress(n,expected);
  }
  if(n!==expected||Date.now()>=until)throw Error('Incomplete or expired');
  return {received:n,reused:a.bytes-n};
 }catch(e){if(started)bridge.cancelSia();throw e}
 finally{patchObj?.free?.();patchClient?.free?.();obj?.free?.();client?.free?.()}
}
