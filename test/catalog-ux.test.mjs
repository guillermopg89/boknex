import test from 'node:test';
import assert from 'node:assert/strict';
import {discover} from '../docs/catalogo/discover.mjs';
import {beta,betaPackage} from '../docs/catalogo/beta.mjs';
import {inspectPackage} from '../docs/portal/package-check.mjs';
import {offlineButton} from '../docs/catalogo/offline.mjs';
const checked=await inspectPackage(betaPackage,Date.parse(betaPackage.envelope.manifest.expiresAt)-1);
const {manifest:m}=checked;
const store=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map}};
test('search current signed app by package ID, release version, publisher or combined terms; never infer entries',()=>{
 const find=(q,apps=[beta])=>discover(apps,q,x=>x,()=>true,'demo',a=>a===beta?m:null).items;
 for(const q of ['com.guillermo.trinab','0.1.94','v0.1.94','geografía 0.1.94','TriNab GPG'])assert.deepEqual(find(q),[beta],q);
 for(const q of ['Caderazo','Bobak','0.1.93','com.guillermo.trinab'])assert.deepEqual(find(q,[]),[],q);
 assert.deepEqual(find('0.1.93'),[]);
});
test('offline sample label reports actual KiB and never implies public app caching',()=>{
 const btn={hidden:true,disabled:false}; const out={textContent:''};
 const priorDocument=globalThis.document,priorWindow=globalThis.window;
 try{
  globalThis.document={getElementById:id=>id==='offline'?btn:out};globalThis.window={caches:{}};
  const bundle={sources:{entries:[{route:{data:{id:'guillermopg89/boknex',bytes:7962}}}]}};
  offlineButton(bundle,false,true);
  assert.equal(btn.textContent,'Save sample offline · 8 KiB');
  offlineButton(bundle,true,true);
  assert.equal(btn.textContent,'Guardar ejemplo sin conexión · 8 KiB');
  offlineButton({sources:{entries:[]}},false,true);assert.equal(btn.hidden,true);
 }finally{globalThis.document=priorDocument;globalThis.window=priorWindow}
});
test('history records only bounded local receipts, separates publisher identities and never exposes old download capabilities',async()=>{
 const {recordReleaseReceipt,releaseHistory,formatReleaseSize,betaReleasePin}=await import('../docs/catalogo/release-info.mjs');
 assert.equal(betaReleasePin,checked.fingerprint);
 const s=store(),pin='a'.repeat(64),other='b'.repeat(64);
 const earlier={...m,sequence:m.sequence-1,version:'0.1.93',artifact:{...m.artifact,sha256:'c'.repeat(64)}};
 recordReleaseReceipt(s,earlier,pin);
 recordReleaseReceipt(s,earlier,pin);
 recordReleaseReceipt(s,{...earlier,version:'0.0.1',sequence:1},other);
 let rows=releaseHistory(s,m,pin);
 assert.deepEqual(rows,[{version:m.version,sequence:m.sequence,current:true,saved:false},{version:earlier.version,sequence:earlier.sequence,current:false,saved:true}]);
 recordReleaseReceipt(s,m,pin);
 rows=releaseHistory(s,m,pin);assert.equal(rows[0].saved,true);
 for(let i=1;i<30;i++)recordReleaseReceipt(s,{...earlier,sequence:i,version:'0.0.'+i},pin);
 assert.equal(releaseHistory(s,m,pin).length,8);
 assert.ok([...s.map.values()].every(v=>!v.includes('sharingSeed')&&!v.includes(m.artifact.sharingSeed)&&!v.includes('objectId')));
 assert.equal(formatReleaseSize(7962),'8 KiB');assert.equal(formatReleaseSize(5631501),'5.4 MiB');assert.equal(formatReleaseSize(10),'10 B');
});

test('corrupted receipts, conflicting digests and newer local entries never masquerade as current release',async()=>{
 const {recordReleaseReceipt,releaseHistory}=await import('../docs/catalogo/release-info.mjs');
 const s=store(),pin='a'.repeat(64),k='boknex-receipts:'+m.project+':'+pin;
 s.setItem(k,'not json');assert.deepEqual(releaseHistory(s,m,pin),[{version:m.version,sequence:m.sequence,current:true,saved:false}]);
 recordReleaseReceipt(s,{...m,sequence:m.sequence+1,version:'0.2.0'},pin);
 assert.equal(releaseHistory(s,m,pin).length,1);
 recordReleaseReceipt(s,{...m,artifact:{...m.artifact,sha256:'f'.repeat(64)}},pin);
 assert.equal(releaseHistory(s,m,pin)[0].saved,false);
 recordReleaseReceipt(s,m,pin);
 assert.equal(releaseHistory(s,m,pin)[0].saved,false);
});
