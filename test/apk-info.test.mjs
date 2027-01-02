import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load=()=>import('../docs/portal/apk-info.mjs');
const source=new URL('../docs/android/Boknex-1.0.24.apk',import.meta.url);
test('renamed APK exposes its actual package and version, but verification is not claimed',async()=>{
 const {inspectApk}=await load();
 const result=await inspectApk(new File([await readFile(source)],'random.apk'));
 assert.equal(result.packageName,'app.boknex.android');
 assert.equal(result.versionName,'1.0.24');
 assert.equal(result.versionCode,25);
 assert.equal(result.signature,'present-unverified');
 assert.equal(result.icon,null); // APK uses drawable XML, not a directly resolvable raster
});
test('unreadable APK and non-APK never invent metadata',async()=>{
 const {inspectApk}=await load();
 for(const name of ['bad.apk','release.zip'])assert.equal(await inspectApk(new File(['broken'],name)),null);
});
test('APK version can suggest a release without silently switching an existing project',async()=>{
 const {apkReleaseHint}=await load();
 const parsed={packageName:'app.boknex.android',versionName:'1.0.24'};
 const history=[{project:'boknex',version:'1.0.23',sequence:10}];
 assert.deepEqual(apkReleaseHint('Boknex-1.0.23.apk',history,'',parsed),{project:'boknex',version:'1.0.24',seq:11});
 assert.deepEqual(apkReleaseHint('download.apk',[],'',parsed),{project:'app-boknex-android',version:'1.0.24',seq:1});
 assert.deepEqual(apkReleaseHint('anything.apk',history,'boknex',parsed),{project:'boknex',version:'1.0.24',seq:11});
 assert.equal(apkReleaseHint('bad.apk',[],'',{...parsed,versionName:'2026'}).version,'1.0.0');
});

// Own 48x48 green PNG fixture, compiled by Android aapt from a minimal local manifest (no code or signature).
test('resolves the exact raster icon resource without claiming APK signature verification',async()=>{
 const {inspectApk}=await load();
 const bytes=Buffer.from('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','base64');
 const result=await inspectApk(new File([bytes],'raster.apk'));
 assert.equal(result.packageName,'test.boknex.raster');
 assert.equal(result.label,'Raster Test');
 assert.equal(result.versionName,'2.3.4');
 assert.match(result.icon,/^data:image\/png;base64,iVBOR/);
 assert.equal(result.signature,'not-checked');
 const truncated=bytes.subarray(0,bytes.length-20);
 assert.equal(await inspectApk(new File([truncated],'bad.apk')),null);
});
