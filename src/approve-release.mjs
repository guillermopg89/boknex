import {createPrivateKey} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {stage,writeStage} from './catalog-approval.mjs';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {inspectProof} from '../docs/portal/proof.js';
const read=async(p,max=131072)=>decodePrivateJson((await readPrivateRegularFile(p,max)).bytes);
// The policy is operator-controlled, never part of a publisher submission.
export async function approveRelease(state,policy,key,proof,file,dir){
 const {entry,fingerprint,receipt,app}=await inspectProof(proof);
 const m=entry.envelope.manifest;
 // An operator may preauthorize one exact archive before its signed receipt arrives.
 if(policy?.action==='stage-next-archive'){
  const old=state.ledger.data.records.find(r=>r.id===entry.id);
  const listing=state.listings.data.apps.find(a=>a.id===entry.id);
  const a=m.artifact;
  if(!old?.receipt||old.withdrawn||old.publisher!==entry.publisher||old.project!==entry.project||
     old.sequence+1!==m.sequence||!listing||listing.name!==app.name||listing.author!==app.author||
     listing.description!==app.description||policy.name!==a.name||policy.sha256!==a.sha256||
     policy.version!==m.version||!(/\.(zip|tar\.gz)$/i.test(a.name))||Object.hasOwn(policy,'receipt'))
   throw Error('Update outside archive authorization');
  policy={...policy,action:'approve',receipt};
 }
 if(!policy||policy.action!=='approve'||policy.id!==entry.id||policy.project!==entry.project||
    policy.pin!==fingerprint||policy.receipt!==receipt||policy.sequence!==m.sequence||
    policy.head!==state.head||!(Date.parse(policy.until)>Date.now()))throw Error('Missing or stale authorization');
 const result=await stage(state,policy.head,key,{action:'approve',id:entry.id,pin:fingerprint,receipt,proof,file});
 if(!(Date.parse(policy.until)>Date.now()))throw Error('Expired authorization');
 await writeStage(dir,result);
 return {id:entry.id,sequence:m.sequence,head:result.head};
}
async function run([base,policy,pem,proof,file,out,...rest]){
 if(!out||rest.length)throw Error('Expected state directory, policy, key, proof, archive, new directory');
 const state={ledger:await read(join(base,'ledger.json'),1048576),head:(await readPrivateRegularFile(join(base,'head.txt'),128)).bytes.toString().trim(),
 listings:await read(join(base,'public','listings.json')),downloads:await read(join(base,'public','downloads.json'))};
 const key=createPrivateKey((await readPrivateRegularFile(pem,4096)).bytes);
 console.log(await approveRelease(state,await read(policy,4096),key,await read(proof,32768),file,out));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 run(process.argv.slice(2)).catch(()=>{console.error('Release refused. Check policy, files and catalog history. Discard incomplete output.');process.exitCode=1});
