import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {signManifest} from '../src/manifest.mjs';
import {decodePackage,inspectPackage,receivePackage,memoryLimit} from '../docs/portal/receive.mjs';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const sample=Buffer.from('abc'),expiry=Date.now()+60000;
function pack(overrides={}){
 const artifact={name:'test.zip',bytes:3,sha256:createHash('sha256').update(sample).digest('hex'),indexer:'https://sia.storage',objectId:'test',sharingSeed:'a'.repeat(64),...overrides};
 const envelope=signManifest({schema:1,project:'sample',sequence:1,version:'1.0.0',expiresAt:new Date(expiry).toISOString(),artifact},privateKey);
 return {schema:1,publicPem:publicKey.export({format:'pem',type:'spki'}).toString(),envelope};
}
const stream=async function*(){yield sample};
test('received link and signed file are both verified before download',async()=>{
 const p=decodePackage(Buffer.from(JSON.stringify(pack())).toString('base64url'));
 assert.equal(await (await receivePackage(p,{open:stream})).text(),'abc');
 p.envelope.manifest.artifact.name='other.zip';
 let calls=0;
 await assert.rejects(receivePackage(p,{open:()=>{calls++;return stream()}}));
 assert.equal(calls,0);
 assert.throws(()=>decodePackage('X'.repeat(8184)));
 await assert.rejects(inspectPackage(pack(),expiry));
 for(const field of [{indexer:'https://example.com'},{objectId:'local-only'},{sharingSeed:'0'.repeat(64)}])await assert.rejects(inspectPackage(pack(field)));
});
test('disk is committed only on success and aborted on corruption, truncation or expiration',async()=>{
 const events=[],handle={createWritable:async()=>({write:async()=>events.push('write'),abort:async()=>events.push('abort'),close:async()=>events.push('close')})};
 assert.equal(await receivePackage(pack(),{handle,open:stream}),null);
 assert.deepEqual(events,['write','close']);
 for(const b of ['a','xyz','abcd']){
  events.length=0;
  await assert.rejects(receivePackage(pack(),{handle,open:async function*(){yield Buffer.from(b)}}));
  assert.equal(events.at(-1),'abort');assert.ok(!events.includes('close'));
 }
 let now=expiry-1;
 events.length=0;
 await assert.rejects(receivePackage(pack(),{handle,open:stream,now:()=>now,progress:()=>now++}));
 assert.equal(events.at(-1),'abort');
 await assert.rejects(receivePackage(pack({bytes:memoryLimit+1}),{open:stream}),/Disk required/);
});
