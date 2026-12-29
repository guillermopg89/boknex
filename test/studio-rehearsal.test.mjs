import test from 'node:test';
import assert from 'node:assert/strict';
import {rehearse} from '../docs/portal/rehearse.mjs';
test('Local trial signs and verifies, returning no key, link or usable package',async()=>{
 const ticks=[];
 const demo=await rehearse(new File(['abc'],'Mi Aplicación 1.2.3.apk'),n=>ticks.push(n));
 assert.deepEqual(demo,{project:'mi-aplicacion',version:'1.2.3',name:'Mi-Aplicacion-1.2.3.apk',bytes:3,sha256:'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'});
 assert.equal(ticks.at(-1),100);
});
test('Local trial rejects access files and empty files and respects cancellation',async()=>{
 await assert.rejects(rehearse(new File(['a'],'access.boknex')));
 await assert.rejects(rehearse(new File([],'empty.zip')));
 await assert.rejects(rehearse(new File(['a'],'test.apk'),()=>{},()=>{throw Error('cancelled')}),/cancelled/);
});
