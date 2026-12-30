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
 assert.equal(p.version,'1.0.28');
 assert.equal(a.version,'1.0.19');
 assert.equal(p.artifact.sha256,'0061e50828798d0d688765687f22287dece7951ba8002a80db79bd704339e3f0');
 assert.ok((await read('src/build-portable.mjs')).includes("const portableVersion='"+p.version+"'"));
 assert.ok((await read('README.md')).includes('signed '+a.version+' APK'));
 assert.equal(p.project,'boknex-portable');
 assert.equal(p.artifact.name,'Boknex-Portable-'+p.version+'.zip');
 assert.ok((await read('README.md')).includes(p.artifact.sha256));
});

test('Android follows the signed Portable publisher and offers the current ZIP',async()=>{
 const {manifest,fingerprint}=await inspectPackage(portablePackage);
 const source=await readFile(new URL('../android/assets/client.mjs',import.meta.url),'utf8');
 const channel=source.match(/const portableChannel='([^']+)'/)[1];
 const {channelParts}=await import('../docs/portal/sia-channel.mjs');
 const [,pin,project]=channelParts(channel);
 assert.equal(pin,fingerprint);
 assert.equal(project,manifest.project);
 assert.ok(source.includes('resolveSia(portableChannel,localStorage)'));
});
