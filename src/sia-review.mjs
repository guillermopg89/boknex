import {createPrivateKey,createPublicKey,createHash,sign,verify} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {exactKeys} from './manifest-schema.mjs';
import {verifyManifest} from './manifest.mjs';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {publicApp,receiptBytes,inspectSiaReceipt} from '../docs/portal/proof.js';
const digest=sub=>createHash('sha256').update(JSON.stringify(sub)).digest('hex');
const consent=data=>Buffer.from('boknex-publisher-v1\n'+JSON.stringify(data));
function listingId(app){
 return app.url.startsWith('https://github.com/')?app.url.slice('https://github.com/'.length):new URL(app.url).searchParams.get('id');
}
function release(envelope,key,now){
 const m=verifyManifest(envelope,key,{project:envelope.manifest.project,now}),a=m.artifact;
 if(a.objectId==='local-only'||/^0{64}$/.test(a.sharingSeed)||a.bytes>8388608||!/^([a-z0-9][a-z0-9._-]{0,117})\.(apk|zip|tar\.gz)$/i.test(a.name))throw Error('Ineligible Sia release');
 return m;
}
export async function prepareSiaRequest(listing,envelope,key,{authorized=false,now=Date.now()}={}){
 if(authorized!==true)throw Error('Public Sia authorization required');
 const app=publicApp(listing),pub=createPublicKey(key),publisher=pub.export({format:'der',type:'spki'}).toString('base64');
 const m=release(envelope,pub,now);
 const data={id:listingId(app),publisher,scope:'public',owner:'publisher',envelope:{manifest:m,signature:envelope.signature}};
 const submission={data,proof:sign(null,consent(data),key).toString('base64')};
 const summary={app,publisher,version:m.version,sequence:m.sequence,bytes:m.artifact.bytes,sha256:m.artifact.sha256,expiresAt:m.expiresAt,submissionDigest:digest(submission)};
 const review={schema:'sia-review-v1',data:summary,signature:sign(null,receiptBytes(summary),key).toString('hex')};
 await matchSiaRequest(review,submission,now);
 return {review,submission};
}
export async function matchSiaRequest(review,submission,now=Date.now()){
 const {publicJSON,receipt,fingerprint}=await inspectSiaReceipt(review,now),s=publicJSON.data;
 exactKeys(submission,['data','proof']);
 const {data,proof}=submission;
 exactKeys(data,['id','publisher','scope','owner','envelope']);
 const key=createPublicKey({key:Buffer.from(s.publisher,'base64'),type:'spki',format:'der'});
 if(data.id!==listingId(s.app)||data.publisher!==s.publisher||data.scope!=='public'||data.owner!=='publisher'||s.submissionDigest!==digest(submission)||
    typeof proof!=='string'||!verify(null,consent(data),key,Buffer.from(proof,'base64')))throw Error('Consent mismatch');
 const m=release(data.envelope,key,now);
 if(s.version!==m.version||s.sequence!==m.sequence||s.bytes!==m.artifact.bytes||s.sha256!==m.artifact.sha256||s.expiresAt!==m.expiresAt)throw Error('Release mismatch');
 return {status:'pending-manual-review',receipt,id:data.id,publisherFingerprint:fingerprint,submissionDigest:s.submissionDigest};
}
const read=async p=>decodePrivateJson((await readPrivateRegularFile(p,32768)).bytes);
async function main([action,...args]){
 if(action==='check'&&args.length===2)return console.log(JSON.stringify(await matchSiaRequest(await read(args[0]),await read(args[1]))));
 if(action!=='--authorize-public-sia'||args.length!==5)throw Error('Usage');
 const [listing,manifest,pem,privatePath,publicPath]=args;
 const key=createPrivateKey((await readPrivateRegularFile(pem,4096)).bytes);
 const {review,submission}=await prepareSiaRequest(await read(listing),await read(manifest),key,{authorized:true});
 const put=(p,value)=>writeFile(p,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
 await put(privatePath,submission);
 await put(publicPath,review);
 console.log('Prepared for review. Only the last file is public. Keep the signed submission private.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main(process.argv.slice(2)).catch(()=>{console.error('Review failed. Check consent, listing, key, release, expiry and unused output paths. Keep all private files local. See REVIEW.md.');process.exitCode=1});
