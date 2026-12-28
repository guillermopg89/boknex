import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeProof,checkProof} from '../src/secondary.mjs';
const get=async name=>JSON.parse(await readFile(new URL('../docs/catalogo/'+name+'.json',import.meta.url),'utf8'));
const [l,d,s,p]=await Promise.all(['listings','downloads','sources','secondary'].map(get));
test('both operators sign matching public feeds and every active route',async()=>{
 assert.equal(await checkProof(l,d,s,p),2+s.entries.length);
 for(let i=0;i<p.signatures.length;i++){
  const bad=structuredClone(p);bad.signatures[i]=l.signature;
  await assert.rejects(checkProof(l,d,s,bad),/Second signature/);
 }
 await assert.rejects(checkProof(l,d,s,{...p,signatures:p.signatures.slice(1)}));
 await assert.rejects(checkProof({...l,signature:p.signatures[0]},d,s,p));
 await assert.rejects(makeProof(l,d,s,generateKeyPairSync('ed25519').privateKey));
});

import {resolveReader,resolveCurrent,currentOperator} from '../docs/catalogo/reader-route.mjs';
import {secondary} from '../src/secondary.mjs';
test('installed clients and migrated clients receive identical artifacts and reject other keys',async()=>{
 assert.equal(currentOperator,secondary);
 const [listings,downloads,sources]=await Promise.all(['v2/listings','v2/downloads','v2/sources'].map(get));
 const store={getItem:()=>null,setItem:()=>{}};
 for(const [i,{route}] of sources.entries.entries()){
  const a={listings:l,downloads:d,route:s.entries[i].route},b={listings,downloads,route};
  const run=(resolver,bundle)=>resolver(bundle,store,Date.now(),route.data.id);
  assert.deepEqual((await run(resolveReader,a)).artifact,(await run(resolveCurrent,b)).artifact);
  await assert.rejects(run(resolveCurrent,a));
  await assert.rejects(run(resolveReader,b));
  await assert.rejects(run(resolveCurrent,{...b,route:a.route}));
 }
});
