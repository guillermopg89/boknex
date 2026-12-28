import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRelease} from '../docs/portal/preflight.mjs';
import {createHash} from 'node:crypto';
const file=new File(['abc'],'app.zip');
const artifact={name:file.name,bytes:3,sha256:createHash('sha256').update('abc').digest('hex')};
const expiresAt=new Date(Date.now()+60000).toISOString();
const web={entry:{envelope:{manifest:{artifact,expiresAt}}}};
const sia={publicJSON:{data:{bytes:3,sha256:artifact.sha256,expiresAt}}};
test('compare HTTPS and Sia files locally without exposing names in Sia receipts',async()=>{
 for(const r of [web,sia]){
  assert.equal(await compareRelease(r,file),'match');
  assert.equal(await compareRelease(r,new File(['xyz'],file.name)),'content');
  assert.equal(await compareRelease(r,new File(['abcd'],file.name)),'size');
 }
 assert.equal(await compareRelease(web,new File(['abc'],'other.zip')),'name');
 assert.equal(await compareRelease(sia,new File(['abc'],'other.zip')),'match');
});
test('discard expired or replaced requests while comparing',async()=>{
 let active=true;
 await assert.rejects(compareRelease(web,file,()=>active=false,()=>active),/cancelled/);
 await assert.rejects(compareRelease({publicJSON:{data:{...artifact,expiresAt:'2000-01-01'}}},file),/expired/);
});
