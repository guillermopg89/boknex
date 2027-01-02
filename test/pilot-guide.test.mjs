import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {localStudio} from '../src/local-studio.mjs';

test('Studio exposes a browser-first two-release pilot and docs point to it', async ()=>{
 const html=await readFile(new URL('../docs/portal/index.html',import.meta.url),'utf8');
 const pilot=html.match(/<details id="pilot"[\s\S]*?<\/details>/)?.[0];
 assert.ok(pilot);
 assert.match(pilot,/href="pilot.html"/);
 assert.match(pilot,/Browser guide|Guía en el navegador/);
 const docs=await readFile(new URL('../PILOT.md',import.meta.url),'utf8');
 assert.match(docs,/\/portal\/pilot\.html/);
 assert.match(docs,/By link/);
 assert.match(docs,/Copy download link/);
});

test('Portable Studio serves a bilingual offline guide with no forms or background connection', async ()=>{
 const server=localStudio().listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const base='http://127.0.0.1:'+server.address().port+'/boknex/portal/';
  const page=await fetch(base+'pilot.html');assert.equal(page.status,200);
  const html=await page.text();
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<form\b|<input[^>]+(?:type="(?:password|file|text)"|name=)/i);
  assert.match(html,/href="publish.html"/);
  assert.match(html,/href="publish.html\?try"/);
  assert.match(html,/80 MiB/);
  assert.match(html,/24 hours/);
  assert.match(html,/id="v1"/);assert.match(html,/id="v2"/);
  assert.match(html,/id="progress"[^>]*role="status"/);
  const module=await fetch(base+'pilot-guide.mjs');assert.equal(module.status,200);
  const js=await module.text();
  assert.doesNotMatch(js,/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|window\.open/);
  assert.match(js,/boknex-language/);
  assert.match(js,/function render/);
 }finally{await new Promise(r=>server.close(r))}
});