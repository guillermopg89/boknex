import {normalizeManifest,exactKeys} from './manifest.mjs';
const utf=s=>new TextEncoder().encode(s);
const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
async function verify(key,signature,bytes){
 const k=await crypto.subtle.importKey('spki',key,'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',k,signature,bytes))throw Error('Signature rejected');
}
export async function releases(raw,operator,store,now=Date.now()){
 exactKeys(raw,['data','signature']);
 const d=raw.data;
 exactKeys(d,['revision','entries','expiresAt']);
 if(!Number.isSafeInteger(d.revision)||d.revision<1||!Array.isArray(d.entries)||d.entries.length>50||!(Date.parse(d.expiresAt)>now))throw Error('Invalid release index');
 const bytes=utf('boknex-delivery-v1\n'+JSON.stringify(d));
 await verify(unpack(operator),unpack(raw.signature),bytes);
 const digest=await sha(bytes),prev=JSON.parse(store.getItem('delivery:revision')||'null');
 if(prev&&(prev.n>d.revision||prev.n===d.revision&&prev.hash!==digest))throw Error('Old or conflicting index');
 const out=new Map(),writes=[],ids=new Set(),projects=new Set();
 for(const entry of d.entries){
  exactKeys(entry,['id','project','publisher','transport','envelope']);
  const {id,project,publisher,transport,envelope}=entry;
  exactKeys(envelope,['manifest','signature']);
  const m=normalizeManifest(envelope.manifest),a=m.artifact;
  if(typeof id!=='string'||!id||id.length>160||ids.has(id.toLowerCase())||projects.has(project)||m.project!==project||!['https','sia'].includes(transport)||a.indexer!=='https://sia.storage'||!(/^[a-f0-9]{128}$/).test(envelope.signature))throw Error('Invalid binding');
  ids.add(id.toLowerCase());projects.add(project);
  if(transport==='https'?(a.objectId!=='local-only'||!/^0{64}$/.test(a.sharingSeed)||a.bytes>134217728):(/^0{64}$/.test(a.sharingSeed)||a.objectId==='local-only'||a.bytes>2147483648))throw Error('Invalid transport');
  const publicBytes=unpack(publisher),fingerprint=await sha(publicBytes),canonical=utf(JSON.stringify(m));
  await verify(publicBytes,Uint8Array.from(envelope.signature.match(/../g),s=>parseInt(s,16)),canonical);
  const pin=store.getItem('publisher-pin:'+project);
  if(pin&&pin!==fingerprint)continue;
  const stateKey='delivery:app:'+id,old=JSON.parse(store.getItem(stateKey)||'null'),hash=await sha(canonical);
  if(old&&(old.project!==project||old.fingerprint!==fingerprint||old.n>m.sequence||old.n===m.sequence&&old.hash!==hash))throw Error('Release conflict');
  writes.push([stateKey,JSON.stringify({n:m.sequence,hash,project,fingerprint})]);
  const deadline=Math.min(Date.parse(m.expiresAt),Date.parse(d.expiresAt));
  if(deadline>now)out.set(id,{manifest:m,identity:{fingerprint,project,sequence:m.sequence,digest:hash},transport,deadline});
 }
 for(const [k,v] of writes)store.setItem(k,v);
 store.setItem('delivery:revision',JSON.stringify({n:d.revision,hash:digest}));
 return out;
}
// Public delivery is HTTPS-only. Private Sia capabilities stay outside this path.
export async function publicReleases(raw,operator,store,apps,now=Date.now()){
 const allowed=new Set(apps.map(app=>app.id));
 if(!Array.isArray(raw?.data?.entries)||raw.data.entries.some(e=>e.transport!=='https'||!allowed.has(e.id)))throw Error('Unapproved public delivery');
 return releases(raw,operator,store,now);
}
export async function bounded(url,limit){
 const r=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
 if(!r.ok||!r.body||Number(r.headers.get('Content-Length'))>limit)throw Error('Unavailable');
 const reader=r.body.getReader(),blocks=[];let total=0;
 while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>limit){await reader.cancel();throw Error('Oversize')}blocks.push(value)}
 return new Blob(blocks).arrayBuffer();
}
export async function verifiedBytes(base,item){
 const a=item.manifest.artifact;
 if(item.transport!=='https'||item.deadline<=Date.now())throw Error('Expired or wrong transport');
 const bytes=await bounded(base+'files/'+a.sha256+'/'+a.name,a.bytes);
 if(bytes.byteLength!==a.bytes||await sha(bytes)!==a.sha256||item.deadline<=Date.now())throw Error('Integrity');
 return new Uint8Array(bytes);
}
