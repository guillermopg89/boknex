import {resolveSia,channelParts} from './sia-channel.mjs';
import {checkReleaseTarget} from './manifest-schema.mjs';
import {receivePackage} from './receive.mjs';
import {openSharedStream} from './publisher.mjs';
import {differential} from './delta.mjs';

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
export async function downloadUpdate(pkg,{load,store,pin,handle,progress,cache}={}){
 const {inspectPackage}=await import('./package-check.mjs');
 const {manifest:m,fingerprint}=await inspectPackage(pkg);
 if(pin!==fingerprint)throw Error('Unexpected publisher');
 const delta=handle?null:await differential(pkg,{load,cache,progress}).catch(()=>null);
 const blob=delta?.blob??await receivePackage(pkg,{handle,progress,open:a=>openSharedStream(a,{load})});
 const reused=delta?.reused??0;
 try{
  const rows=localStats(store,pin,m.project);
  const old=rows.find(x=>x.sequence===m.sequence);
  const row={version:m.version,sequence:m.sequence,count:(old?.count||0)+1,saved:(old?.saved||0)+reused};
  store.setItem('boknex-stats:'+pin+':'+m.project,JSON.stringify([row,...rows.filter(x=>x!==old)].slice(0,20)));
 }catch{}
 return {blob,reused};
}
