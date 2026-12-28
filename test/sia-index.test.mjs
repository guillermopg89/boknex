import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pointer,signingBytes,latest,readSnapshot} from '../docs/catalogo/sia-index.mjs';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const key=publicKey.export({type:'spki',format:'der'}).toString('base64');
const head=(revision,c='a')=>{
 const d={revision,bytes:1024,sha256:c.repeat(64)};
 return {...d,signature:sign(null,signingBytes(d),privateKey).toString('base64')};
};
function client(...heads){
 return {objectSummaries:n=>heads.slice(n,n+1).map(d=>({id:'id'+d.revision,size:d.bytes,metadata:Buffer.from(JSON.stringify(d))}))};
}
test('signed revisions are discovered across pages and cannot roll back',async()=>{
 const found=await latest(client(head(7),head(6)),pointer,key);
 assert.equal(found.objectId,'id7');
 assert.equal((await latest(client(head(6)),found,key)).revision,7);
});
test('reject forged, wrong-key and conflicting snapshot announcements',async()=>{
 await assert.rejects(latest(client({...head(6),revision:8}),pointer,key),/Unsigned/);
 await assert.rejects(latest(client(head(6))),/Unsigned/);
 await assert.rejects(latest(client(head(7),head(7,'e')),pointer,key),/Conflicting/);
});
test('network loss allows only intact previously verified catalog data',async()=>{
 const data=JSON.parse(readFileSync(new URL('./initial-catalog.json',import.meta.url)));
 let record=JSON.stringify({head:pointer,data});
 const store={getItem:()=>record},offline=()=>{throw Error('offline')};
 assert.equal((await readSnapshot(offline,store)).offline,true);
 record=record.replace('Caderazo','Caderaza');
 await assert.rejects(readSnapshot(offline,store),/offline/);
});
test('SDK payload is bundled byte-for-byte, with no external CDN loader',()=>{
 const path=new URL('../docs/portal/',import.meta.url);
 const code=readFileSync(new URL('sdk.mjs',path),'utf8');
 assert.doesNotMatch(code,/jsdelivr/);
 const pins=JSON.parse(code.match(/const pins=([^;]+);/)[1]);
 assert.equal(pins.length,4);
 for(const [name,digest] of pins)assert.equal(createHash('sha256').update(readFileSync(new URL('vendor/'+name,path))).digest('hex'),digest);
});
