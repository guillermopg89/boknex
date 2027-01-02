import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const moduleUrl=new URL('../docs/portal/pilot-demo.mjs',import.meta.url);
test('pilot page offers a local two-release demo without the network', async()=>{
 const html=await readFile(new URL('../docs/portal/pilot.html',import.meta.url),'utf8');
 assert.match(html,/id="runLocalDemo"/);assert.match(html,/id="localDemoResult"[^>]*role="status"/);
 assert.match(html,/connect-src 'none'/);assert.match(html,/No Sia transfer/);
});
test('local sample verifies both signed payloads, reconstructs the second and rejects corruption',async()=>{
 assert.ok(existsSync(moduleUrl),'local two-release verifier is missing');
 const {runPilotDemo}=await import(moduleUrl);const result=await runPilotDemo();
 assert.deepEqual(Object.keys(result).sort(),['baseBytes','fullBytes','mode','patchBytes','savedBytes','signedVersions','tamperRejected','targetSha256','transfer','verified'].sort());
 assert.equal(result.mode,'offline-synthetic');assert.equal(result.transfer,'none');assert.equal(result.signedVersions,2);assert.equal(result.verified,true);assert.equal(result.tamperRejected,true);assert.equal(result.baseBytes,524288);assert.equal(result.fullBytes,524288);assert.ok(result.patchBytes>0&&result.patchBytes<result.fullBytes);assert.equal(result.savedBytes,result.fullBytes-result.patchBytes);assert.match(result.targetSha256,/^[a-f0-9]{64}$/);
 const second=await runPilotDemo();assert.deepEqual(second,result,'fixture output is reproducible despite fresh temporary signing keys');
});
test('demo dependency is loaded with the guide, before the user goes offline',async()=>{
 const js=await readFile(new URL('../docs/portal/pilot-guide.mjs',import.meta.url),'utf8');
 assert.ok(js.includes("import {runPilotDemo} from './pilot-demo.mjs';"),'demo must be loaded before network loss');
});