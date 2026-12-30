import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
test('the standalone installer builds byte for byte with no external assets',()=>{
 const temp=fs.mkdtempSync(join(tmpdir(),'boknex-start-'));
 try{
  const path=join(temp,'app.html');
  execFileSync(process.execPath,['src/build-start.mjs',path]);
  const html=fs.readFileSync(path,'utf8');
  assert.ok(html===fs.readFileSync('docs/Boknex-Start.html','utf8'));
  assert.ok(!/github\.io|<script[^>]+src=|<link[^>]+href=/i.test(html));
  assert.ok(html.includes('https://sia.storage')&&html.includes('Ed25519'));
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
