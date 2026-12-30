import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveReader,verifiedReader} from '../docs/catalogo/reader-route.mjs';
const read=path=>readFile(new URL('../docs/catalogo/'+path,import.meta.url));
const json=async path=>JSON.parse(await read(path+'.json'));
const bundle={listings:await json('listings'),downloads:await json('downloads'),route:await json('reader-sia')};
const store={getItem:()=>null,setItem:()=>{}};
const now=Date.parse(bundle.route.data.expiresAt)-60000;
test('public Sia copy matches the signed Reader and its catalog bytes',async()=>{
 const reader=await resolveReader(bundle,store,now);
 const a=reader.artifact;
 const file=await read('files/'+a.sha256+'/'+a.name);
 const fixture={...reader,deadline:Date.now()+60000};
 assert.deepEqual(Buffer.from(await verifiedReader(fixture,()=>[file.subarray(0,50),file.subarray(50)])),file);
 for(const parts of [[file.subarray(1)],[file,Buffer.alloc(1)],[Buffer.alloc(file.length)]]){
  await assert.rejects(verifiedReader(fixture,()=>parts));
 }
 await assert.rejects(verifiedReader({...fixture,deadline:0},()=>[file]));
});
test('refuse expired, substituted or unlisted Sia routes',async()=>{
 await assert.rejects(resolveReader(bundle,store,now+60001));
 for(const attr of ['objectId','sharingSeed','sequence','project','expiresAt','sha256']){
  const altered=structuredClone(bundle);altered.route.data[attr]='changed';
  await assert.rejects(resolveReader(altered,store,now));
 }
 const altered=structuredClone(bundle);altered.listings.data.apps=[];
 await assert.rejects(resolveReader(altered,store,now));
});

import {testDownload,demoId} from '../docs/catalogo/reader-route.mjs';
test('integrated test refuses ambiguous and tampered demo routes before any transfer',async()=>{
 const sources=await json('v2/sources'),entry=sources.entries.find(e=>e.route.data.id===demoId);
 const listings=await json('v2/listings'),downloads=await json('v2/downloads');
 const run=entries=>testDownload({store,load:()=>assert.fail('unexpected connection'),getIndex:async()=>({listings,downloads,sources:{entries}})});
 await assert.rejects(run([]),/Missing sample/);
 await assert.rejects(run([entry,entry]),/Missing sample/);
 const changed=structuredClone(entry);changed.route.data.bytes++;
 await assert.rejects(run([changed]),/Invalid public route/);
});
