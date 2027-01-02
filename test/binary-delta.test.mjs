import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {signManifest} from '../src/manifest.mjs';
import {inspectPackage} from '../docs/portal/package-check.mjs';
import {receiveDeltaPackage,buildBinaryDelta} from '../docs/portal/binary-delta.mjs';
const key=generateKeyPairSync('ed25519'),other=generateKeyPairSync('ed25519');
const hash=b=>createHash('sha256').update(b).digest('hex');
const base=Buffer.alloc(64*1024,65),target=Buffer.concat([base.subarray(0,48*1024),Buffer.alloc(16*1024,66)]);
const header=Buffer.alloc(80);header.write('SIADELT1');header.writeUInt32LE(base.length,8);header.writeUInt32LE(target.length,12);header.write(hash(base),16,32,'hex');header.write(hash(target),48,32,'hex');
const rec=(offset,n)=>{const b=Buffer.alloc(8);b.writeUInt32LE(offset,0);b.writeUInt32LE(n,4);return b};
const patch=Buffer.concat([header,rec(0,48*1024),rec(0xffffffff,16*1024),target.subarray(48*1024)]);
const expiry=new Date(Date.now()+3600_000).toISOString();
function pack(data,project,version,sequence,k=key,name='app.apk',expiresAt=expiry){const manifest={schema:1,project,version,sequence,expiresAt,artifact:{name,bytes:data.length,sha256:hash(data),indexer:'https://sia.storage',objectId:'private-fixture',sharingSeed:'a'.repeat(64)}};return {schema:1,publicPem:k.publicKey.export({format:'pem',type:'spki'}).toString(),envelope:signManifest(manifest,k.privateKey)}}
const basePackage=pack(base,'my-app','1.0.1',1),targetPackage=pack(target,'my-app','1.0.2',2),patchPackage=pack(patch,'my-app-from-1','1.0.2',2,key,'update.srd');
const pin=(await inspectPackage(basePackage)).fingerprint;
function opts(override={}){return {basePackage,targetPackage,patchPackage,baseFile:new Blob([base]),pin,project:'my-app',minimumSequence:2,open:async function*(a){assert.equal(a.name,'update.srd');yield patch.subarray(0,100);yield patch.subarray(100)},...override}}
test('verified compact patch reconstructs the exact signed target and reports actual payload',async()=>{const r=await receiveDeltaPackage(opts());assert.equal(hash(Buffer.from(await r.blob.arrayBuffer())),hash(target));assert.equal(r.received,patch.length);assert.equal(r.saved,target.length-patch.length)});
test('wrong trusted identity, base, sequence and patch relationship fail before transfer',async()=>{let calls=0;const open=async function*(){calls++;yield patch};for(const o of [{pin:'f'.repeat(64)},{baseFile:new Blob([target])},{minimumSequence:3},{patchPackage:pack(patch,'other-from-1','1.0.2',2,key,'update.srd')},{patchPackage:pack(patch,'my-app-from-1','1.0.2',2,other,'update.srd')},{patchPackage:pack(patch,'my-app-from-1','1.0.3',2,key,'update.srd')}])await assert.rejects(receiveDeltaPackage(opts({...o,open})));assert.equal(calls,0)});
test('tampered transfer, signed malformed range and signed wrong target cannot return a file',async()=>{const bad=Buffer.from(patch);bad[bad.length-1]^=1;await assert.rejects(receiveDeltaPackage(opts({open:async function*(){yield bad}})));const broken=Buffer.from(patch);broken.writeUInt32LE(base.length,80);await assert.rejects(receiveDeltaPackage(opts({patchPackage:pack(broken,'my-app-from-1','1.0.2',2,key,'update.srd'),open:async function*(){yield broken}})));await assert.rejects(receiveDeltaPackage(opts({targetPackage:pack(Buffer.alloc(target.length),'my-app','1.0.2',2)})))});
test('expired release fails closed before network and expiry during patch transfer fails',async()=>{let now=Date.now();const exp=new Date(now+1000).toISOString(),p=pack(patch,'my-app-from-1','1.0.2',2,key,'update.srd',exp);await assert.rejects(receiveDeltaPackage(opts({patchPackage:p,now:()=>now,open:async function*(){now+=1100;yield patch}})),/Expired/)});
test('publisher creates a usable signed binary delta without changing the exact target',async()=>{
 const old=Buffer.alloc(1024*1024);let x=1234567;for(let i=0;i<old.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;old[i]=x&255}const next=Buffer.from(old);next.fill(66,800*1024,900*1024);
 const raw=await buildBinaryDelta(new Blob([old]),new Blob([next]),{profile:'dense'});
 assert.ok(raw&&raw.blob.size<next.length);const bytes=Buffer.from(await raw.blob.arrayBuffer());
 assert.equal(raw.baseSha256,hash(old));assert.equal(raw.targetSha256,hash(next));assert.equal(raw.patchSha256,hash(bytes));
 const r=await receiveDeltaPackage(opts({basePackage:pack(old,'my-app','1.0.1',1),targetPackage:pack(next,'my-app','1.0.2',2),baseFile:new Blob([old]),patchPackage:pack(bytes,'my-app-from-1','1.0.2',2,key,'update.srd'),open:async function*(){yield bytes}}));
 assert.equal(hash(Buffer.from(await r.blob.arrayBuffer())),hash(next));
});
test('publisher refuses empty, oversized and unknown profile inputs, and falls back when no smaller patch exists',async()=>{
 const empty=new Blob([]),tiny=new Blob(['xyz']);await assert.rejects(buildBinaryDelta(new Blob([new Uint8Array(32*1024**2+1)]),tiny),/Invalid delta input/);await assert.rejects(buildBinaryDelta(empty,tiny));await assert.rejects(buildBinaryDelta(tiny,empty));await assert.rejects(buildBinaryDelta(tiny,tiny,{profile:'unknown'}));assert.equal(await buildBinaryDelta(new Blob(['abc']),tiny),null);assert.equal(await buildBinaryDelta(tiny,tiny),null);
});
import {createBinaryOffer,readBinaryOffer,browserBinaryBases} from '../docs/portal/binary-offer.mjs';
import {downloadUpdate} from '../docs/portal/updates.mjs';
import {requiredStorage,publishArtifact} from '../docs/portal/publisher.mjs';
const signer={privateKey:key.privateKey.toCryptoKey('Ed25519',false,['sign']),publicPem:basePackage.publicPem};
const cacheRows=new Map();const bin={match:async k=>cacheRows.get(k)?.clone(),put:async(k,v)=>cacheRows.set(k,v.clone()),delete:async k=>cacheRows.delete(k.url??k),keys:async()=>[...cacheRows.keys()].map(k=>({url:k}))};
const bases=()=>browserBinaryBases({open:async()=>bin});
const localStore=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const remote=(metadata,corrupt=false)=>{const calls=[];const lib={SharedSdk:{connect:async()=>({object:async id=>({id:()=>id,size:()=>id==='patch'?patch.length:target.length,metadata:()=>metadata}),download(obj){calls.push(obj.id());return new Blob([obj.id()==='patch'?(corrupt?Buffer.alloc(patch.length):patch):target]).stream()}})}};return {calls,load:async()=>lib}};
const withId=(pkg,id)=>({...pkg,envelope:signManifest({...pkg.envelope.manifest,artifact:{...pkg.envelope.manifest.artifact,objectId:id}},key.privateKey)});
const targetRemote=withId(targetPackage,'target'),patchRemote=withId(patchPackage,'patch');
async function packedOffer(){return await createBinaryOffer(targetRemote.envelope.manifest,basePackage,patchRemote,signer)}
const encoded=o=>new TextEncoder().encode(JSON.stringify(o));
test('automatic update prefers authenticated smaller patch, records net payload savings, and caches new verified base',async()=>{
 cacheRows.clear();const cache=await bases();await cache.put(pin,basePackage.envelope.manifest,new Blob([base]));const offer=await packedOffer(),r=remote(encoded({binaryOffer:offer}));const store=localStore();
 const result=await downloadUpdate(targetRemote,{...r,pin,store,bases:cache});assert.deepEqual(r.calls,['patch']);assert.equal(result.transfer,'binary-delta');assert.equal(result.reused,target.length-patch.length);assert.equal(hash(Buffer.from(await result.blob.arrayBuffer())),hash(target));const next=await cache.get(pin,'my-app');assert.equal(next.sequence,2);assert.equal(next.sha256,hash(target));
});
test('legacy metadata or missing previous base selects full artifact; invalid signed offer never silently falls back',async()=>{
 cacheRows.clear();const cache=await bases();let r=remote(encoded({binaryOffer:await packedOffer()}));assert.equal((await downloadUpdate(targetRemote,{...r,pin,store:localStore(),bases:cache})).reused,0);assert.deepEqual(r.calls,['target']);
 cacheRows.clear();await cache.put(pin,basePackage.envelope.manifest,new Blob([base]));r=remote(encoded({hashes:[]}));assert.equal((await downloadUpdate(targetRemote,{...r,pin,store:localStore(),bases:cache})).reused,0);assert.deepEqual(r.calls,['target']);
 cacheRows.clear();await cache.put(pin,basePackage.envelope.manifest,new Blob([base]));const modified=await packedOffer();modified.proof='0'.repeat(128);r=remote(encoded({binaryOffer:modified}));await assert.rejects(downloadUpdate(targetRemote,{...r,pin,store:localStore(),bases:cache}),/offer/i);assert.deepEqual(r.calls,[]);
});
test('tampered payload fails without full download and verified cache refuses replacement with an older sequence',async()=>{
 cacheRows.clear();const cache=await bases();await cache.put(pin,basePackage.envelope.manifest,new Blob([base]));const r=remote(encoded({binaryOffer:await packedOffer()}),true);await assert.rejects(downloadUpdate(targetRemote,{...r,pin,store:localStore(),bases:cache}));assert.deepEqual(r.calls,['patch']);assert.equal((await cache.get(pin,'my-app')).sequence,1);await cache.put(pin,targetPackage.envelope.manifest,new Blob([target]));await cache.put(pin,basePackage.envelope.manifest,new Blob([base]));assert.equal((await cache.get(pin,'my-app')).sequence,2);
});
test('offer is bound to the exact target and extra metadata storage is budgeted',async()=>{
 const offer=await packedOffer();await assert.rejects(readBinaryOffer(pack(Buffer.alloc(target.length),'my-app','1.0.2',2),encoded({binaryOffer:offer}),pin),/offer/i);assert.equal(requiredStorage(target.length,true,false,true),3*41943040);assert.equal(requiredStorage(target.length,true,false,false),2*41943040);
});
test('publisher attaches a signed delta offer without registering a separate visible catalog app and preflights extra slab',async()=>{
 function setup(quota){const events=[],objects=new Map(),id1='b'.repeat(64),id2='c'.repeat(64);const account={account:async()=>({ready:true,remainingStorage:quota}),upload:async(_,s)=>{const data=new Uint8Array(await new Response(s).arrayBuffer()),id=objects.size?id2:id1;const result={id:()=>id,size:()=>data.length,data,updateMetadata(b){this.meta=b},metadata(){return this.meta}};objects.set(id,result);events.push('upload');return result},pinObject(){events.push('pin')},createSharingKey:()=>({seed:()=>'a'.repeat(64)}),shareObject(){events.push('share')},revokeSharingKey(){},deleteObject(){}};const lib={PinnedObject:class{},SharedSdk:{connect:async()=>({object:id=>objects.get(id),download:obj=>new Blob([obj.data]).stream()})}};return {events,objects,run:()=>publishArtifact({account,lib,load:async()=>lib,file:new File([target],'app.apk'),metadata:{schema:1,project:'my-app',version:'1.0.2',sequence:2,expiresAt:expiry},signer,includeListing:true,binary:{basePackage,patchPackage:patchRemote}})}}
 const low=setup(3*41943040-1);await assert.rejects(low.run(),/quota/);assert.deepEqual(low.events,[]);
 const full=setup(3*41943040),result=await full.run();assert.equal(full.objects.size,2);const pkg={schema:1,envelope:result.envelope,publicPem:result.publicPem};const object=full.objects.get(result.envelope.manifest.artifact.objectId);const extra=JSON.parse(new TextDecoder().decode(object.meta)).extra;const checked=await readBinaryOffer(pkg,full.objects.get(extra).data,pin);assert.equal(checked.patch.artifact.sha256,hash(patch));assert.equal(checked.base.sequence,1);
});
import {publishBinaryUpgrade,cleanupUnlistedPatch,rememberPublisherBase,previousPublisherBase} from '../docs/portal/binary-publish.mjs';
function uploadFixture(quota,fail=false){
 const old=Buffer.alloc(1024*1024);let x=1234567;for(let i=0;i<old.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;old[i]=x&255}const next=Buffer.from(old);next.fill(66,800*1024,900*1024);
 const calls=[],removed=[];const bp=pack(old,'my-app','1.0.1',1),file=new File([next],'app.apk'),metadata={schema:1,project:'my-app',version:'1.0.2',sequence:2,expiresAt:expiry};const account={account:async()=>({ready:true,remainingStorage:quota})};
 const publish=async opt=>{calls.push(opt);if(fail&&opt.includeListing)throw Error('Full publication failed');const data=Buffer.from(await opt.file.arrayBuffer());const result=pack(data,opt.metadata.project,opt.metadata.version,opt.metadata.sequence,key,opt.file.name);return {envelope:result.envelope,publicPem:result.publicPem}};
 const cleanup=async (a,p)=>{assert.equal(a,account);removed.push(p.envelope.manifest.project)};
 return {calls,removed,run:(override={})=>publishBinaryUpgrade({account,signer,file,metadata,basePackage:bp,baseFile:new Blob([old]),allowBinary:true,publish,cleanup,...override})};
}
test('publisher automatically builds and sends patch first, then attaches it to one full catalog release',async()=>{const f=uploadFixture(4*41943040);const r=await f.run();assert.equal(f.calls.length,2);assert.equal(f.calls[0].metadata.project,'my-app-from-1');assert.equal(f.calls[0].includeListing,false);assert.equal(f.calls[1].metadata.project,'my-app');assert.equal(f.calls[1].includeListing,true);assert.ok(f.calls[1].binary.patchPackage);assert.ok(r.binary.saved>0);assert.equal(r.binary.patchBytes,f.calls[0].file.size);assert.deepEqual(f.removed,[])});
test('no patch sent without consent or extra quota; failed full release cleans only its newly published patch',async()=>{const low=uploadFixture(4*41943040-1);const r=await low.run();assert.equal(low.calls.length,1);assert.equal(r.binary,null);const disabled=uploadFixture(4*41943040);await disabled.run({allowBinary:false});assert.equal(disabled.calls.length,1);const wrong=uploadFixture(4*41943040);await wrong.run({baseFile:new Blob(['bad'])});assert.equal(wrong.calls.length,1);const bad=uploadFixture(4*41943040,true);await assert.rejects(bad.run(),/Full publication failed/);assert.deepEqual(bad.removed,['my-app-from-1'])});
test('cleanup revokes only the matching newly staged share and never deletes with ambiguous or wrong object',async()=>{
 function setup({multiple=false,wrong=false}={}){const events=[],key1={seed:()=> 'a'.repeat(64)},key2={seed:()=> 'b'.repeat(64)},account={sharingKeys:async n=>n?[]:(multiple?[{key:key1},{key:key1}]:[{key:key2},{key:key1}]),object:async id=>({id:()=>wrong?'unrelated':id,size:()=>patch.length}),revokeSharingKey:async k=>{assert.equal(k,key1);events.push('revoke')},deleteObject:async id=>{assert.equal(id,patchRemote.envelope.manifest.artifact.objectId);events.push('delete')}};return {events,account}}
 const correct=setup();await cleanupUnlistedPatch(correct.account,patchRemote);assert.deepEqual(correct.events,['revoke','delete']);for(const bad of [setup({multiple:true}),setup({wrong:true})]){await assert.rejects(cleanupUnlistedPatch(bad.account,patchRemote));assert.deepEqual(bad.events,[])}
});
test('Studio retains only a verified public base and restores it for a later version of the same publisher',async()=>{
 cacheRows.clear();const cache=await bases(),store=localStore();const opt={store,cache};await rememberPublisherBase(basePackage,new Blob([base]),opt);const prior=await previousPublisherBase({project:'my-app',sequence:2},signer,opt);assert.equal(prior.basePackage.envelope.signature,basePackage.envelope.signature);assert.equal(hash(Buffer.from(await prior.baseFile.arrayBuffer())),hash(base));assert.equal(await previousPublisherBase({project:'other',sequence:2},signer,opt),null);assert.equal(await previousPublisherBase({project:'my-app',sequence:1},signer,opt),null);await assert.rejects(rememberPublisherBase(targetPackage,new Blob([base]),opt));
});