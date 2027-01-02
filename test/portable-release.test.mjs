import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {portablePackage} from '../docs/portal/portable.mjs';
import {release} from '../docs/android/release.mjs';
import {inspectPackage,decodePackage} from '../docs/portal/receive.mjs';
test('web link and portable manifest describe the current signed Android release',async()=>{
 const {manifest:p}=await inspectPackage(portablePackage);
 const {manifest:a}=await inspectPackage(release);
 const read=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
 const code=(await read('docs/portal/receive-ui.mjs')).match(/decodePackage\(portable\?'([^']+)'/)[1];
 assert.deepEqual(decodePackage(code),portablePackage);
 assert.equal(p.version,'1.0.35');
 assert.equal(a.version,'1.0.26');
 assert.equal(p.artifact.sha256,'2608faa27cbfd0e822aa9f02d12328ba3a291266d3992e341d02d7b8e047fa3c');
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

test('README standalone launcher digest matches the actual published file',async()=>{
 const launcher=await readFile(new URL('../docs/Boknex-Start.html',import.meta.url));
 const doc=await readFile(new URL('../README.md',import.meta.url),'utf8');
 const published=doc.match(/Boknex-Start[.]html\]\([^)]*\) \(SHA-256 ([a-f0-9]{64})\)/)?.[1];
 assert.equal(published,createHash('sha256').update(launcher).digest('hex'));
});
