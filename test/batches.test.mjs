import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,blockMap,blockSize} from '../docs/catalogo/blocks.mjs';
import {sha} from '../docs/catalogo/download.js';
const data=Buffer.concat([Buffer.alloc(blockSize,42),Buffer.alloc(blockSize,15),Buffer.from('abc')]);
const fixture=async b=>({deadline:Date.now()+10000,artifact:{bytes:b.length,sha256:await sha(b)}});
const read=(b,calls)=>async(offset,length)=>{calls.push(offset);return b.subarray(offset,offset+length)};

test('batch consecutive misses but skip valid cached blocks',async()=>{
 const file=await fixture(data),map=await blockMap(data),calls=[];
 const cache={get:async h=>h===map[1]?data.subarray(blockSize,2*blockSize):null,put:async()=>{}};
 assert.ok(data.equals(await assemble(file,map,read(data,calls),undefined,undefined,32)));
 assert.deepEqual(calls,[0]);calls.length=0;
 assert.ok(data.equals(await assemble(file,map,read(data,calls),cache,undefined,32)));
 assert.deepEqual(calls,[0,2*blockSize]);
 await assert.rejects(assemble(file,map,read(data,[]),cache,undefined,33));
});

test('Bobak public archive matches the original ARM64 release',async()=>{
 const {readFile}=await import('node:fs/promises');
 const json=async name=>JSON.parse(await readFile(new URL('../docs/catalogo/v2/'+name+'.json',import.meta.url)));
 const id='guillermopg89/bobak-pro-releases';
 const m=(await json('downloads')).data.entries.find(e=>e.id===id).envelope.manifest;
 const route=(await json('sources')).entries.find(e=>e.route.data.id===id);
 assert.equal(m.artifact.sha256,'3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee');
 assert.equal(m.version,'1.0.22');assert.equal(m.details.architecture,'arm64');
 assert.equal(route.route.data.sha256,m.artifact.sha256);
 assert.equal(route.blocks.length,32);
});
