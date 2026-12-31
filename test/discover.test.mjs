import test from 'node:test';
import assert from 'node:assert/strict';
import {discover} from '../docs/catalogo/discover.mjs';
const a={id:'com.caderazo.app',name:'Caderazo',author:'GPG Digital',category:'Juegos',source:'play',description:'Carrera de balonmano'};
const b={...a,name:'Bobak Pro',id:'guillermopg89/bobak-pro-releases',category:'Android',description:'Archivo',source:'github'};
const search=(text,rows=[a,b])=>discover(rows,text,x=>x,()=>true,'sample');
test('discover by function, multiple words, platform and language',()=>{
 for(const term of ['handball','balonmáno','android deporte','juego GPG'])assert.deepEqual(search(term).items,[a]);
 for(const term of ['IPTV','video android','tv player'])assert.deepEqual(search(term).items,[b]);
});
test('recommend only a unique near name without selecting it',()=>{
 for(const term of ['caderzo','caderazoo','caderzao','caderaso','bobak-proo']){
  const r=search(term);
  assert.equal(r.suggestion,term.startsWith('b')?b.name:a.name);
  assert.equal(r.items.length,0);
 }
 assert.equal(search('caderzo',[b]).suggestion,undefined);
 assert.equal(search('caderzo',[a,{...a,name:'Caderzoo'}]).suggestion,undefined);
 assert.equal(search('missing').suggestion,undefined);
});
test('direct name matches precede descriptions and empty searches retain order',()=>{
 const c={...a,name:'Example',description:'Caderazo'};
 assert.deepEqual(search('caderazo',[c,a]).items,[a,c]);
 assert.deepEqual(search('',[c,a]).items,[c,a]);
});
