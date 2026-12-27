import test from 'node:test';
import assert from 'node:assert/strict';
import {requestDraft} from '../docs/portal/request.js';
const repo='https://github.com/example/demo';
const play='https://play.google.com/store/apps/details?id=com.example.demo';
test('only prepares a public issue draft for supported destinations',()=>{
 for(const url of [repo,play]){
  const draft=requestDraft('Demo','Example',url,'Compare A & B');
  const target=new URL(draft.href);
  assert.equal(target.origin+target.pathname,'https://github.com/guillermopg89/boknex/issues/new');
  assert.equal(target.searchParams.get('description'),'Compare A & B');
  assert.equal(target.searchParams.get('url'),url);
  assert.equal(target.searchParams.get('template'),'listing.yml');
 }
});
test('rejects private links, controls, credentials and arbitrary destinations',()=>{
 for(const url of [repo+'?access=123',repo+'#link',play+'&ref=abc','https://github.com.evil.example/a/b','file:///tmp/file'])assert.throws(()=>requestDraft('Demo','Example',url,'App'));
 for(const text of ['https://example.com','sharingSeed','a'.repeat(64),'test\nbody','a@example.org','<script>'])assert.throws(()=>requestDraft('App','Test',repo,text));
});
