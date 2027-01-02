import test from 'node:test';
import assert from 'node:assert/strict';
import {beta,betaPackage,withBeta} from '../docs/catalogo/beta.mjs';
import {inspectPackage} from '../docs/portal/receive.mjs';
test('the signed beta expires and never overrides a catalog listing',async()=>{
 const end=Date.parse(betaPackage.envelope.manifest.expiresAt);
 const {manifest}=await inspectPackage(betaPackage,end-1);
 assert.equal(manifest.artifact.name,'TriNab-0.1.94.apk');
 assert.deepEqual(withBeta([],end-1),[beta]);
 assert.deepEqual(withBeta([],end),[]);
 const existing=[{id:beta.id.toUpperCase()}];
 assert.equal(withBeta(existing,end-1),existing);
 await assert.rejects(inspectPackage(betaPackage,end));
});
