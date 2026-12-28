import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {initialize,stage,writeStage} from '../src/catalog-approval.mjs';
import {prepareProof} from '../src/public-review.mjs';
import {inspectProof} from '../docs/portal/proof.js';
const key=()=>generateKeyPairSync('ed25519').privateKey;
async function setup(t,name="demo.zip"){
 const dir=await mkdtemp(join(tmpdir(),'review-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,name);await writeFile(file,'example');
 const op=key(),author=key(),expiresAt=new Date(Date.now()+3600000).toISOString();
 const signData=(domain,data)=>({data,signature:sign(null,Buffer.from(domain+'\n'+JSON.stringify(data)),op).toString('base64')});
 const initial=await initialize({listings:signData('boknex-list-v1',{schema:1,revision:1,apps:[]}),downloads:signData('boknex-delivery-v1',{revision:1,entries:[],expiresAt})},op);
 async function request(sequence,privateKey=author){
  const app={name:'Demo',author:'Example',url:'https://github.com/example/demo',description:'An example'};
  const draft={metadata:{schema:2,project:'demo',version:'1.0.'+sequence,sequence,expiresAt,details:{platform:'any',architecture:'any',notes:'Test'}},expectedArtifact:{name,bytes:7,sha256:createHash('sha256').update('example').digest('hex')}};
  const proof=await prepareProof(app,draft,privateKey,file);
  const {fingerprint,receipt}=await inspectProof(proof);
  return {action:'approve',id:'example/demo',file,pin:fingerprint,receipt,proof};
 }
 const first=await request(1);
 const approve=(state,decision)=>stage(state,state.head,op,decision);
 return {initial,first,approve,request,dir,op};
}
test('approval, update and withdrawal retain a signed high-water mark',async t=>{
 const {initial,first,approve,request,dir}=await setup(t);
 const one=await approve(initial,first);
 assert.equal(one.listings.data.apps[0].name,'Demo');
 await writeStage(join(dir,'out'),one);
 const output=join(dir,'out','public');
 assert.equal(await readFile(join(output,'files',one.artifact.sha256,'demo.zip'),'utf8'),'example');
 await assert.rejects(readFile(join(output,'ledger.json')));
 await assert.rejects(approve(one,first));
 await assert.rejects(approve(one,await request(2,key())));
 const two=await approve(one,await request(2));
 const remove={action:'withdraw',id:first.id,sequence:2};
 await assert.rejects(approve(two,{...remove,sequence:1}));
 const withdrawn=await approve(two,remove);
 assert.equal(withdrawn.listings.data.apps.length,0);
 assert.equal(withdrawn.downloads.data.entries.length,0);
 assert.equal(withdrawn.ledger.data.records[0].sequence,2);
 await assert.rejects(approve(withdrawn,await request(3)));
});
test('refuses forged history, stale heads, unapproved actions and changed artifacts',async t=>{
 const {initial,first,approve,op,dir}=await setup(t);
 const one=await approve(initial,first);
 await assert.rejects(stage(initial,one.head,op,first));
 await assert.rejects(approve(initial,{...first,action:'pending'}));
 await assert.rejects(approve(initial,{...first,id:'other/demo'}));
 await assert.rejects(approve(initial,{...first,action:'adopt'}));
 await assert.rejects(approve(initial,{...first,pin:'0'.repeat(64)}));
 const forged=structuredClone(initial);forged.listings.data.revision=90;
 await assert.rejects(approve(forged,first));
 await writeFile(first.file,'changed');
 await assert.rejects(writeStage(join(dir,'bad'),one));
 await assert.rejects(readFile(join(dir,'bad','head.txt')));
});
test('validly signed third-party HTML cannot use the reviewed Reader exception',async t=>{
 const {initial,first,approve}=await setup(t,'Boknex-Reader-1.0.2.html');
 await assert.rejects(approve(initial,first),/Only non-active/);
});

test('metadata approval leaves delivery signatures unchanged and permits reviewed removal',async t=>{
 const {initial,first,approve}=await setup(t);
 const decision={action:'list',id:first.id,app:first.proof.app,reviewed:true,android:true};
 const state=await approve(initial,decision);
 assert.deepEqual(state.downloads,initial.downloads);
 assert.equal(state.listings.data.apps[0].category,'Android');
 await assert.rejects(approve(initial,{...decision,id:'wrong/project'}));
 await assert.rejects(approve(initial,{...decision,reviewed:false}));
 await assert.rejects(approve(state,decision));
 await assert.rejects(approve(await approve(initial,first),decision));
 const drop={action:'unlist',id:first.id,reviewed:true};
 await assert.rejects(approve(state,drop));
 const expectedDigest=createHash('sha256').update(JSON.stringify(state.listings.data.apps[0])).digest('hex');
 const removed=await approve(state,{...drop,expectedDigest});
 assert.equal(removed.listings.data.apps.length,0);
 assert.deepEqual(removed.downloads,initial.downloads);
});
import {watchCatalog} from '../docs/catalogo/pending.js';
test('catalog checks on resume and reconnect, waits for visibility and idle transfers',async()=>{
 const page=new EventTarget(),events=new EventTarget();let now=0,tick,checks=0,busy=false;
 const stop=watchCatalog({page,events,clock:()=>now,busy:()=>busy,refresh:async()=>{checks++},repeat:fn=>{tick=fn},clear:()=>{}});
 const emit=async(target,name)=>{target.dispatchEvent(new Event(name));await new Promise(r=>setImmediate(r))};
 await emit(events,'pageshow');assert.equal(checks,0);
 page.hidden=true;now=1000000;await tick();assert.equal(checks,0);
 page.hidden=false;busy=true;await emit(page,'visibilitychange');assert.equal(checks,0);
 busy=false;await tick();assert.equal(checks,1);
 now+=61000;await emit(page,'visibilitychange');assert.equal(checks,2);
 await emit(events,'offline');now+=990000;await tick();assert.equal(checks,2);
 await emit(events,'online');assert.equal(checks,3);
 await emit(events,'online');assert.equal(checks,3);
 now+=905000;await tick();assert.equal(checks,4);
 stop();now+=70000;await emit(events,'pageshow');assert.equal(checks,4);
});

import {catalogDraft,eligible} from '../docs/portal/catalog-draft.mjs';
import {publicReleases} from '../docs/catalogo/download.js';
import {createPublicKey} from 'node:crypto';
import {normalizeManifest} from '../docs/portal/manifest-schema.mjs';
test('private upload to public request, approval and anonymous catalog',async t=>{
 const {initial,first,approve,op}=await setup(t);
 const author=key();
 const signer={publicPem:createPublicKey(author).export({format:'pem',type:'spki'}),privateKey:author.toCryptoKey('Ed25519',false,['sign'])};
 const original=first.proof.entry.envelope.manifest;
 const manifest=normalizeManifest({...original,artifact:{...original.artifact,objectId:'private-origin-id',sharingSeed:'e'.repeat(64)}});
 const release={manifest,signature:sign(null,Buffer.from(JSON.stringify(manifest)),author).toString('hex')};
 const app=first.proof.app;
 const request=await catalogDraft(app,{release,signer});
 assert.equal(request.proof,undefined);
 assert.ok(!new URL(request.href).searchParams.has('receipt'));
 const opts={release,signer,authorizeCopy:true};
 const draft=await catalogDraft(app,opts);
 const {intake}=await import('../docs/portal/intake.mjs');
 assert.equal(await intake(draft.proof,url=>readFile(url)),'new');
 await assert.rejects(intake(draft.proof,async url=>{
  const raw=JSON.parse(await readFile(url,'utf8'));raw.signature='bad';
  return new TextEncoder().encode(JSON.stringify(raw));
 }));
 const query=new URL(draft.href).searchParams;
 const proof=JSON.parse(query.get('description').split('\n\n')[1]);
 assert.ok(!decodeURIComponent(draft.href).includes(manifest.artifact.sharingSeed));
 assert.ok(!decodeURIComponent(draft.href).includes(manifest.artifact.objectId));
 const {fingerprint,receipt}=await inspectProof(proof);
 assert.equal(receipt,query.get('receipt'));
 const decision={...first,proof,pin:fingerprint,receipt};
 await assert.rejects(approve(initial,{...decision,pin:'0'.repeat(64)}));
 const output=await approve(initial,decision);
 const operator=createPublicKey(op).export({format:'der',type:'spki'}).toString('base64');
 const listed=await publicReleases(output.downloads,operator,{getItem:()=>null,setItem(){}},output.listings.data.apps);
 assert.equal(listed.get(first.id).manifest.artifact.sha256,original.artifact.sha256);
 assert.equal(listed.get(first.id).transport,'https');
 await assert.rejects(catalogDraft(app,{...opts,release:{...release,signature:'0'.repeat(128)}}));
 assert.equal(eligible({name:'x.apk',bytes:12}),false);
 assert.equal(eligible({name:'x.zip',bytes:95*1024**2+1}),false);
});

import {approveRelease} from '../src/approve-release.mjs';
test('operator approval is bound to the exact release, author and catalog',async t=>{
 const {initial,first,op,dir,request}=await setup(t);
 const policy={action:'approve',id:first.id,project:'demo',sequence:1,pin:first.pin,receipt:first.receipt,head:initial.head,until:new Date(Date.now()+60000).toISOString()};
 const run=(p,d=first)=>approveRelease(initial,p,op,d.proof,d.file,join(dir,'ready'));
 for(const field of Object.keys(policy))await assert.rejects(run({...policy,[field]:null}));
 await assert.rejects(run(policy,await request(2)));
 const result=await run(policy);assert.equal(result.sequence,1);
 await assert.rejects(run(policy),/EEXIST/);
});

test('stage only the preauthorized next archive of an established publisher',async t=>{
 const {initial,first,approve,request,dir,op}=await setup(t);
 const one=await approve(initial,first);
 const next=await request(2);
 const policy={action:'stage-next-archive',head:one.head,id:first.id,project:'demo',pin:first.pin,
  sequence:2,version:'1.0.2',name:'demo.zip',sha256:createHash('sha256').update('example').digest('hex'),
  until:new Date(Date.now()+60000).toISOString()};
 const out=join(dir,'next');
 const run=(changes={},r=next,state=one)=>approveRelease(state,{...policy,...changes},op,r.proof,r.file,out);
 for(const change of [{sha256:'0'.repeat(64)},{version:'1.0.3'},{name:'other.zip'},{pin:'bad'},
  {until:'2001-01-01'},{head:'bad'},{sequence:3},{receipt:next.receipt},{project:'other'},{id:'other'}])
  await assert.rejects(run(change));
 await assert.rejects(run({head:initial.head,sequence:1,version:'1.0.1'},first,initial));
 await assert.rejects(run({sequence:3,version:'1.0.3'},await request(3)));
 const other=await request(2,key());
 await assert.rejects(run({pin:other.pin},other));
 await assert.rejects(readFile(join(out,'ledger.json')));
 const result=await run();
 const ledger=JSON.parse(await readFile(join(out,'ledger.json'),'utf8'));
 assert.equal(result.sequence,2);
 assert.equal(ledger.data.event.receipt,next.receipt);
 assert.equal(ledger.data.parent,one.head);
 await assert.rejects(run());
});
