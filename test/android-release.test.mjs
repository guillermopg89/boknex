import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {storagePlan,accountCapacity} from '../docs/portal/publisher.mjs';
test('direct Android package matches reviewed file and signing certificate shown on the site',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.0.apk',base));
 const digest=createHash('sha256').update(file).digest('hex');
 assert.equal(digest,'a112eea10468d7f12993cad05a04e08c5309923dc8a7177100cc271f11d5a666');
 assert.ok(page.includes(digest)&&page.includes('a7c64eb561b01d042ff74499039a882b59b2066e2ccee67e16ba6030eec359c4'));
});
test('20 GiB budget distinguishes logical space, network transfer and verification',()=>{
 const size=20*1024**3,p=storagePlan(size);
 assert.equal(p.slabs,512);assert.equal(p.logicalBytes,size);
 assert.equal(p.encodedBytes,size*3);assert.equal(p.verificationReadBytes,size);
 assert.ok(accountCapacity({ready:true,remainingStorage:size-1}).browserMaxBytes<size);
 assert.equal(accountCapacity({ready:true,remainingStorage:size}).browserMaxBytes,size);
 assert.equal(accountCapacity({ready:false,remainingStorage:size}),null);
});
