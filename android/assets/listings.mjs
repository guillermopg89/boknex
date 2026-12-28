// Public metadata only. Never accept download capabilities or arbitrary URLs here.
const safe=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v);
export function destination(app){
 if(app.source==='play'&&/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(app.id))return 'https://play.google.com/store/apps/details?id='+app.id;
 if(app.source==='github'&&/^[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(app.id))return 'https://github.com/'+app.id;
 throw Error('Unsupported listing');
}
export function normalizeListings(d){
 if(!d||Object.keys(d).sort().join()!=='apps,revision,schema'||d.schema!==1||!Number.isSafeInteger(d.revision)||d.revision<1||!Array.isArray(d.apps)||d.apps.length>100)throw Error('Invalid public catalog');
 const seen=new Set();
 for(const a of d.apps){
  if(!a||Object.keys(a).sort().join()!=='author,category,description,id,name,source'||!safe(a.name,60)||!safe(a.author,60)||!safe(a.description,280)||!safe(a.id,160)||!safe(a.category,40)||seen.has(a.id.toLowerCase()))throw Error('Bad listing');
  destination(a);seen.add(a.id.toLowerCase());
 }
 return d;
}
export async function verifyListings(envelope,publicKey,current){
 const payload=normalizeListings(envelope.data);
 if(payload.revision<current.revision||payload.revision===current.revision&&JSON.stringify(payload)!==JSON.stringify(current))throw Error('Catalog conflict');
 const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const key=await crypto.subtle.importKey('spki',decode(publicKey),'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,decode(envelope.signature),new TextEncoder().encode('boknex-list-v1\n'+JSON.stringify(payload))))throw Error('Invalid catalog signature');
 return payload;
}
