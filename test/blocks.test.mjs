import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,blockMap,blockSize} from '../docs/catalogo/blocks.mjs';
import {sha} from '../docs/catalogo/download.js';
const data=Buffer.concat([Buffer.alloc(blockSize,42),Buffer.alloc(blockSize,15),Buffer.from('abc')]);
const fixture=async b=>({deadline:Date.now()+10000,artifact:{bytes:b.length,sha256:await sha(b)}});
const read=(b,calls)=>async(offset,length)=>{calls.push(offset);return b.subarray(offset,offset+length)};
const saved=new Map(),cache={get:async h=>saved.get(h),put:async(h,b)=>saved.set(h,b)};
test('resume after interruption, reuse unchanged blocks and repair a corrupt block',async()=>{
 const file=await fixture(data),map=await blockMap(data);
 await assert.rejects(assemble(file,map,cacheRead,cache),/interrupt/);
 async function cacheRead(offset,length){if(offset)throw Error('interrupt');return data.subarray(offset,offset+length)}
 const calls=[];
 assert.ok(data.equals(await assemble(file,map,read(data,calls),cache)));
 assert.deepEqual(calls,[blockSize,blockSize*2]);
 const update=Buffer.from(data);update[blockSize+2]=0;
 const changed=[];
 assert.ok(update.equals(await assemble(await fixture(update),await blockMap(update),read(update,changed),cache)));
 assert.deepEqual(changed,[blockSize]);
 saved.set(map[0],Buffer.alloc(blockSize));
 const repair=[];await assemble(file,map,read(data,repair),cache);
 assert.deepEqual(repair,[0]);
});
test('reject substituted bytes, malformed maps and expired releases',async()=>{
 const file=await fixture(data),map=await blockMap(data);
 await assert.rejects(assemble(file,[],read(data,[])));
 await assert.rejects(assemble(file,map,async()=>Buffer.alloc(10)));
 await assert.rejects(assemble({...file,deadline:0},map,read(data,[])));
 await assert.rejects(assemble({...file,artifact:{...file.artifact,sha256:'f'.repeat(64)}},map,read(data,[])),/Release mismatch/);
});
import {transfer} from '../docs/catalogo/transfer.mjs';
import {suggestRelease} from '../docs/portal/projects.mjs';
test('resume an interrupted Sia range at the exact byte',async()=>{
 const reader=await fixture(data),calls=[];
 Object.assign(reader.artifact,{sharingSeed:'a'.repeat(64),indexer:'https://sia.storage',objectId:'id'});
 const load=()=>({SharedSdk:{connect:()=>({object:()=>({id:()=>'id',size:()=>data.length}),async *download(obj,{offset,length}){
  calls.push([offset,length]);
  if(!offset){yield data.subarray(0,12345);throw Error('Disconnected')}
  yield data.subarray(offset);
 }})}});
 const result=await transfer(reader,await blockMap(data),{load});
 assert.ok(data.equals(result.bytes));
 assert.deepEqual(calls,[[0,data.length],[12345,data.length-12345]]);
});
test('recognize version before Android architecture',()=>{
 assert.deepEqual(suggestRelease('Bobak-Pro-1.0.22-arm64-v8a.apk',[{project:'bobak-pro',sequence:4}]),{project:'bobak-pro',version:'1.0.22',seq:5});
});
