import {buildBinaryDelta,binaryDeltaLimit} from './binary-delta.mjs';
import {inspectPackage} from './package-check.mjs';
import {accountCapacity,publishArtifact,requiredStorage,storagePlan} from './publisher.mjs';
import {sha} from '../catalogo/download.js';
import {browserBinaryBases} from './binary-offer.mjs';
const pinFor=async pem=>sha(Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0)));
// Revoke and delete only a known, newly staged patch that never entered a catalog.
export async function cleanupUnlistedPatch(account,pkg){
 const {manifest}=await inspectPackage(pkg,0),a=manifest.artifact;
 if(!manifest.project.includes('-from-')||!a.name.endsWith('.srd'))throw Error('Not a staged patch');
 let key,obj,matchCount=0;
 try{
  for(let offset=0;offset<=1000;){const rows=await account.sharingKeys(offset,50);if(!rows.length)break;offset+=rows.length;try{for(const r of rows){const k=r.key;if(k.seed()===a.sharingSeed){matchCount++;if(!key)key=k;else k.free?.()}else k.free?.()}}finally{for(const r of rows)r.free?.()}if(offset>1000)throw Error('Too many shares');}
  if(matchCount!==1||!key)throw Error('Could not uniquely identify staged share');
  obj=await account.object(a.objectId);if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Staged patch object mismatch');
  await account.revokeSharingKey(key);await account.deleteObject(a.objectId);
 }finally{obj?.free?.();key?.free?.()}
}
// Caller has approved optional extra logical storage. No new account, purchase or catalog change.
// A full release is prepared exactly as before when a patch is unavailable or not smaller.
export async function publishBinaryUpgrade({basePackage,baseFile,allowBinary=false,publish=publishArtifact,cleanup=cleanupUnlistedPatch,...options}){
 const {account,file,metadata,signer,card}=options;
 const full=extra=>publish({...options,binary:undefined,...extra,includeListing:true});
 const standard=async()=>({...await full({}),binary:null});
 if(!allowBinary||!basePackage||!(baseFile instanceof Blob)||!(file instanceof Blob)||file.size>binaryDeltaLimit||baseFile.size>binaryDeltaLimit)return standard();
 let old;try{old=await inspectPackage(basePackage)}catch{return standard()}
 const base=old.manifest,patchProject=metadata.project+'-from-'+base.sequence;
 if(old.fingerprint!==await pinFor(signer.publicPem)||base.project!==metadata.project||base.sequence>=metadata.sequence||patchProject.length>63||baseFile.size!==base.artifact.bytes||await sha(new Uint8Array(await baseFile.arrayBuffer()))!==base.artifact.sha256)return standard();
 const built=await buildBinaryDelta(baseFile,file,{profile:'dense'});if(!built)return standard();
 const needed=requiredStorage(file.size,true,card,true)+storagePlan(built.blob.size).logicalBytes,capacity=accountCapacity(await account.account());
 if(!capacity||capacity.usableBytes<BigInt(needed))return standard();
 const patchFile=new File([built.blob],'update.srd');
 const patchMeta={schema:1,project:patchProject,version:metadata.version,sequence:metadata.sequence,expiresAt:metadata.expiresAt};
 const staged=await publish({...options,file:patchFile,metadata:patchMeta,card:undefined,binary:undefined,includeListing:false});
 const patchPackage={schema:1,envelope:staged.envelope,publicPem:staged.publicPem};
 try{
  const checked=await inspectPackage(patchPackage),a=checked.manifest.artifact;
  if(checked.fingerprint!==old.fingerprint||checked.manifest.project!==patchProject||checked.manifest.sequence!==metadata.sequence||checked.manifest.version!==metadata.version||a.bytes!==built.blob.size||a.sha256!==built.patchSha256)throw Error('Published patch mismatch');
  const result=await full({binary:{basePackage,patchPackage}});
  return {...result,binary:{patchBytes:a.bytes,saved:built.saved,profile:built.profile,estimatedLogicalBytes:needed}};
 }catch(error){try{await cleanup(account,patchPackage)}catch{throw new Error('Full publication failed; review staged patch in Sia before retrying',{cause:error})}throw error;}
}
const publisherPrefix='boknex-published-base-v1:';
export async function rememberPublisherBase(pkg,file,{store=localStorage,cache}={}){
 const {manifest:m,fingerprint:pin}=await inspectPackage(pkg);
 if(!(file instanceof Blob)||file.size!==m.artifact.bytes||file.size>binaryDeltaLimit||await sha(new Uint8Array(await file.arrayBuffer()))!==m.artifact.sha256)throw Error('Publisher base integrity');
 cache??=await browserBinaryBases();if(!cache)return false;
 await cache.put(pin,m,file);const row=await cache.get(pin,m.project);
 if(!row||row.sequence!==m.sequence||row.sha256!==m.artifact.sha256)return false;
 // Called only after a public catalog confirms the release. Never persist signing keys.
 store.setItem(publisherPrefix+pin+':'+m.project,JSON.stringify(pkg));return true;
}
export async function previousPublisherBase(metadata,signer,{store=localStorage,cache}={}){
 try{const pin=await pinFor(signer.publicPem),pkg=JSON.parse(store.getItem(publisherPrefix+pin+':'+metadata.project)||'null');if(!pkg)return null;
 const {manifest:m,fingerprint}=await inspectPackage(pkg);if(fingerprint!==pin||m.project!==metadata.project||m.sequence>=metadata.sequence)return null;
 cache??=await browserBinaryBases();const row=await cache?.get(pin,m.project);if(!row||row.sequence!==m.sequence||row.sha256!==m.artifact.sha256)return null;
 return {basePackage:pkg,baseFile:row.file};}catch{return null;}
}
export async function clearPublisherBases(store=localStorage){for(let i=store.length-1;i>=0;i--){const key=store.key(i);if(key?.startsWith(publisherPrefix))store.removeItem(key)}await (await browserBinaryBases())?.clear();}