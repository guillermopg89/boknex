import {normalizeManifest,exactKeys} from '../catalogo/manifest.js';
import {destination} from '../catalogo/listings.js';
import {requestDraft} from './request.js';
const encode=s=>new TextEncoder().encode(s);
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b));
export function publicApp(raw){
 exactKeys(raw,['name','author','url','description']);
 const {name,author,url,description}=raw;
 requestDraft(name,author,url,description);
 return {name,author,url,description};
}
export function consentBytes(app,entry){
 return encode('boknex:public-https-review:v1\n'+JSON.stringify({app:publicApp(app),entry}));
}
export async function inspectProof(proof,now=Date.now()){
 exactKeys(proof,['schema','app','entry','consent']);
 const {entry,consent}=proof,app=publicApp(proof.app);
 exactKeys(entry,['id','project','publisher','transport','envelope']);
 const {id,project,publisher,transport,envelope}=entry;
 exactKeys(envelope,['manifest','signature']);
 const m=normalizeManifest(envelope.manifest),a=m.artifact;
 const source=app.url.startsWith('https://github.com/')?'github':'play';
 if(proof.schema!==1||typeof id!=='string'||destination({id,source})!==app.url||m.project!==project||
    transport!=='https'||a.indexer!=='https://sia.storage'||a.objectId!=='local-only'||a.sharingSeed!=='0'.repeat(64)||
    a.bytes>134217728||!Number.isFinite(now)||Date.parse(m.expiresAt)<=now)throw Error('Invalid public release');
 if(/private[ _-]?key|sharingseed|#package=|boknex:|siarelease:|[a-z0-9_+-]{48,}/i.test(m.details?.notes||''))throw Error('Remove private data from release notes');
 if(typeof publisher!=='string'||!/^MCowBQYDK2VwAyEA[A-Za-z0-9+/]{43}=$/.test(publisher))throw Error('Bad publisher');
 const der=Uint8Array.from(atob(publisher),c=>c.charCodeAt(0));
 if(btoa(String.fromCharCode(...der))!==publisher)throw Error('Bad encoding');
 const key=await crypto.subtle.importKey('spki',der,'Ed25519',false,['verify']);
 async function check(signature,bytes){
  if(typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature)||
    !await crypto.subtle.verify('Ed25519',key,Uint8Array.from(signature.match(/../g),s=>parseInt(s,16)),bytes))throw Error('Signature rejected');
 }
 await check(envelope.signature,encode(JSON.stringify(m)));
 const canonical={id,project,publisher,transport,envelope:{manifest:m,signature:envelope.signature}};
 const bytes=consentBytes(app,canonical);
 await check(consent,bytes);
 return {app,entry:canonical,fingerprint:await hash(der),receipt:await hash(bytes)};
}
