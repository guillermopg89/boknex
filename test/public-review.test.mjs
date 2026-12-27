import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareProof,reviewProof} from '../src/public-review.mjs';
import {inspectProof} from '../docs/portal/proof.js';
const app={name:'Test App',author:'Example',url:'https://github.com/example/demo',description:'Compare files'};
const draft={metadata:{schema:2,project:'demo',version:'1.0.0',sequence:1,expiresAt:new Date(Date.now()+3600000).toISOString(),details:{notes:'First release',platform:'any',architecture:'any'}},expectedArtifact:{name:'demo.bin',bytes:3,sha256:createHash('sha256').update('abc').digest('hex')}};
async function setup(t){
 const path=await mkdtemp(join(tmpdir(),'boknex-test-'));
 t.after(()=>rm(path,{recursive:true,force:true}));
 const file=join(path,'demo.bin');
 await writeFile(file,'abc');
 const key=generateKeyPairSync('ed25519').privateKey;
 const proof=await prepareProof(app,draft,key,file);
 const {fingerprint,receipt}=await inspectProof(proof);
 return {file,key,proof,fingerprint,receipt};
}
test('checks exact artifact and explicit publisher pin, stops at human review',async t=>{
 const {file,proof,fingerprint,receipt}=await setup(t);
 assert.equal((await reviewProof(proof,file,fingerprint,receipt,null)).status,'pending-manual-review');
 await assert.rejects(reviewProof(proof,file,'0'.repeat(64),receipt,null));
 await assert.rejects(reviewProof(proof,file,fingerprint,'0'.repeat(64),null));
 await writeFile(file,'abd');
 await assert.rejects(reviewProof(proof,file,fingerprint,receipt,null));
});
test('rejects altered listing, release, signature, private channel and expired data',async t=>{
 const {proof}=await setup(t);
 for(const change of [p=>p.app.author='Other',p=>p.app.url+='2',p=>p.entry.id+='2',p=>p.entry.envelope.manifest.sequence++,p=>p.entry.envelope.signature='0'.repeat(128),p=>p.consent='0'.repeat(128),p=>p.entry.envelope.manifest.artifact.sharingSeed='1'.repeat(64),p=>p.secret='extra']){
  const copy=structuredClone(proof);change(copy);await assert.rejects(inspectProof(copy));
 }
 await assert.rejects(inspectProof(proof,Date.parse(draft.metadata.expiresAt)));
});
test('accepts a second signed release and rejects rollback and key replacement',async t=>{
 const {file,key,proof,fingerprint,receipt}=await setup(t);
 const {candidate}=await reviewProof(proof,file,fingerprint,receipt,null);
 await assert.rejects(reviewProof(proof,file,fingerprint,receipt,candidate));
 const next=structuredClone(draft);next.metadata.version='1.0.1';next.metadata.sequence++;
 const update=await prepareProof(app,next,key,file),second=await inspectProof(update);
 const approved=await reviewProof(update,file,fingerprint,second.receipt,candidate);
 await assert.rejects(reviewProof(proof,file,fingerprint,receipt,approved.candidate));
 const swapped=await prepareProof(app,next,generateKeyPairSync('ed25519').privateKey,file);
 const other=await inspectProof(swapped);
 await assert.rejects(reviewProof(swapped,file,other.fingerprint,other.receipt,candidate));
});
test('Google Play destination binds the Android package',async t=>{
 const {file,key}=await setup(t);
 const proof=await prepareProof({...app,url:'https://play.google.com/store/apps/details?id=com.example.demo'},draft,key,file);
 assert.equal((await inspectProof(proof)).entry.id,'com.example.demo');
});
test('rejects a private package reference before creating a public proof',async t=>{
 const {file,key}=await setup(t),copy=structuredClone(draft);
 copy.metadata.details.notes='https://example.invalid/#package=private';
 await assert.rejects(prepareProof(app,copy,key,file),/private data/);
});
