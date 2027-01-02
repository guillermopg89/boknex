import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {signManifest} from '../src/manifest.mjs';
import {createBinaryOffer} from '../docs/portal/binary-offer.mjs';
import {stageNativeRelease} from '../docs/portal/native-delta.mjs';
const key=generateKeyPairSync('ed25519'),hash=b=>createHash('sha256').update(b).digest('hex');
const base=Buffer.alloc(64*1024,65),target=Buffer.from(base);target.fill(66,48*1024);
const patch=Buffer.alloc(80+8+8+16*1024);patch.write('SIADELT1');patch.writeUInt32LE(base.length,8);patch.writeUInt32LE(target.length,12);patch.write(hash(base),16,32,'hex');patch.write(hash(target),48,32,'hex');patch.writeUInt32LE(48*1024,84);patch.writeUInt32LE(0xffffffff,88);patch.writeUInt32LE(16*1024,92);target.copy(patch,96,48*1024);
const publicPem=key.publicKey.export({format:'pem',type:'spki'}).toString(),signer={privateKey:key.privateKey.toCryptoKey('Ed25519',false,['sign']),publicPem};
const expiresAt=new Date(Date.now()+3600_000).toISOString();
function pack(data,project,version,sequence,name,id){return {schema:1,publicPem,envelope:signManifest({schema:1,project,version,sequence,expiresAt,artifact:{name,bytes:data.length,sha256:hash(data),indexer:'https://sia.storage',objectId:id,sharingSeed:'a'.repeat(64)}},key.privateKey)}}
const prior=pack(base,'my-app','1.0.1',1,'app.apk','base'),next=pack(target,'my-app','1.0.2',2,'app.apk','target'),delta=pack(patch,'my-app-from-1','1.0.2',2,'update.srd','patch');
const offer=await createBinaryOffer(next.envelope.manifest,prior,delta,signer),metadata=o=>new TextEncoder().encode(JSON.stringify(o));
function fixture({eligible=true,start=true,offerData=metadata({binaryOffer:offer}),corrupt=false}={}){
 const downloads=[],writes=[],calls=[];
 const objects={target,patch};
 let current;
 const bridge={hasDeltaBase:()=>eligible,startSiaDelta(...args){calls.push(['delta',...args]);if(!start)return false;current=patch;return true},startSia(...args){calls.push(['full',...args]);current=target;return true},retainSiaBase(...args){calls.push(['retain',...args])},appendSia(s){writes.push(Buffer.from(s,'base64'));return true},cancelSia(){calls.push(['cancel'])}};
 const load=async()=>({SharedSdk:{connect:async()=>({object:async id=>({id:()=>id,size:()=>objects[id].length,metadata:()=>offerData}),download(obj){const id=obj.id();downloads.push(id);const data=Buffer.from(objects[id]);if(corrupt&&id==='patch')data[99]^=1;return new Blob([data]).stream()}})}});
 return {bridge,load,downloads,writes,calls};
}
test('native transfer sends signed patch only and gives the bridge bound base/target descriptors',async()=>{
 const f=fixture(),r=await stageNativeRelease(next,f);
 assert.deepEqual(f.downloads,['patch']);assert.equal(r.received,patch.length);assert.equal(r.reused,target.length-patch.length);
 assert.deepEqual(Buffer.concat(f.writes),patch);
 assert.ok(f.calls[0].includes(hash(base)));assert.ok(f.calls[0].includes(hash(target)));assert.ok(f.calls[0].includes(hash(patch)));assert.ok(f.calls[0].includes(1));assert.ok(f.calls[0].includes(2));
});
test('native transfer falls back to full with missing or unsuitable exact base, preserving future base identity',async()=>{
 for(const f of [fixture({eligible:false}),fixture({start:false}),fixture({offerData:metadata({hashes:[]})})]){
  const r=await stageNativeRelease(next,f);assert.deepEqual(f.downloads,['target']);assert.equal(r.reused,0);assert.deepEqual(Buffer.concat(f.writes),target);assert.ok(f.calls.some(c=>c[0]==='retain'&&c.includes('my-app')&&c.includes(2)));
 }
});
test('native transfer rejects an invalid authenticated offer without full transfer',async()=>{
 const bad=structuredClone(offer);bad.proof='0'.repeat(128);const f=fixture({offerData:metadata({binaryOffer:bad})});
 await assert.rejects(stageNativeRelease(next,f),/offer/i);assert.deepEqual(f.downloads,[]);assert.deepEqual(f.writes,[]);
});
test('native bridge rejection after selected patch never triggers full fallback and cancels staging',async()=>{
 const f=fixture();f.bridge.appendSia=()=>false;
 await assert.rejects(stageNativeRelease(next,f));assert.deepEqual(f.downloads,['patch']);assert.ok(f.calls.some(c=>c[0]==='cancel'));
});

import {readFile} from 'node:fs/promises';
test('Android entry point uses native staging for the verified release and copies shared verification module',async()=>{
 const root=new URL('../',import.meta.url),client=await readFile(new URL('android/assets/client.mjs',root),'utf8'),java=await readFile(new URL('android/Main.java',root),'utf8'),build=await readFile(new URL('android/build.mjs',root),'utf8');
 assert.match(client,/await stageNativeRelease\(pkg/);assert.match(java,/NativeDelta\.reconstruct\(/);assert.match(java,/NativeDelta\.remember\(/);assert.match(java,/binary-offer-verify/);assert.match(build,/NativeDelta\.java/);assert.match(build,/native-delta/);
});
test('native offer verifier has no browser-directory or Node dependency',async()=>{
 const s=await readFile(new URL('../docs/portal/binary-offer-verify.mjs',import.meta.url),'utf8');assert.doesNotMatch(s,/from ['"](?:\.\.\/|node:)/);
});