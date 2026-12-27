import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {signManifest} from '../src/manifest.mjs';
import {readRelease} from '../src/boknex-reader.mjs';

async function fixture(t){
  const dir=await mkdtemp(join(tmpdir(),'boknex-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const [meta,key,out,input]=['manifest.json','publisher.pem','result','source'].map(p=>join(dir,p));
  const {privateKey,publicKey}=generateKeyPairSync('ed25519');
  const data=Buffer.from('abc');
  const manifest={schema:1,project:'sample',version:'1.0.1',sequence:2,expiresAt:new Date(Date.now()+3600000).toISOString(),
    artifact:{name:'example.txt',bytes:3,sha256:createHash('sha256').update(data).digest('hex'),indexer:'https://sia.storage',objectId:'fixture',sharingSeed:'1'.repeat(64)}};
  await writeFile(meta,JSON.stringify(signManifest(manifest,privateKey)));
  await writeFile(key,publicKey.export({format:'pem',type:'spki'}));
  await writeFile(input,data);
  return {dir,meta,key,out,input,data,local:['local',meta,key,'sample','2','3',out,input],sia:['sia',meta,key,'sample','2','3',out]};
}
test('local CLI exports verified bytes without disclosing sharing references',async t=>{
  const f=await fixture(t);
  const p=spawnSync(process.execPath,[fileURLToPath(new URL('../src/boknex-reader.mjs',import.meta.url)),...f.local],{encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);
  assert.equal(JSON.parse(p.stdout).sequence,2);
  assert.ok(!p.stdout.includes('1'.repeat(64)));
  assert.deepEqual(await readFile(f.out),f.data);
});
for(const [what,i,value] of [['rollback',4,'3'],['wrong project',3,'other'],['size cap',5,'2'],['invalid cap',5,'0'],['unknown mode',0,'auto']]){
  test(what+' rejected before connecting',async t=>{
    const f=await fixture(t);let calls=0;
    f.sia[i]=value;
    await assert.rejects(readRelease(f.sia,{connect:()=>{calls++}}));
    assert.equal(calls,0);
    assert.equal((await readdir(f.dir)).length,3);
  });
}
test('changed bytes and expired export leave no partial file',async t=>{
  const f=await fixture(t);
  await writeFile(f.input,'abd');
  await assert.rejects(readRelease(f.local),/integrity/);
  await writeFile(f.input,f.data);
  let i=0;
  await assert.rejects(readRelease(f.local,{clock:()=>Date.now()+i++*7200000}),/Expired/);
  assert.equal((await readdir(f.dir)).length,3);
});
test('existing output survives',async t=>{
  const f=await fixture(t);await writeFile(f.out,'keep');
  await assert.rejects(readRelease(f.local),/exists/);
  assert.equal(await readFile(f.out,'utf8'),'keep');
});
test('modified metadata fails before network access',async t=>{
  const f=await fixture(t);
  await writeFile(f.meta,(await readFile(f.meta,'utf8')).replace('1.0.1','1.0.2'));
  await assert.rejects(readRelease(f.sia),/signature/);
});
test('simulated Sia recipient checks object and exports exact payload',async t=>{
  const f=await fixture(t);
  const connect=async()=>({object:async()=>({id:()=>'fixture',size:()=>3n}),download:()=>new Blob([f.data]).stream()});
  await readRelease(f.sia,{connect});
  assert.deepEqual(await readFile(f.out),f.data);
});
