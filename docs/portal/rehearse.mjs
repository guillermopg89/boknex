import {inspect} from './inspect.mjs';
import {normalizeManifest} from './manifest-schema.mjs';
import {publicationFile,suggestRelease} from './projects.mjs';

export async function rehearse(input,progress=()=>{},check=()=>{}){
 const file=publicationFile(input);
 const {project,version,seq}=suggestRelease(file.name,[]);
 const sha256=await inspect(file,n=>progress(Math.floor(100*n/file.size)),check);
 const manifest=normalizeManifest({
  schema:1,project,version,sequence:seq,expiresAt:new Date(Date.now()+86400000).toISOString(),
  artifact:{name:file.name,bytes:file.size,sha256,indexer:'https://sia.storage',objectId:'local-only',sharingSeed:'0'.repeat(64)}
 });
 const keys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const encode=m=>new TextEncoder().encode(JSON.stringify(m));
 const signature=await crypto.subtle.sign('Ed25519',keys.privateKey,encode(manifest));
 const verify=m=>crypto.subtle.verify('Ed25519',keys.publicKey,signature,encode(m));
 if(!await verify(manifest)||await verify({...manifest,sequence:seq+1}))throw Error('Local check failed');
 return {project,version,name:file.name,bytes:file.size,sha256};
}
