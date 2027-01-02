import test from 'node:test';
import assert from 'node:assert/strict';
import {portableCatalogEntry} from '../src/portable-entries.mjs';

test('Portable includes the live catalog icon but excludes legacy payloads',()=>{
 assert.equal(portableCatalogEntry('docs/catalogo/index.html'),true);
 assert.equal(portableCatalogEntry('docs/catalogo/store.js'),true);
 assert.equal(portableCatalogEntry('docs/catalogo/beta.mjs'),true);
 assert.equal(portableCatalogEntry('docs/catalogo/trinab.png'),true);
 for(const path of ['docs/catalogo/v2/downloads.json','docs/catalogo/files/old.apk','docs/catalogo/unused.png','docs/catalogo/.hidden.html'])assert.equal(portableCatalogEntry(path),false,path);
});
