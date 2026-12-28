import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadParts} from '../docs/portal/upload-checkpoint.mjs';
test('resume an interrupted upload in a new session without resending the first slab',async()=>{
 const step=40*1048576,file=new File([new Uint8Array(2*step+17)],'demo.zip');
 let saved,fail=true,received=0;
 class PinnedObject{
  constructor(n=0){this.n=n}
  static open(key,s){if(key!==s.key)throw Error('wrong account');return new PinnedObject(s.n)}
  seal(key){return {key,n:this.n}}
  size(){return this.n}
 }
 const account={appKey:()=>1,async upload(obj,stream){
  if(obj.n===step&&fail)throw Error('lost');
  let n=0;for await(const b of stream)n+=b.length;
  received+=n;return new PinnedObject(obj.n+n);
 }};
 const run=(ok=true)=>uploadParts({file,step,account,lib:{PinnedObject},id:'test',progress:()=>{},confirmResume:()=>ok,
  store:{get:async()=>structuredClone(saved),put:async(_,v)=>saved=structuredClone(v)}});
 await assert.rejects(run(),/lost/);assert.equal(saved.offset,step);
 await assert.rejects(run(false),/Cancelled/);
 account.appKey=()=>2;await assert.rejects(run(),/wrong account/);account.appKey=()=>1;
 saved.offset++;await assert.rejects(run(),/Invalid/);saved.offset--;
 fail=false;assert.equal((await run()).size(),file.size);assert.equal(received,file.size);
});
