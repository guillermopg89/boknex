import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {releases,verifiedBytes,sha,publicReleases} from '../docs/catalogo/download.js';
const gen=()=>generateKeyPairSync('ed25519'),op=gen(),pub=gen();
const key=k=>k.publicKey.export({type:'spki',format:'der'}).toString('base64');
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
const expiresAt=new Date(Date.now()+3600000).toISOString();
const payload=Buffer.from('abc');
const artifact={name:'Example.txt',bytes:3,sha256:await sha(payload),indexer:'https://sia.storage',objectId:'local-only',sharingSeed:'0'.repeat(64)};
function pack(revision=1,sequence=1,modify=()=>{}){
 const manifest={schema:1,project:'sample',version:'1.0.0',sequence,expiresAt,artifact};
 const signature=sign(null,Buffer.from(JSON.stringify(manifest)),pub.privateKey).toString('hex');
 const entry={id:'org.example',project:'sample',publisher:key(pub),transport:'https',envelope:{manifest,signature}};
 modify(entry);
 const data={revision,entries:[entry],expiresAt};
 return {data,signature:sign(null,Buffer.from('boknex-delivery-v1\n'+JSON.stringify(data)),op.privateKey).toString('base64')};
}
test('checks both signatures, project, expiry and pin',async()=>{
 const s=storage(),read=x=>releases(x,key(op),s);
 const f=pack();f.data.revision++;
 await assert.rejects(read(f),/Signature/);
 await assert.rejects(read(pack(1,1,e=>e.envelope.manifest.version='2.0.0')),/Signature/);
 await assert.rejects(read(pack(1,1,e=>e.project='other')),/binding/);
 await assert.rejects(releases(pack(),key(op),s,Date.parse(expiresAt)),/index/);
 s.setItem('publisher-pin:sample','different');
 assert.equal((await read(pack())).size,0);
});
test('rejects stale indexes and stale releases independently',async()=>{
 const s=storage(),read=x=>releases(x,key(op),s);
 await read(pack(2,2));
 await assert.rejects(read(pack(1,2)),/index/);
 await assert.rejects(read(pack(2,3)),/index/);
 await assert.rejects(read(pack(3,1)),/conflict/);
 assert.equal((await read(pack(3,3))).size,1);
});
test('rejects altered, oversized and expired files',async t=>{
 const item=(await releases(pack(),key(op),storage())).get('org.example');
 let body=payload;t.mock.method(globalThis,'fetch',async()=>new Response(body));
 const get=()=>verifiedBytes('https://example.invalid/',item);
 assert.deepEqual(Buffer.from(await get()),payload);
 body='abd';await assert.rejects(get(),/Integrity/);
 body='abcd';await assert.rejects(get(),/Oversize/);
 item.deadline=0;await assert.rejects(get(),/Expired/);
});

test('unlisted and non-HTTPS releases never advance public trust state',async()=>{
 const store=storage(),apps=[{id:'org.example'}];
 await assert.rejects(publicReleases(pack(),key(op),store,[]),/Unapproved/);
 await assert.rejects(publicReleases(pack(2,1,e=>e.transport='sia'),key(op),store,apps),/Unapproved/);
 assert.equal(store.getItem('delivery:revision'),undefined);
 assert.equal((await publicReleases(pack(),key(op),store,apps)).size,1);
});
test('rejects duplicate identities even if the first entry is skipped by a pin',async()=>{
 for(const id of ['ORG.EXAMPLE','different.app']){
  const store=storage(),{data}=pack();
  store.setItem('publisher-pin:sample','different');
  data.entries.push({...data.entries[0],id});
  const signature=sign(null,Buffer.from('boknex-delivery-v1\n'+JSON.stringify(data)),op.privateKey).toString('base64');
  await assert.rejects(releases({data,signature},key(op),store),/binding/);
  assert.equal(store.getItem('delivery:revision'),undefined);
 }
});
