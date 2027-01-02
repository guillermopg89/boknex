import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import {writeFileSync,unlinkSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const repo=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);if(args.length!==0&&args.length!==2)throw Error('Usage: node src/check-native-pipeline.mjs [PREVIOUS NEW]');
let basePath=args.length?resolve(args[0]):null,targetPath=args.length?resolve(args[1]):null;
const jdk=process.env.JAVA_HOME;if(!jdk)throw Error('JAVA_HOME required');
const dir=await fs.mkdtemp(join(tmpdir(),'boknex-native-e2e-'));
const use=p=>import(pathToFileURL(join(repo,p)).href);
const hash=b=>createHash('sha256').update(b).digest('hex');
const rows=[];
try{
 const {stageNativeRelease}=await use('docs/portal/native-delta.mjs');
 const {buildBinaryDelta}=await use('docs/portal/binary-delta.mjs');
 const {createBinaryOffer}=await use('docs/portal/binary-offer-verify.mjs');
 const {signManifest}=await use('src/manifest.mjs');
  if(!basePath){
  basePath=join(dir,'synthetic-old.apk');targetPath=join(dir,'synthetic-new.apk');
  const a=new Uint8Array(512*1024);let x=1234567;for(let i=0;i<a.length;i++){x^=x<<13;x^=x>>>17;x^=x<<5;a[i]=x&255}
  const b=a.slice();b.fill(66,400*1024,448*1024);await fs.writeFile(basePath,a);await fs.writeFile(targetPath,b);
 }
 for(const path of [basePath,targetPath]){const st=await fs.stat(path);if(!st.isFile()||st.size<1||st.size>32*1024**2)throw Error('Each fixture must be a non-empty file up to 32 MiB');}
 const [base,target]=await Promise.all([fs.readFile(basePath),fs.readFile(targetPath)]);
 const built=await buildBinaryDelta(new Blob([base]),new Blob([target]),{profile:'dense'});assert.ok(built,'fixture must have a smaller patch');
 const patch=Buffer.from(await built.blob.arrayBuffer());
 const classes=join(dir,'classes');await fs.mkdir(classes);
 const exe=n=>join(jdk,'bin',n+(process.platform==='win32'?'.exe':''));
 execFileSync(exe('javac'),['--release','8','-d',classes,join(repo,'android/NativeDelta.java'),join(repo,'android/VerifiedExport.java'),join(repo,'test/NativeBridgeProbe.java')],{windowsHide:true});
 const java=args=>spawnSync(exe('java'),['-cp',classes,'app.boknex.android.NativeBridgeProbe',...args.map(String)],{windowsHide:true,encoding:'utf8'});
 const key=generateKeyPairSync('ed25519'),publicPem=key.publicKey.export({format:'pem',type:'spki'}).toString(),signer={privateKey:key.privateKey.toCryptoKey('Ed25519',false,['sign']),publicPem};
 const expiresAt=new Date(Date.now()+3600_000).toISOString();
 const ids=Object.fromEntries(['base','target','patch','extra'].map(x=>[x,hash(x)])),seed=hash('test-only');
 const pack=(b,proj,vers,seq,name,id)=>({schema:1,publicPem,envelope:signManifest({schema:1,project:proj,version:vers,sequence:seq,expiresAt,artifact:{name,bytes:b.length,sha256:hash(b),indexer:'https://sia.storage',objectId:ids[id],sharingSeed:seed}},key.privateKey)});
 const previous=pack(base,'native-fixture','1.0.1',1,'base.apk','base'),next=pack(target,'native-fixture','1.0.2',2,'next.apk','target'),delta=pack(patch,'native-fixture-from-1','1.0.2',2,'update.srd','patch');
 const offer=await createBinaryOffer(next.envelope.manifest,previous,delta,signer);
 async function scenario(name,{baseFile=basePath,eligible=true,alterPatch=false,alterOffer=false,interrupt=false}={}){
  const files={incoming:join(dir,name+'.incoming'),reconstructed:join(dir,name+'.rebuilt'),saved:join(dir,name+'.saved')};
  const dataOffer=structuredClone(offer);if(alterOffer)dataOffer.proof='0'.repeat(128);
  const extra=Buffer.from(JSON.stringify({binaryOffer:dataOffer})),meta=Buffer.from(JSON.stringify({extra:ids.extra}));
  const payloads={target,patch:alterPatch?Buffer.from(patch):patch,extra};
  if(alterPatch)payloads.patch[payloads.patch.length-1]^=1;
  const byId=Object.fromEntries(Object.entries(ids).map(([k,v])=>[v,k])),downloads=[],calls=[];let transfer=null,parts=[],canceled=false;
  const load=async()=>({SharedSdk:{connect:async()=>({object:async id=>{const type=byId[id];if(!payloads[type])throw Error('unexpected object');return{id:()=>id,size:()=>payloads[type].length,metadata:()=>type==='target'?meta:undefined,free(){}}},async *download(obj){const type=byId[obj.id()];downloads.push(type);for(let i=0;i<payloads[type].length;i+=131072)yield payloads[type].subarray(i,i+131072)},free(){}})}});
  const bridge={hasDeltaBase:()=>eligible,startSiaDelta(pin,project,seq,name,targetHash,targetSize,deadline,prior,baseHash,baseSize,patchHash,patchSize){
    calls.push('delta');assert.equal(targetHash,hash(target));assert.equal(patchHash,hash(patch));assert.equal(baseHash,hash(base));assert.equal(seq,2);assert.equal(prior,1);
    if(java(['match',baseFile,baseSize,baseHash]).status!==0)return false;
    transfer={mode:'patch',args:['patch',baseFile,baseSize,baseHash,files.incoming,patchSize,patchHash,targetSize,targetHash,files.reconstructed,files.saved]};return true;
  },startSia(name,targetHash,targetSize){calls.push('full');transfer={mode:'full',args:['full',files.incoming,targetSize,targetHash,files.saved]};return true},
  retainSiaBase(){calls.push('retain')},appendSia(s){if(interrupt&&parts.length>=2)return false;parts.push(Buffer.from(s,'base64'));return true},cancelSia(){canceled=true;parts=[];if(existsSync(files.incoming))unlinkSync(files.incoming)}};
  let staged,error;const t=performance.now();
  try{staged=await stageNativeRelease(next,{bridge,load});}catch(e){error=e}
  if(error)return {name,downloads,calls,canceled,failed:true,saved:existsSync(files.saved)};
  const payload=Buffer.concat(parts);assert.equal(payload.length,staged.received);
  writeFileSync(files.incoming,payload);
  const finish=java(transfer.args),ok=finish.status===0;
  if(ok){assert.equal(finish.stdout.trim(),'VERIFIED');assert.ok((await fs.readFile(files.saved)).equals(target))}
  else{assert.equal(existsSync(files.saved),false);assert.equal(existsSync(files.reconstructed),false)}
  return {name,downloads,calls,mode:transfer.mode,received:staged.received,reused:staged.reused,attachmentBytes:downloads.includes('extra')?extra.length:0,verified:ok,saved:existsSync(files.saved),elapsedMs:Math.round(performance.now()-t)};
 }
 let r=await scenario('exact-base');assert.deepEqual(r.downloads,['extra','patch']);assert.equal(r.received,patch.length);assert.equal(r.verified,true);rows.push(r);
 r=await scenario('wrong-base',{baseFile:targetPath});assert.deepEqual(r.downloads,['extra','target']);assert.equal(r.verified,true);assert.equal(r.reused,0);rows.push(r);
 r=await scenario('no-base',{eligible:false});assert.deepEqual(r.downloads,['target']);assert.equal(r.verified,true);rows.push(r);
 r=await scenario('corruption',{alterPatch:true});assert.deepEqual(r.downloads,['extra','patch']);assert.equal(r.verified,false);assert.equal(r.saved,false);rows.push(r);
 r=await scenario('bad-offer',{alterOffer:true});assert.deepEqual(r.downloads,['extra']);assert.deepEqual(r.calls,[]);assert.equal(r.failed,true);assert.equal(r.saved,false);rows.push(r);
 r=await scenario('interruption',{interrupt:true});assert.deepEqual(r.downloads,['extra','patch']);assert.equal(r.canceled,true);assert.equal(r.saved,false);rows.push(r);
 console.log(JSON.stringify({scope:'local transport adapter + real production Java reconstruction and verified export; no Android runtime or Sia network',fixture:args.length?'user-files':'synthetic',baseBytes:base.length,fullBytes:target.length,patchBytes:patch.length,savedPercent:100*(target.length-patch.length)/target.length,targetSha256:hash(target),checks:rows},null,2));
}finally{await fs.rm(dir,{recursive:true,force:true})}
