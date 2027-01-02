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

test('removed apps have no public listings, downloads or Sia routes',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const path of ['','v2/'])for(const feed of ['listings','downloads','sources']){
  const text=await readFile(new URL('../docs/catalogo/'+path+feed+'.json',import.meta.url),'utf8');
  assert.doesNotMatch(text,/bobak-pro|com\.caderazo/i);
 }
});
