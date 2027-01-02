import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {buildBinaryDelta,binaryDeltaLimit} from '../docs/portal/binary-delta.mjs';
const url=new URL('../docs/portal/estimate.mjs',import.meta.url);
async function compare(a,b){assert.ok(existsSync(url),'local estimator missing');return (await import(url)).compareVersions(a,b)}
test('reports exact dense patch size without retaining files or hashes',async()=>{
 const data=new Uint8Array(512*1024);let x=1234567;for(let i=0;i<data.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;data[i]=x&255}
 const next=data.slice();next.fill(66,400*1024,448*1024);
 const a=new Blob([data]),b=new Blob([next]),patch=await buildBinaryDelta(a,b,{profile:'dense'});
 assert.ok(patch);
 assert.deepEqual(await compare(a,b),{mode:'delta',fullBytes:b.size,transferBytes:patch.blob.size,savedBytes:b.size-patch.blob.size});
});
test('distinguishes unchanged files from a full-download fallback',async()=>{
 assert.deepEqual(await compare(new Blob(['abc']),new Blob(['abc'])),{mode:'identical',fullBytes:3,transferBytes:null,savedBytes:null});
 assert.deepEqual(await compare(new Blob(['abc']),new Blob(['xyz'])),{mode:'full',fullBytes:3,transferBytes:3,savedBytes:0});
 assert.deepEqual(await compare(new Blob(['abc']),new Blob(['xy'])),{mode:'full',fullBytes:2,transferBytes:2,savedBytes:0});
});
test('rejects invalid input and oversized blobs before any read',async()=>{
 class Unreadable extends Blob{arrayBuffer(){assert.fail('must not read oversized or invalid input')}}
 const big=new Unreadable([new Uint8Array(binaryDeltaLimit+1)]);
 for(const pair of [[big,new Blob(['a'])],[new Blob(['a']),big],[new Blob([]),new Blob(['a'])],[null,new Blob(['a'])]])await assert.rejects(compare(...pair),/Invalid delta input/);
});
test('estimator is reachable, has local-only CSP, and does not add forms or network operations',async()=>{
 const guide=await readFile(new URL('../docs/portal/pilot.html',import.meta.url),'utf8');
 assert.match(guide,/href="estimate.html"/);
 const html=await readFile(new URL('../docs/portal/estimate.html',import.meta.url),'utf8');
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);
 assert.match(html,/id="oldFile" type="file"/);assert.match(html,/id="newFile" type="file"/);assert.match(html,/id="result" role="status"/);
 assert.doesNotMatch(html,/<form\b|<script[^>]+src="https?:/);
 const js=await readFile(new URL('../docs/portal/estimate-ui.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(js,/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|indexedDB|localStorage\.setItem/);
});
