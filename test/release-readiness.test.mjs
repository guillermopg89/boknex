import test from 'node:test';
import assert from 'node:assert/strict';
import {activity,record,reset} from '../docs/catalogo/activity.mjs';
import {classify} from '../docs/portal/intake.mjs';
import {transfer} from '../docs/catalogo/transfer.mjs';
import {sha} from '../docs/catalogo/download.js';
test('signed catalog intake distinguishes collisions, stale versions and new applications',()=>{
 const old={id:'a/b',publisher:'key',project:'demo',envelope:{manifest:{sequence:1}}};
 const current={...old,envelope:{manifest:{sequence:2}}};
 assert.equal(classify(old,[],[]),'new');
 assert.equal(classify(old,[old],[]),'reserved');
 assert.equal(classify(old,[old],[old]),'stale');
 assert.equal(classify(current,[old],[old]),'update');
 assert.equal(classify({...current,publisher:'other'},[old],[old]),'identity');
 assert.equal(classify({...current,id:'b/c'},[old],[old]),'project');
});
test('local counts exclude reused blocks and contain no identifiers',()=>{
 let data;
 const store={getItem:()=>data,setItem:(_,v)=>data=v,removeItem:()=>data=null};
 record(store,20,3);record(store,20,20);record(store,3,7);
 assert.deepEqual(JSON.parse(data),{verified:2,received:17,reused:23});
 reset(store);assert.equal(activity(store).verified,0);
});
test('transfer without DOM checks ranges, release hash and cache reuse',async()=>{
 const data=Uint8Array.of(1,2,3),hash=await sha(data);
 const reader={artifact:{bytes:3,sha256:hash,indexer:'https://sia.storage',sharingSeed:'1'.repeat(64),objectId:'demo'},deadline:Date.now()+60000};
 let count=0,saved;
 const cache={get:async()=>saved,put:async(_,x)=>saved=x};
 const load=async()=>({SharedSdk:{connect:async()=>({object:()=>({id:()=>'demo',size:()=>3}),async *download(){count++;yield data}})}});
 assert.equal((await transfer(reader,[hash],{load,cache})).reused,0);
 assert.equal((await transfer(reader,[hash],{load,cache})).reused,3);
 assert.equal(count,1);
 await assert.rejects(transfer(reader,['0'.repeat(64)],{load}),/Block mismatch/);
 await assert.rejects(transfer({...reader,deadline:0},[hash],{load}),/Expired/);
});

import {totals} from '../docs/catalogo/network.mjs';
test('storage totals count distinct objects and reject inconsistent sharing stats',async()=>{
 const route={deadline:Date.now()+60000,artifact:{objectId:'demo',sharingSeed:'key',bytes:12,indexer:'https://sia.storage'}};
 let count=1;
 const load=async()=>({SharedSdk:{connect:async()=>({object:()=>({id:()=>'demo',size:()=>12}),stats:()=>({objectCount:count,objectSize:12,pinnedData:4096})})}});
 assert.deepEqual(await totals([route,route],load),{objects:1,bytes:12,pinned:4096});
 count=2;
 await assert.rejects(totals([route],load),/Mismatch/);
 await assert.rejects(totals([{...route,deadline:0}],load));
});
