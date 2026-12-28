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

import {makeChannel,resolveChannel} from '../docs/portal/channel.mjs';
import {publishChannel} from '../src/publish-channel.mjs';
test('one public link follows signed updates and refuses stale or substituted releases',async()=>{
 const p=pack(),repo='tester/demo',store=new Map();
 const local={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 const channel=await makeChannel(repo,p);
 const load=pk=>resolveChannel(channel.path,local,async url=>{
  assert.equal(url,'https://raw.githubusercontent.com/tester/demo/main/boknex-sample.json');
  return Buffer.from(JSON.stringify(pk));
 });
 assert.equal((await load(p)).checked.manifest.sequence,1);
 const next={...p,envelope:signManifest({...p.envelope.manifest,sequence:2},privateKey)};
 assert.equal((await load(next)).checked.manifest.sequence,2);
 await assert.rejects(load(p),/Stale/);
 await assert.rejects(load({...next,envelope:signManifest({...next.envelope.manifest,version:'1.0.2'},privateKey)}),/Stale/);
 const alt=generateKeyPairSync('ed25519');
 await assert.rejects(load({schema:1,envelope:signManifest(next.envelope.manifest,alt.privateKey),publicPem:alt.publicKey.export({format:'pem',type:'spki'}).toString()}),/Publisher changed/);
 await assert.rejects(makeChannel('tester/../other',p));
 assert.ok(!channel.path.includes(p.envelope.manifest.artifact.sharingSeed));
});
test('publisher CLI checks public permissions and binds updates to the existing commit',async()=>{
 const p=pack(),repo='tester/demo',name='boknex-sample.json';
 const next={...p,envelope:signManifest({...p.envelope.manifest,sequence:2},privateKey)};
 let writes=0;
 const api=async(args,body)=>{
  if(body){
   assert.equal(body.branch,'main');assert.equal(body.sha,writes?'abc':undefined);
   assert.deepEqual(JSON.parse(Buffer.from(body.content,'base64')),writes?next:p);
   writes++;return {content:{path:name},commit:{sha:'ok'}};
  }
  if(args[0].includes('contents'))return {type:'file',name,encoding:'base64',sha:'abc',size:1024,content:Buffer.from(JSON.stringify(p)).toString('base64')};
  return {full_name:repo,permissions:{push:true},private:false,visibility:'public'};
 };
 await assert.rejects(publishChannel(repo,p,'create',api));
 await assert.rejects(publishChannel(repo,p,'--create-public',async()=>({private:true})));
 const link=await publishChannel(repo,p,'--create-public',api);
 await assert.rejects(publishChannel(repo,p,'--update-public',api),/Not an update/);
 assert.equal(await publishChannel(repo,next,'--update-public',api),link);
 assert.equal(writes,2);
});

import {resolveSia,channelParts} from '../docs/portal/sia-channel.mjs';
import {decodeSnapshot} from '../docs/catalogo/sia-index.mjs';
import {readFileSync} from 'node:fs';
test('Sia snapshot matches all three published feeds and rejects modified bytes',async()=>{
 const bundle=Object.fromEntries(['listings','downloads','sources'].map(name=>[name,JSON.parse(readFileSync(new URL('../docs/catalogo/v2/'+name+'.json',import.meta.url)))]));
 const bytes=Buffer.from(JSON.stringify(bundle));
 assert.deepEqual(await decodeSnapshot(bytes),bundle);
 bytes[10]^=1;
 await assert.rejects(decodeSnapshot(bytes),/Incorrect catalog/);
});
test('Sia catalog pins publisher and rejects rollback and truncated objects',async()=>{
 const first=pack(),pin=(await inspectPackage(first)).fingerprint;
 const second={...first,envelope:signManifest({...first.envelope.manifest,sequence:2},privateKey)};
 const path='a'.repeat(64)+'/'+pin;
 assert.throws(()=>channelParts(path+'/../'));
 let rows=[second,first],truncate=false,last;
 const store={getItem:()=>last,setItem:(k,v)=>last=v};
 const bytes=id=>Buffer.from(JSON.stringify(rows[id]));
 const load=()=>({SharedSdk:{connect:()=>({
  objectSummaries:n=>n?[]:rows.map((_,i)=>({id:String(i),size:bytes(i).length,metadata:bytes(i)})),
  object:id=>({id:()=>id,size:()=>bytes(id).length}),
  async *download(obj){yield bytes(obj.id()).subarray(truncate?1:0)}
 })}});
 assert.deepEqual((await resolveSia(path,store,load)).map(m=>m.sequence),[2]);
 const open=()=>resolveSia(path+'/sample',store,load);
 assert.equal((await open()).checked.manifest.sequence,2);
 await assert.rejects(resolveSia(path.replace(pin,'b'.repeat(64)),store,load),/Key mismatch/);
 truncate=true;await assert.rejects(open(),/Truncated/);
 truncate=false;rows=[first];await assert.rejects(open(),/Stale release/);
});
