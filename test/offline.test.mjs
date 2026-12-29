import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {follow,following} from '../docs/catalogo/following.mjs';
import {saveCopies} from '../docs/catalogo/offline.mjs';
const store=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
test('follow only active public catalogs, deduplicate, never persist rejected links',async()=>{
 const s=store(),id='a'.repeat(64)+'/'+'b'.repeat(64),link='#sia='+id;
 const ok=async()=>[{project:'sample'}];
 for(const p of [link+'/sample','#package=private','#sia=javascript:alert(1)'])await assert.rejects(follow(p,s,ok));
 await assert.rejects(follow(link,s,async()=>[]));
 await assert.rejects(follow(link,s,async()=>{throw Error('Unsigned')}));
 assert.deepEqual(following(s),[]);
 await follow(link,s,ok);await follow('https://example.org/'+link,s,ok);
 assert.deepEqual(following(s),[{path:id,name:'sample'}]);
});
test('offline readiness requires complete verified blocks after writes',async()=>{
 const bundle=JSON.parse(readFileSync(new URL('./initial-catalog.json',import.meta.url)));
 bundle.sources.entries=bundle.sources.entries.slice(0,1);
 const d=bundle.sources.entries[0].route.data;
 const bytes=readFileSync(new URL('../docs/catalogo/files/'+d.sha256+'/Boknex-Reader-1.0.2.html',import.meta.url));
 const load=()=>({SharedSdk:{connect:()=>({object:()=>({size:()=>bytes.length,id:()=>d.objectId}),async *download(){yield bytes}})}});
 const cache={get:async()=>null,put:async()=>{throw Error('Quota')}};
 await assert.rejects(saveCopies(bundle,cache,store(),()=>{},load),/Storage unavailable/);
 cache.get=async()=>bytes;
 assert.equal(await saveCopies(bundle,cache,store(),()=>{},()=>{throw Error('offline')}),1);
 cache.get=async()=>Buffer.alloc(bytes.length);
 await assert.rejects(saveCopies(bundle,cache,store(),()=>{},()=>{throw Error('offline')}),/offline/);
});
