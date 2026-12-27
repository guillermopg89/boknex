import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspect,limit} from '../docs/portal/inspect.mjs';

test('reject empty and oversize inputs before reading',async()=>{
 assert.equal(limit,20*1024**3);
 for(const size of [0,limit+1,-1,1.2])await assert.rejects(inspect({size}),/size/);
});
test('resume a failed block without double counting',async()=>{
 const data=Buffer.alloc(4194309,37),reads=[],progress=[];
 const file={size:data.length,slice(a,b){
  reads.push(a);
  if(reads.length===2)throw Error('interrupted');
  return new Blob([data.subarray(a,b)]);
 }};
 assert.equal(await inspect(file,x=>progress.push(x)),createHash('sha256').update(data).digest('hex'));
 assert.deepEqual(reads,[0,4194304,4194304]);
 assert.deepEqual(progress,[4194304,data.length]);
});
test('reject truncated blocks',async()=>{
 await assert.rejects(inspect({size:1,slice:()=>new Blob([])}),/short read/);
});
