import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
const module=new URL('../docs/portal/binary-review.mjs',import.meta.url);
const MiB=1024**2,slab=40*MiB,quota=BigInt(4*slab);
async function plan(options){assert.ok(existsSync(module),'binary review plan missing');return (await import(module)).binaryReviewPlan(options)}
const delta={mode:'delta',fullBytes:512*1024,transferBytes:69122,savedBytes:455166};
const base={fileBytes:delta.fullBytes,publicMode:true,card:false,estimate:delta,quota,checked:true};
test('real patch saves payload but needs additional pinned storage',async()=>{
 const p=await plan(base);
 assert.deepEqual(p,{eligible:true,available:true,selected:true,normal:2*slab,extra:2*slab,required:4*slab,left:0n});
 const card=await plan({...base,card:true});assert.equal(card.normal,3*slab);assert.equal(card.extra,slab);assert.equal(card.required,4*slab);
});
test('private and full-only releases never reserve a patch slab',async()=>{
 const p=await plan({...base,publicMode:false});assert.equal(p.eligible,false);assert.equal(p.required,slab);
 for(const estimate of [null,{mode:'identical',fullBytes:delta.fullBytes,transferBytes:null,savedBytes:null},{mode:'full',fullBytes:delta.fullBytes,transferBytes:delta.fullBytes,savedBytes:0}]){
  const n=await plan({...base,estimate});assert.equal(n.eligible,false);assert.equal(n.required,2*slab);
 }
});
test('insufficient free quota or unchecked option selects full without weakening quota gate',async()=>{
 const p=await plan({...base,quota:BigInt(2*slab)});assert.equal(p.eligible,true);assert.equal(p.available,false);assert.equal(p.selected,false);assert.equal(p.required,2*slab);
 const q=await plan({...base,checked:false});assert.equal(q.selected,false);assert.equal(q.required,2*slab);
 const low=await plan({...base,quota:BigInt(slab)});assert.ok(low.left<0n);
});
test('malformed or stale preview cannot authorize differential publication',async()=>{
 for(const estimate of [{...delta,fullBytes:3},{...delta,transferBytes:0},{...delta,savedBytes:0},{...delta,transferBytes:delta.fullBytes}, {...delta,transferBytes:87}]){
  const p=await plan({...base,estimate});assert.equal(p.eligible,false);assert.equal(p.selected,false);
 }
});
test('Studio integrates local comparison in review without removing explicit consent',async()=>{
 const html=await readFile(new URL('../docs/portal/publish.html',import.meta.url),'utf8');
 const js=await readFile(new URL('../docs/portal/publish.mjs',import.meta.url),'utf8');
 assert.match(html,/id="binaryEstimate"[^>]*role="status"/);
 assert.match(js,/await compareVersions\(binaryBase\.baseFile,file\)/);
 assert.match(js,/binaryReviewPlan\(/);
 assert.match(js,/!\$\('consent'\)\.checked/);
 assert.match(js,/publishBinaryUpgrade/);
});
