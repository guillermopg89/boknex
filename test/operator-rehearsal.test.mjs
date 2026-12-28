import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFile,mkdtemp,writeFile,rm,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {resolveReader,operator} from '../docs/catalogo/reader-route.mjs';
test('operator transition rehearsal on published data keeps publisher signatures and rejects mixed feeds',async t=>{
 const root=new URL('../docs/catalogo/',import.meta.url);
 const get=async name=>JSON.parse(await readFile(new URL(name,root),'utf8'));
 const listings=await get('listings.json'),downloads=await get('downloads.json'),index=await get('sources.json');
 const dir=await mkdtemp(join(tmpdir(),'boknex-rehearsal-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const nextKey=publicKey.export({format:'der',type:'spki'}).toString('base64');
 const seal=(domain,data)=>({data,signature:sign(null,Buffer.from(domain+'\n'+JSON.stringify(data)),privateKey).toString('base64')});
 await writeFile(join(dir,'package.json'),'{"type":"module"}');
 for(const name of ['listings.js','download.js','manifest.js'])await copyFile(new URL(name,root),join(dir,name));
 const source=await readFile(new URL('reader-route.mjs',root),'utf8');
 await writeFile(join(dir,'candidate.mjs'),source.replace(operator,nextKey));
 const candidate=await import(pathToFileURL(join(dir,'candidate.mjs')));
 assert.equal(candidate.operator,nextKey);
 assert.ok(index.entries.length>0);
 for(const {route} of index.entries){
  const current={listings,downloads,route},id=route.data.id;
  const fresh={listings:seal('boknex-list-v1',{...listings.data,revision:listings.data.revision+1}),
   downloads:seal('boknex-delivery-v1',{...downloads.data,revision:downloads.data.revision+1}),
   route:seal('boknex-public-reader-v1',route.data)};
  const run=(resolver,b)=>resolver(b,{getItem:()=>null,setItem:()=>{}},Date.now(),id);
  const old=await run(resolveReader,current),updated=await run(candidate.resolveReader,fresh);
  assert.deepEqual(updated.artifact,old.artifact);
  await assert.rejects(run(resolveReader,fresh));
  await assert.rejects(run(candidate.resolveReader,current));
  for(const name of Object.keys(current))await assert.rejects(run(candidate.resolveReader,{...fresh,[name]:current[name]}));
 }
});
