import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {importSigner} from '../docs/portal/publisher.mjs';
import {signCard,readCard} from '../docs/portal/card.mjs';
import {receipt,collect} from '../docs/portal/feedback.mjs';
import {clearChannels} from '../docs/portal/dashboard.mjs';
const m={project:'demo',version:'1.0.1',sequence:2,artifact:{bytes:2048,sha256:'f'.repeat(64),sharingSeed:'secret'}};
const row={project:'demo',stats:{version:m.version,sequence:2,bytes:2048}};
const pin='b'.repeat(64);
test('reports contain no share, reject duplicates, cross-project and impossible reuse',()=>{
 const map=new Map();
 const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),get length(){return map.size},key:i=>[...map.keys()][i],removeItem:k=>map.delete(k)};
 const a=receipt(pin,m,128);
 assert(!a.includes('secret'));
 collect(store,pin,row,a);
 assert.throws(()=>collect(store,pin,row,a),/Duplicate/);
 assert.throws(()=>collect(store,pin,row,receipt(pin,m,2049)));
 assert.throws(()=>collect(store,pin,row,receipt(pin,{...m,project:'other'},0)));
 assert.throws(()=>collect(store,pin,row,receipt('a'.repeat(64),m,0)));
 assert.deepEqual(collect(store,pin,row,receipt(pin,m,512)),[{version:'1.0.1',count:2,saved:640,received:3456}]);
 clearChannels(store);assert.equal(map.size,0);
});
test('screenshots and description are bound to signed release and fit beside 128 hashes',async()=>{
 const signer=await importSigner(generateKeyPairSync('ed25519').privateKey.export({format:'pem',type:'pkcs8'}));
 const card={description:'Test',images:Array(2).fill('/9j/'+'A'.repeat(2996))};
 const signed=await signCard(m,card,signer);
 const data=Buffer.from(JSON.stringify({...signed,hashes:Array(128).fill('a'.repeat(64)),sig:'a'.repeat(88)}));
 assert(data.length<16384);
 assert.deepEqual(await readCard(m,signer.publicPem,data),card);
 assert.equal(await readCard({...m,sequence:3},signer.publicPem,data),undefined);
 assert.equal(await readCard(m,signer.publicPem,Buffer.from(data.toString().replace('Test','Fake'))),undefined);
});

import {requiredStorage} from '../docs/portal/publisher.mjs';
import {extraData} from '../docs/portal/extra.mjs';
test('budget and bounded attachment reads',async()=>{
 const mib=1048576;
 assert.equal(requiredStorage(13*mib,true),80*mib);
 assert.equal(requiredStorage(13*mib+1,true),120*mib);
 assert.equal(requiredStorage(1,true,true),120*mib);
 assert.equal(requiredStorage(1,false,true),40*mib);
 const id='a'.repeat(64);
 const obj={metadata:()=>Buffer.from(JSON.stringify({extra:id})),id:()=> 'demo'};
 const client={object:()=>({id:()=>id,size:()=>4}),download:()=>new Blob(['test']).stream()};
 assert.equal(new TextDecoder().decode(await extraData(client,obj)),'test');
 await assert.rejects(extraData({...client,download:()=>new Blob(['hi']).stream()},obj),/Incomplete/);
});
