import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {once} from 'node:events';
import {betaPackage} from '../docs/catalogo/beta.mjs';
import {portableCatalogEntry} from '../src/portable-entries.mjs';
import {localStudio} from '../src/local-studio.mjs';
const m=betaPackage.envelope.manifest,now=Date.parse(m.expiresAt)-1000;
const file=new URL('../docs/catalogo/gallery.mjs',import.meta.url);
const names=['en','es'].flatMap(l=>['home','answer','training'].map(s=>'trinab-'+l+'-'+s+'.png'));
async function mod(){assert.ok(existsSync(file),'release-specific gallery missing');return import(file)}
test('preview is bound to the exact unexpired TriNab release and localized',async()=>{
 const {previewImages}=await mod();
 for(const lang of ['en','es'])assert.deepEqual(previewImages(m,lang,now).map(x=>x.src),names.filter(x=>x.includes('-'+lang+'-')));
 for(const release of [null,{...m,sequence:m.sequence+1},{...m,project:'other'},{...m,artifact:{...m.artifact,sha256:'f'.repeat(64)}}])assert.deepEqual(previewImages(release,'en',now),[]);
 assert.deepEqual(previewImages(m,'en',Date.parse(m.expiresAt)),[]);
});
test('all six real screenshots are bounded PNGs and available in portable and local studio',async()=>{
 const server=localStudio().listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const origin='http://127.0.0.1:'+server.address().port+'/boknex/catalogo/';
  for(const name of names){
   assert.equal(portableCatalogEntry('docs/catalogo/'+name),true);
   const p=await readFile(new URL('../docs/catalogo/'+name,import.meta.url));assert.equal(p.readUInt32BE(16),360);assert.equal(p.readUInt32BE(20),740);assert.ok(p.length<150000);
   const r=await fetch(origin+name);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await r.arrayBuffer()),p);
  }
  assert.equal((await fetch(origin+'trinab-es-unapproved.png')).status,404);
 }finally{await new Promise(r=>server.close(r))}
});
test('catalog, native build and offline shell include only intended gallery assets',async()=>{
 const rs=await Promise.all(['docs/catalogo/store.js','android/assets/store.mjs','android/build.mjs','android/Main.java','docs/catalogo/offline-worker.js'].map(x=>readFile(new URL('../'+x,import.meta.url),'utf8')));
 assert.match(rs[0],/renderGallery\(detail,release/);assert.match(rs[1],/renderGallery\(detail,release/);
 assert.match(rs[2],/gallery\.mjs/);
 assert.match(rs[3],/trinab-\(en\|es\)-\(home\|answer\|training\)\[\.\]png/);
 assert.match(rs[3],/\|gallery\)/);
 for(const name of names){assert.ok(rs[4].includes(name),name)}
 assert.match(rs[4],/boknex-shell-v7/);assert.match(rs[4],/caches\.delete\('boknex-shell-v6'\)/);
});
