import {createPrivateKey,createPublicKey,createHash,sign,generateKeyPairSync} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {lstat} from 'node:fs/promises';
import {basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {exactKeys} from './manifest-schema.mjs';
import {signManifest} from './manifest.mjs';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {publicApp,consentBytes,inspectProof} from '../docs/portal/proof.js';
async function checkFile(a,file){
 if(a.name!==basename(file)||a.bytes>134217728)throw Error('File name or size mismatch');
 const stat=await lstat(file);
 if(!stat.isFile()||stat.size!==a.bytes)throw Error('Regular file required');
 const h=createHash('sha256');let n=0;
 for await(const part of createReadStream(file)){
  n+=part.length;if(n>a.bytes)throw Error('Oversized file');h.update(part);
 }
 if(n!==a.bytes||h.digest('hex')!==a.sha256)throw Error('File mismatch');
}
export async function prepareProof(listing,draft,key,file){
 const app=publicApp(listing);
 exactKeys(draft,['metadata','expectedArtifact']);
 const {metadata,expectedArtifact}=draft;
 exactKeys(expectedArtifact,['name','bytes','sha256']);
 exactKeys(metadata,['schema','project','sequence','version','expiresAt','details']);
 if(metadata.schema!==2)throw Error('Studio draft required');
 const artifact={...expectedArtifact,indexer:'https://sia.storage',objectId:'local-only',sharingSeed:'0'.repeat(64)};
 const envelope=signManifest({...metadata,artifact},key);
 await checkFile(artifact,file);
 const publisher=createPublicKey(key).export({format:'der',type:'spki'}).toString('base64');
 const id=app.url.replace(/^https:\/\/(github\.com\/|play\.google\.com\/store\/apps\/details\?id=)/,'');
 const entry={id,project:metadata.project,publisher,transport:'https',envelope};
 const proof={schema:1,app,entry,consent:sign(null,consentBytes(app,entry),key).toString('hex')};
 await inspectProof(proof);return proof;
}
export async function reviewProof(proof,file,pin,receipt,previous){
 const checked=await inspectProof(proof),e=checked.entry,m=e.envelope.manifest;
 if(checked.fingerprint!==pin||checked.receipt!==receipt)throw Error('Independent identity or request mismatch');
 if(previous!==null){
  if(!previous||previous.id!==e.id||previous.project!==e.project||previous.publisher!==e.publisher||
    !Number.isSafeInteger(previous.sequence)||previous.sequence<1||previous.sequence>=m.sequence)throw Error('Publisher change or stale release');
 }
 await checkFile(m.artifact,file);
 return {...checked,status:'pending-manual-review',candidate:{id:e.id,project:e.project,publisher:e.publisher,sequence:m.sequence}};
}
const read=async p=>decodePrivateJson((await readPrivateRegularFile(p,32768)).bytes);
const put=(path,body)=>writeFile(path,body,{mode:0o600,flag:'wx'});
async function main([command,...args]){
 if(command==='keygen'&&args.length===1){
  const {privateKey}=generateKeyPairSync('ed25519');
  return put(args[0],privateKey.export({format:'pem',type:'pkcs8'}));
 }
 if(command==='sign'&&args.length===5){
  const [listing,draft,file,pem,out]=args;
  const key=createPrivateKey((await readPrivateRegularFile(pem,4096)).bytes);
  const proof=await prepareProof(await read(listing),await read(draft),key,file);
  return put(out,JSON.stringify(proof,null,2)+'\n');
 }
 if(command==='review'&&args.length===6){
  const [input,file,pin,receipt,previous,out]=args;
  const result=await reviewProof(await read(input),file,pin,receipt,previous==='--first'?null:await read(previous));
  return put(out,JSON.stringify(result,null,2)+'\n');
 }
 throw Error('See the public review instructions');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 main(process.argv.slice(2)).catch(()=>{console.error('Request rejected. Check inputs, signatures, expiration, file, sequence and output path.');process.exitCode=1});
