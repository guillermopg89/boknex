import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {signManifest} from '../src/manifest.mjs';
import {prepareSiaRequest,matchSiaRequest} from '../src/sia-review.mjs';
import {inspectRequest} from '../docs/portal/proof.js';
const key=generateKeyPairSync('ed25519').privateKey,now=Date.now();
const listing={name:'Example',author:'Example Tools',url:'https://github.com/example/tools',description:'Compare downloaded files.'};
const manifest={schema:2,project:'example',sequence:1,version:'1.0.0',expiresAt:new Date(now+60000).toISOString(),details:{platform:'android',architecture:'any',notes:'Internal note'},artifact:{name:'Example.apk',bytes:513,sha256:'f'.repeat(64),indexer:'https://sia.storage',objectId:'hidden-location',sharingSeed:'c'.repeat(64)}};
const env=signManifest(manifest,key),opts={authorized:true,now};
const {review,submission}=await prepareSiaRequest(listing,env,key,opts);
test('signed public review matches private package without disclosing access',async()=>{
 const p=await inspectRequest(review,now),r=await matchSiaRequest(review,submission,now);
 assert.equal(p.receipt,r.receipt);assert.equal(r.status,'pending-manual-review');
 assert.equal(r.id,'example/tools');assert.deepEqual(p.publicJSON,review);
 assert.doesNotMatch(JSON.stringify([p,r]),/sharingSeed|objectId|hidden-location|Example\.apk|Internal note|c{64}/);
});
test('refuse private package, envelope and extra fields in public form',async()=>{
 for(const bad of [submission,env,{...review,secret:'x'},{...review,data:{...review.data,artifact:manifest.artifact}}])await assert.rejects(async()=>inspectRequest(bad,now));
});
test('requires explicit consent and correct key',async()=>{
 await assert.rejects(prepareSiaRequest(listing,env,key));
 await assert.rejects(prepareSiaRequest(listing,env,generateKeyPairSync('ed25519').privateKey,opts));
});
test('reject altered summaries and expired receipts',async()=>{
 for(const patch of [{app:{...listing,name:'Fake'}},{bytes:1024},{submissionDigest:'a'.repeat(64)},{sha256:'0'.repeat(64)}])await assert.rejects(inspectRequest({...review,data:{...review.data,...patch}},now));
 await assert.rejects(inspectRequest(review,now+60000));
});
test('reject substituted private submission',async()=>{
 const other=await prepareSiaRequest(listing,signManifest({...manifest,artifact:{...manifest.artifact,objectId:'another'}},key),key,opts);
 await assert.rejects(matchSiaRequest(review,other.submission,now));
});
test('refuse local-only, oversize and unsupported releases',async()=>{
 for(const patch of [{sharingSeed:'0'.repeat(64)},{objectId:'local-only'},{bytes:8388609},{name:'example.html'}])await assert.rejects(prepareSiaRequest(listing,signManifest({...manifest,artifact:{...manifest.artifact,...patch}},key),key,opts));
});
