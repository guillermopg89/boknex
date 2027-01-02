import {resolveSia,channelParts} from './sia-channel.mjs';
import {checkReleaseTarget} from './manifest-schema.mjs';
import {receivePackage} from './receive.mjs';
import {openSharedStream} from './publisher.mjs';
import {differential} from './delta.mjs';
import {automaticBinaryUpdate,browserBinaryBases} from './binary-offer.mjs';

export async function checkUpdate(path,installed=0,{store=localStorage,load,target}={}){
 const [,pin,project]=channelParts(path);
 if(!project||!Number.isSafeInteger(installed)||installed<0)throw Error('Invalid update request');
 const {pkg,checked:{manifest:m}}=await resolveSia(path,store,load);
 checkReleaseTarget(m,target);
 if(m.sequence<installed)throw Error('Older than installed');
 return {available:m.sequence>installed,version:m.version,sequence:m.sequence,notes:m.details?.notes||'',
  download:opts=>downloadUpdate(pkg,{...opts,load,store,pin})};
}
export function localStats(store,pin,project){
 try{
  const rows=JSON.parse(store.getItem('boknex-stats:'+pin+':'+project)||'[]');
  return rows.filter(r=>typeof r.version==='string'&&[r.count,r.saved,r.sequence].every(n=>Number.isSafeInteger(n)&&n>=0)).slice(0,20);
 }catch{return []}
}
export async function downloadUpdate(pkg,{load,store,pin,handle,progress,cache,bases}={}){
 const {inspectPackage}=await import('./package-check.mjs');
 const {manifest:m,fingerprint}=await inspectPackage(pkg);
 if(pin!==fingerprint)throw Error('Unexpected publisher');
 const baseStore=handle?null:(bases??await browserBinaryBases().catch(()=>null));
 const binary=await automaticBinaryUpdate(pkg,{pin,baseStore,load,progress,open:a=>openSharedStream(a,{load})});
 const delta=handle||binary?null:await differential(pkg,{load,cache,progress}).catch(()=>null);
 const blob=binary?.blob??delta?.blob??await receivePackage(pkg,{handle,progress,open:a=>openSharedStream(a,{load})});
 const reused=binary?.saved??delta?.reused??0;
 if(blob&&baseStore)await baseStore.put(pin,m,blob).catch(()=>false);
 try{
  const rows=localStats(store,pin,m.project);
  const old=rows.find(x=>x.sequence===m.sequence);
  const row={version:m.version,sequence:m.sequence,count:(old?.count||0)+1,saved:(old?.saved||0)+reused};
  store.setItem('boknex-stats:'+pin+':'+m.project,JSON.stringify([row,...rows.filter(x=>x!==old)].slice(0,20)));
 }catch{}
 return {blob,reused,...(binary?{transfer:'binary-delta',received:binary.received}:{})};
}
