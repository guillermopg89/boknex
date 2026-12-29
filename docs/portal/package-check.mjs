import {normalizeManifest,exactKeys} from './manifest-schema.mjs';
const MAX_STREAM_BYTES=20*1024**3;
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
export async function inspectPackage(p,now=Date.now()){
 exactKeys(p,['schema','envelope','publicPem']);
 exactKeys(p.envelope,['manifest','signature']);
 if(p.schema!==1||typeof p.publicPem!=='string'||p.publicPem.length>1024||!/^-----BEGIN PUBLIC KEY-----\s+[A-Za-z0-9+/=\s]+-----END PUBLIC KEY-----\s*$/.test(p.publicPem))throw Error('Invalid key');
 const manifest=normalizeManifest(p.envelope.manifest),sig=p.envelope.signature,a=manifest.artifact;
 if(typeof sig!=='string'||!/^[a-f0-9]{128}$/.test(sig)||a.indexer!=='https://sia.storage'||a.objectId==='local-only'||!(/^[a-zA-Z0-9:_-]{1,256}$/).test(a.objectId)||/^0+$/.test(a.sharingSeed)||a.bytes>MAX_STREAM_BYTES||!(Date.parse(manifest.expiresAt)>now))throw Error('Invalid release');
 const spki=Uint8Array.from(atob(p.publicPem.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('spki',spki,'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,Uint8Array.from(sig.match(/../g),s=>parseInt(s,16)),new TextEncoder().encode(JSON.stringify(manifest))))throw Error('Invalid signature');
 return {manifest,fingerprint:hex(await crypto.subtle.digest('SHA-256',spki))};
}
