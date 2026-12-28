import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {storagePlan,accountCapacity} from '../docs/portal/publisher.mjs';
test('direct Android package matches reviewed file and signing certificate shown on the site',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.1.apk',base));
 const digest=createHash('sha256').update(file).digest('hex');
 assert.equal(digest,'15fdb242ef0635897896455abca5caa62826ebac784fd5a813f4a676c23cfdc3');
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

test('Android 1.0.2 is the default with the prior build separate',async()=>{
 const base=new URL('../docs/android/',import.meta.url);
 const page=await readFile(new URL('index.html',base),'utf8');
 const file=await readFile(new URL('Boknex-1.0.2.apk',base));
 assert.equal(createHash('sha256').update(file).digest('hex'),'9129a0a1d2e84d503c9f813b8d39859c494fbd445d19ac7621ff980614c18b89');
 assert.ok(page.includes('9129a0a1d2e84d503c9f813b8d39859c494fbd445d19ac7621ff980614c18b89')&&page.includes('href="./Boknex-1.0.2.apk"'));
 assert.ok(page.includes('id="apk" href="./Boknex-1.0.2.apk"'));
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
