import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseFilename,publicationFile,suggestRelease} from '../docs/portal/projects.mjs';
test('Studio normalizes only the download name and preserves every byte',async()=>{
 const input=new File([new Uint8Array([0,255,37])],'Mi Aplicación 1.2.3.apk',{lastModified:123});
 const output=publicationFile(input);
 assert.equal(output.name,'Mi-Aplicacion-1.2.3.apk');
 assert.equal(input.name,'Mi Aplicación 1.2.3.apk');
 assert.deepEqual(await output.arrayBuffer(),await input.arrayBuffer());
 assert.equal(output.lastModified,123);
 assert.deepEqual(suggestRelease(output.name,[]),{project:'mi-aplicacion',version:'1.2.3',seq:1});
});
test('Studio rejects unsafe names and preserves valid multi-part extensions',()=>{
 for(const bad of ['CON.apk','nul.exe','a'.repeat(130)+'.zip','app.','foo.a pk','.apk'])assert.equal(releaseFilename(bad),'');
 assert.equal(releaseFilename('Prueba móvil.tar.gz'),'Prueba-movil.tar.gz');
});

test('Studio keeps publisher access files out of releases',()=>{
 for(const name of ['boknex-access.boknex','access (1).BOKNEX']){
  assert.equal(releaseFilename(name),'');
  assert.throws(()=>publicationFile(new File(['sample'],name)));
 }
});
