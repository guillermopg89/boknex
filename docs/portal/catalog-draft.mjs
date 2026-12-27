import {normalizeManifest} from './manifest-schema.mjs';
import {publicApp,consentBytes,inspectProof} from './proof.js';
import {requestDraft} from './request.js';

const encode=s=>new TextEncoder().encode(s);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
export const eligible=a=>/\.(zip|tar\.gz)$/i.test(a.name)&&a.bytes<=95*1024**2;
export async function catalogDraft(raw,{release,signer,authorizeCopy=false}={}){
 const app=publicApp(raw);
 const draft=requestDraft(app.name,app.author,app.url,app.description);
 if(authorizeCopy!==true)return draft;
 const source=normalizeManifest(release.manifest),a=source.artifact;
 if(!eligible(a)||a.objectId==='local-only'||/^0+$/.test(a.sharingSeed)||Date.parse(source.expiresAt)<=Date.now())throw Error('Ineligible release');
 const publisher=signer.publicPem.split('\n').filter(line=>line&&!line.startsWith('-----')).join('');
 const key=await crypto.subtle.importKey('spki',Uint8Array.from(atob(publisher),c=>c.charCodeAt(0)),'Ed25519',false,['verify']);
 if(!/^[a-f0-9]{128}$/.test(release.signature)||!await crypto.subtle.verify('Ed25519',key,Uint8Array.from(release.signature.match(/../g),s=>parseInt(s,16)),encode(JSON.stringify(source))))throw Error('Invalid origin');
 // The public copy has its own signature, lifetime and access policy.
 const manifest=normalizeManifest({schema:1,project:source.project,version:source.version,sequence:source.sequence,
  expiresAt:new Date(Date.now()+90*86400000).toISOString(),
  artifact:{name:a.name,bytes:a.bytes,sha256:a.sha256,indexer:'https://sia.storage',objectId:'local-only',sharingSeed:'0'.repeat(64)}});
 const sign=async bytes=>hex(await crypto.subtle.sign('Ed25519',signer.privateKey,bytes));
 const id=app.url.startsWith('https://github.com/')?app.url.slice('https://github.com/'.length):new URL(app.url).searchParams.get('id');
 const entry={id,project:manifest.project,publisher,transport:'https',envelope:{manifest,signature:await sign(encode(JSON.stringify(manifest)))}};
 const proof={schema:1,app,entry,consent:await sign(consentBytes(app,entry))};
 const {receipt}=await inspectProof(proof);
 const target=new URL(draft.href);
 target.searchParams.set('receipt',receipt);
 target.searchParams.set('description',app.description+'\n\n'+JSON.stringify(proof));
 return {...draft,href:target.href,proof,receipt};
}
