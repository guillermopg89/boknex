import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {publish,nativeSession} from '../src/boknex.mjs';
import {importSigner} from '../docs/portal/publisher.mjs';
import {makeMap} from '../docs/portal/delta.mjs';
import {downloadUpdate,localStats,checkUpdate} from '../docs/portal/updates.mjs';
import {sha} from '../docs/catalogo/download.js';
import {inspectPackage} from '../docs/portal/package-check.mjs';
import {saveChannel,clearChannels} from '../docs/portal/dashboard.mjs';

test('publish preview, channel and quota guard never connect',async()=>{
 const offline=()=>assert.fail('unexpected connection');
 const args=['publish','package.json','--track','beta'];
 assert.deepEqual(await publish(args,offline),{preview:true,project:'package--beta',version:'1.0.0',sequence:'auto',storageMiB:80});
 await assert.rejects(publish([...args,'--confirm','--max-mib','79'],offline),/max-mib/);
 await assert.rejects(publish([...args,'--version','bad'],offline),/identity/);
 await assert.rejects(checkUpdate('a'.repeat(64)+'/'+'b'.repeat(64),0,{store:{}}),/Invalid update/);
});
test('signed Sia ranges, damaged cache, invalid metadata and local counters',async()=>{
 const signer=await importSigner(generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}));
 const size=1048576,bytes=new Uint8Array(size+11),map=new Map(),storage=new Map();
 const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),get length(){return storage.size},key:i=>[...storage.keys()][i],removeItem:k=>storage.delete(k)};
 const cache={get:async k=>map.get(k),put:async(k,v)=>map.set(k,v.slice())};
 let read=0,data,pin;
 const load=async()=>({SharedSdk:{connect:async()=>({
  object:()=>({id:()=>'demo',size:()=>bytes.length,metadata:()=>data}),
  download(obj,{offset=0,length=bytes.length}={}){read+=length;return new Blob([bytes.slice(offset,offset+length)]).stream()}
 })}});
 for(let sequence=1;sequence<=4;sequence++){
  bytes[size]=sequence;read=0;
  const artifact={name:'app.apk',bytes:bytes.length,sha256:await sha(bytes),indexer:'https://sia.storage',objectId:'demo',sharingSeed:'1'.repeat(64)};
  const manifest={schema:1,project:'demo',version:'1.0.'+sequence,sequence,expiresAt:new Date(Date.now()+3600000).toISOString(),artifact};
  const signature=Buffer.from(await crypto.subtle.sign('Ed25519',signer.privateKey,new TextEncoder().encode(JSON.stringify(manifest)))).toString('hex');
  const pkg={schema:1,publicPem:signer.publicPem,envelope:{manifest,signature}};
  pin=(await inspectPackage(pkg)).fingerprint;
  data=await makeMap(new Blob([bytes]),artifact.sha256,signer);
  if(sequence===3)map.values().next().value[0]=42;
  if(sequence===4)data[0]=0;
  const {blob,reused}=await downloadUpdate(pkg,{pin,store,cache,load});
  assert.equal(reused,sequence===2?size:0);
  assert.equal(read,bytes.length-reused);
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),bytes);
  await assert.rejects(downloadUpdate(pkg,{pin:'other',store,cache,load}),/Unexpected/);
  saveChannel(store,manifest,signer.publicPem,'2'.repeat(64)+'/'+pin+'/demo');
 }
 assert.equal(localStats(store,pin,'demo').length,4);
 assert.equal(localStats(store,pin,'demo')[2].saved,size);
 assert(!JSON.stringify([...storage]).includes('1'.repeat(64)));
 store.setItem('other','untouched');clearChannels(store);
 assert.deepEqual([...storage],[['other','untouched']]);
});

test('native SDK receives bigint byte ranges',async()=>{
 const lib={SharedSdk:{connect:async()=>({download:(obj,opts)=>opts})}};
 const sdk=await nativeSession(lib,{}).load();
 const shared=await sdk.SharedSdk.connect('https://sia.storage','f'.repeat(64));
 assert.deepEqual(shared.download(null,{offset:0,length:13,maxBufferedChunks:1}),{offset:0n,length:13n,maxBufferedChunks:1});
});
