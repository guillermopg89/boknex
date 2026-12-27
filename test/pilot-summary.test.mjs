import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotSummary} from '../docs/portal/request.js';
import {demo} from '../src/pilot.mjs';
const sample=await demo();
test('actual demo cannot be described as Sia use',()=>{
 const r=pilotSummary(JSON.stringify(sample));
 assert.equal(r.live,false);assert.match(r.feedback,/No Sia network use/);
});
test('only fixed summary reaches the public draft',()=>{
 const r=pilotSummary(JSON.stringify({...sample,mode:'sia',combinedBytes:3988840}));
 const url=new URL(r.href);
 assert.equal(url.origin,'https://github.com');assert.equal(url.searchParams.get('feedback'),r.feedback);
 assert.doesNotMatch(r.href,/3988840|combinedBytes/);assert(r.live);
});
test('refuse raw payloads, unexpected fields and failed checks',()=>{
 for(const delta of [{mode:'test-adapter'},{verified:1},{combinedBytes:33},{sharingSeed:'private'},{distinctPayloads:false},{sequenceAdvanced:false},{tool:'other'}])assert.throws(()=>pilotSummary(JSON.stringify({...sample,...delta})));
 for(const raw of ['null','{',' '.repeat(513),'secret'])assert.throws(()=>pilotSummary(raw));
});
