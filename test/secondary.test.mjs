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
