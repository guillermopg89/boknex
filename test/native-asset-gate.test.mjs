import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('native WebView serves the exact catalog and differential assets without widening its network scope',async()=>{
 const java=await readFile(new URL('../android/Main.java',import.meta.url),'utf8');
 const build=await readFile(new URL('../android/build.mjs',import.meta.url),'utf8');
 const gate=java.split('\n').find(line=>line.includes('if(r.isForMainFrame()?!f.equals("index.html")'));
 assert.ok(gate);
 for(const name of ['release-info','native-delta','binary-offer-verify','extra']){
  assert.ok(gate.includes(name),name+' missing from WebView allowlist');
  assert.ok(build.includes(name),name+' missing from APK packaging');
 }
 assert.ok(gate.includes('f.equals("trinab.png")'),'TriNab artwork missing from WebView allowlist');
 assert.ok(build.includes('trinab.png'));
 assert.ok(java.includes("connect-src 'self' https://sia.storage https://*.sia.host:* wss://*.sia.host:* wss://sia.storage"));
 assert.ok(java.includes('setAllowFileAccess(false)'));
});
