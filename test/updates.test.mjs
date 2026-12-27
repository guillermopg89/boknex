import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {audit} from '../src/verify-live.mjs';
import {pendingUpdates} from '../docs/catalogo/pending.js';
const apps=[{id:'a'},{id:'b'}];
const make=(sequence,deadline=200)=>({manifest:{project:'reader',sequence},deadline});
const store=value=>({getItem:()=>value});
test('only newer unexpired releases of previously downloaded apps appear',()=>{
 const items=new Map([['a',make(3)],['removed',make(3)]]);
 assert.deepEqual(pendingUpdates(apps,items,store('2'),100),['a']);
 for(const v of [null,'','0','-1','1.5','3','4','broken'])assert.deepEqual(pendingUpdates(apps,items,store(v),100),[]);
 assert.deepEqual(pendingUpdates(apps,items,store('2'),200),[]);
 assert.deepEqual(pendingUpdates(apps,items,{getItem(){throw Error()}},100),[]);
});
const read=url=>readFile(new URL('../docs/'+new URL(url).pathname.slice('/boknex/'.length),import.meta.url));
test('deployment verification rejects changed HTML and expired metadata',async()=>{
 await assert.rejects(audit({read:url=>url.endsWith('index.html')?Buffer.from('changed'):read(url)}),/mismatch/);
 await assert.rejects(audit({read,now:Date.UTC(2099,0,1)}),/index|expired/i);
});
test('offline copy of the deployed application passes verification and altered payloads fail',async t=>{
 let change=false;
 t.mock.method(globalThis,'fetch',async url=>{
  const data=await read(url);if(change)data[0]^=1;return new Response(data);
 });
 const result=await audit({read});assert.ok(result.downloaded>0);assert.ok(result.bytes>0);
 change=true;await assert.rejects(audit({read}),/Integrity/);
});
