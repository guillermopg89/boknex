import test from 'node:test';import assert from 'node:assert/strict';
import {beta,betaPackage,betaUpdateAvailable,betaSignerSha256} from '../docs/catalogo/beta.mjs';
import {transferStatus} from '../docs/catalogo/download-progress.mjs';
test('TriNab update only shown for a compatible installed APK and unexpired signed release',()=>{
 let calls=[];const bridge={localUpdateEligible(...args){calls.push(args);return true}};const now=Date.parse(betaPackage.envelope.manifest.expiresAt)-1;
 assert.equal(betaUpdateAvailable(bridge,now),true);assert.deepEqual(calls,[[beta.id,betaPackage.envelope.manifest.sequence,betaSignerSha256]]);
 assert.equal(betaUpdateAvailable(bridge,now+1),false);assert.equal(calls.length,1);
 assert.equal(betaUpdateAvailable({},now),false);assert.equal(betaUpdateAvailable({localUpdateEligible:()=>false},now),false);assert.equal(betaUpdateAvailable({localUpdateEligible:()=>{throw Error('Bridge')}},now),false);
});
test('download progress survives card replacement, ignores stale callbacks and preserves verification result',()=>{
 const states=[],tracker=transferStatus(s=>states.push(s));assert.equal(states.at(-1),null);
 const id=tracker.begin('TriNab','Connecting');tracker.update(id,'42%');assert.equal(states.at(-1).percent,42);tracker.update(id,'Checking saved copy');assert.equal(states.at(-1).percent,null);assert.equal(states.at(-1).label,'TriNab');tracker.finish(id,'Verified and saved','success');assert.equal(states.at(-1).kind,'success');assert.equal(states.at(-1).active,false);
 const next=tracker.begin('Boknex','Connecting');tracker.update(id,'100%');assert.equal(states.at(-1).label,'Boknex');tracker.finish(next,'Save canceled','canceled');assert.equal(states.at(-1).kind,'canceled');
});