import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {release} from '../docs/android/release.mjs';
import {checkArtifact,allowedSiaHost} from '../src/recovery-guard.mjs';

test('recovery allows only the configured indexer and Sia host domains',()=>{
 for(const host of ['sia.storage','api.sia.storage','a.sia.host'])assert.equal(allowedSiaHost(host),true,host);
 for(const host of ['github.com','cdn.jsdelivr.net','sia.storage.evil.com','evil-sia.host','example.com','127.0.0.1','sia.host'])assert.equal(allowedSiaHost(host),false,host);
});

test('a recovered APK is verified independently from its trusted signed release',async()=>{
 const root=await mkdtemp(join(tmpdir(),'boknex-recovery-test-'));
 try{
  const a=release.envelope.manifest.artifact, file=join(root,a.name);
  const bytes=await readFile(new URL('../docs/android/'+a.name,import.meta.url));
  await writeFile(file,bytes);
  const now=Date.parse(release.envelope.manifest.expiresAt)-1;
  const result=await checkArtifact(file,release,now);
  assert.equal(result.sha256,a.sha256);
  assert.equal(result.bytes,a.bytes);
  assert.equal(result.sequence,release.envelope.manifest.sequence);
  bytes[0]^=1;await writeFile(file,bytes);
  await assert.rejects(checkArtifact(file,release,now),/digest/i);
  await writeFile(file,bytes.subarray(0,-1));
  await assert.rejects(checkArtifact(file,release,now),/size/i);
  await writeFile(file,bytes);await assert.rejects(checkArtifact(file,release,Date.parse(release.envelope.manifest.expiresAt)),/release/i);
 }finally{await rm(root,{recursive:true,force:true})}
});
