import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {signManifest} from '../src/manifest.mjs';
import {inspectPair,demo} from '../src/pilot.mjs';
test('one-click demo explicitly reports offline mode',async()=>assert.equal((await demo()).mode,'offline-demo'));
for(const scenario of ['valid','wrong signature','rollback','identical','oversize','expired','corruption','wrong project','local','mid-transfer expiry']){
 test('two-release pilot '+scenario,async t=>{
  const workspace=await mkdtemp(join(tmpdir(),'pilot-tests-'));t.after(()=>rm(workspace,{recursive:true,force:true}));
  const {publicKey,privateKey}=generateKeyPairSync('ed25519');
  let now=Date.now(),reads=0;
  const data={first:'abc',second:'def'};
  const manifests=Object.keys(data).map((id,i)=>signManifest({schema:1,project:'private',sequence:scenario==='rollback'?2-i:i+1,version:'1.0.'+i,expiresAt:new Date(now+10000).toISOString(),artifact:{name:'secret.bin',bytes:3,sha256:createHash('sha256').update(scenario==='identical'?'abc':data[id]).digest('hex'),indexer:'https://sia.storage',objectId:id,sharingSeed:(scenario==='local'?'0':'a').repeat(64)}},privateKey));
  if(scenario==='wrong signature')manifests[1].signature='0'.repeat(128);
  if(scenario==='expired')now+=11000;
  const connect=async()=>{reads++;return {object:async id=>({id:()=>id,size:()=>3n}),download:o=>{
   if(scenario==='mid-transfer expiry')now+=11000;
   return new Blob([scenario==='corruption'&&reads===2?'bad':data[o.id()]]).stream();
  }}};
  const go=()=>inspectPair({workspace,manifests,key:publicKey,minSequence:1,project:scenario==='wrong project'?'another':'private',limit:scenario==='oversize'?5:6,clock:()=>now,connect});
  if(scenario==='valid'){
   const report=await go();assert.equal(report.verified,2);assert.equal(report.mode,'test-adapter');assert.equal(report.combinedBytes,6);assert.doesNotMatch(JSON.stringify(report),/private|secret|first|second|aaaaa/);
  }else await assert.rejects(go);
  assert.equal(reads,scenario==='mid-transfer expiry'?1:['corruption','valid'].includes(scenario)?2:0);
  assert.deepEqual(await readdir(workspace),[]);
 });
}
