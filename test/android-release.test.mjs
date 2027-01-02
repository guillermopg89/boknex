import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {storagePlan,accountCapacity} from '../docs/portal/publisher.mjs';
test('direct Android package matches reviewed file and signing certificate shown on the site',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.3.apk',base));
 const digest=createHash('sha256').update(file).digest('hex');
 assert.equal(digest,'a35613b8dbb9804f9e39494b0c33250cc557283b3207b6a75087ad3b606b9300');
 assert.ok(page.includes(digest)&&page.includes('a7c64eb561b01d042ff74499039a882b59b2066e2ccee67e16ba6030eec359c4'));
});
test('20 GiB budget distinguishes logical space, network transfer and verification',()=>{
 const size=20*1024**3,p=storagePlan(size);
 assert.equal(p.slabs,512);assert.equal(p.logicalBytes,size);
 assert.equal(p.encodedBytes,size*3);assert.equal(p.verificationReadBytes,size);
 assert.ok(accountCapacity({ready:true,remainingStorage:size-1}).browserMaxBytes<size);
 assert.equal(accountCapacity({ready:true,remainingStorage:size}).browserMaxBytes,size);
 assert.equal(accountCapacity({ready:false,remainingStorage:size}),null);
});

test('use the original light integration badge on all dark surfaces',async()=>{
 const docs=new URL('../docs/',import.meta.url);
 const bytes=await readFile(new URL('built-on-sia.png',docs));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'073569376bcf402bb2e58ecf52e5203dfd410d412f29f75c1e57d0eace687ef7');
 for(const path of ['index.html','portal/index.html','portal/publish.html','catalogo/index.html','catalogo/reader-sia.html','android/index.html']){
  const file=new URL(path,docs),s=await readFile(file,'utf8');
  assert.equal(new URL(s.match(/alt="Built on Sia" src="([^"]+)"/)[1],file).href,new URL('built-on-sia.png',docs).href);
  assert.ok(s.includes("img-src 'self'"));
 }
});

test('Android 1.0.4 remains available as a previous release',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.4.apk',base));
 assert.equal(createHash('sha256').update(file).digest('hex'),'d3f2019a7b5f7247b873122ba32f841a85615c3a0bcd3ce827eae7a84d32d529');
 assert.ok(page.includes('d3f2019a7b5f7247b873122ba32f841a85615c3a0bcd3ce827eae7a84d32d529')&&page.includes('href="./Boknex-1.0.4.apk"'));
 assert.ok(!page.includes('id="apk" href="./Boknex-1.0.4.apk"'));
});
test('Android 1.0.5 remains downloadable',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.5.apk',base));
 const digest=createHash('sha256').update(file).digest('hex');
 assert.equal(digest,'932a1764f489777f2b78b12a7887ddbaf8338af5f65de88d2ba4ffc4d369d5d0');
 assert.ok(page.includes(digest)&&page.includes('href="./Boknex-1.0.5.apk"'));
});

test('credits include complete distribution notices on all entry points',async()=>{
 const root=new URL('../docs/',import.meta.url),file=new URL('licenses.txt',root);
 const text=await readFile(file,'utf8');
 for(const name of ['../LICENSE','portal/hash/LICENSE','portal/NOTICE.txt'])assert.ok(text.replaceAll('\r','').includes((await readFile(new URL(name,root),'utf8')).replaceAll('\r','')));
 for(const p of ['index.html','portal/publish.html','portal/index.html','catalogo/index.html','catalogo/reader-sia.html','android/index.html']){
  const page=new URL(p,root),s=await readFile(page,'utf8');
  assert.equal(new URL(s.match(/href="([^"]*licenses.txt)"/)[1],page).href,file.href);
 }
});

test('Android 1.0.25 remains available',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.25.apk',base));
 const digest=createHash('sha256').update(file).digest('hex');
 assert.equal(digest,'ba4fe52255cc5c21cc03e9da4409bf15c74ad34a5324cf5053bd0c29d2fca83b');
 assert.ok(page.includes(digest)&&page.includes('href="./Boknex-1.0.25.apk"'));
});

import {download} from '../docs/android/download.mjs';
import {release} from '../docs/android/release.mjs';
import {inspectPackage} from '../docs/portal/receive.mjs';
test('Sia Android package matches signed APK and publisher channel',async()=>{
 const root=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',root),'utf8');
 const {manifest,fingerprint}=await inspectPackage(release);
 assert.ok(page.includes('/'+fingerprint+'/'+manifest.project+'"'));
 assert.ok(page.includes('https://*.sia.host:*'));
 const bytes=await readFile(new URL(manifest.artifact.name,root));
 const blob=await download(release,()=>{},async function*(){yield bytes});
 assert.deepEqual(Buffer.from(await blob.arrayBuffer()),bytes);
 await assert.rejects(download(release,()=>{},async function*(){yield bytes.subarray(5)}));
 const bad=structuredClone(release);bad.envelope.manifest.sequence++;
 await assert.rejects(download(bad,()=>{},async function*(){yield bytes}));
});

test('My apps restricts built-in packages and gates additional APKs by saved signer',async()=>{
 const manifest=await readFile(new URL('../android/AndroidManifest.xml',import.meta.url),'utf8');
 const java=await readFile(new URL('../android/Main.java',import.meta.url),'utf8');
 const expected=["com.guillermo.trinab"];
 assert.doesNotMatch(manifest,/QUERY_ALL_PACKAGES/);
 assert.deepEqual([...manifest.matchAll(/<package android:name="([^"]+)"/g)].map(m=>m[1]),expected);
 for(const id of expected)assert.ok(java.includes('case "'+id+'":'));
 assert.match(java,/default: return null;/);
 const saved=await readFile(new URL('../android/SavedApps.java',import.meta.url),'utf8');
 assert.doesNotMatch(java+saved,/getInstalledPackages|getInstalledApplications|queryIntentActivities/);
 assert.ok(java.includes('SavedApps.installed(Main.this,pkg)'));
 assert.ok(saved.includes('expected.equals(certificateSet(current))'));
 assert.ok(java.indexOf('SavedApps.remember(')>java.indexOf('VerifiedExport.save('));
 assert.doesNotMatch(java,/com\.iptv\.salon|com\.caderazo/);
});

 test('Android 1.0.26 default matches exact signed release',async()=>{const base=new URL('../docs/android/',import.meta.url),page=await readFile(new URL('index.html',base),'utf8'),file=await readFile(new URL('Boknex-1.0.26.apk',base));assert.equal(createHash('sha256').update(file).digest('hex'),'186793a0ba26e652a04e5830af255ace1087cb65d0008ce9e67bbe12875392a4');assert.ok(page.includes('186793a0ba26e652a04e5830af255ace1087cb65d0008ce9e67bbe12875392a4')&&page.includes('id="apk" href="./Boknex-1.0.26.apk"'));});
