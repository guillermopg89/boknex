import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {portablePackage} from '../docs/portal/portable.mjs';
import {release} from '../docs/android/release.mjs';
import {inspectPackage,decodePackage} from '../docs/portal/receive.mjs';
test('web link and portable manifest describe the current signed Android release',async()=>{
 const {manifest:p}=await inspectPackage(portablePackage);
 const {manifest:a}=await inspectPackage(release);
 const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
 const code=(await read('docs/portal/receive-ui.mjs')).match(/decodePackage\(portable\?'([^']+)'/)[1];
 assert.deepEqual(decodePackage(code),portablePackage);
 assert.equal(p.version,a.version);
 assert.equal(p.project,'boknex-portable');
 assert.equal(p.artifact.name,'Boknex-Portable-'+a.version+'.zip');
 assert.ok((await read('README.md')).includes(p.artifact.sha256));
});
