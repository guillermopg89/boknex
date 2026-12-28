import test from 'node:test';
import assert from 'node:assert/strict';
import {blockSize as M,blockMap,assemble} from '../docs/catalogo/blocks.mjs';
import {sha} from '../docs/catalogo/download.js';
test('128 MiB: restart, replace two blocks, repair one damaged block',async()=>{
 const data=new Uint8Array(128*M);
 for(let i=0;i<128;i++)data.fill(i,i*M,(i+1)*M);
 const map=new Map(),cache={get:async h=>map.get(h),put:async(h,b)=>map.set(h,b.slice())};
 let received=0,stop=57*M;
 async function run(){
  const artifact={bytes:data.length,sha256:await sha(data)};
  return assemble({artifact,deadline:Date.now()+60000},await blockMap(data),async(p,n)=>{
   if(p===stop)throw Error('interrupted');
   received+=n;return data.subarray(p,p+n);
  },cache);
 }
 await assert.rejects(run(),/interrupted/);assert.equal(received,57*M);
 stop=-1;await run();assert.equal(received,128*M);
 data[0]++;data[data.length-1]++;received=0;
 await run();assert.equal(received,2*M);
 map.get((await blockMap(data))[54])[0]^=1;received=0;
 await run();assert.equal(received,M);
});
