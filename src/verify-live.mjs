import {checkProof,currentFeeds} from './secondary.mjs';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {bounded,releases,verifiedBytes} from '../docs/catalogo/download.js';
import {verifyListings} from '../docs/catalogo/listings.js';
const origin='https://guillermopg89.github.io/boknex/';
const operator='MCowBQYDK2VwAyEAqmcbTHC+magG55CxjVg/A7nNV6mFP1ov1+oKbOGZnzI=';
const paths=['catalogo/release-info.mjs','catalogo/download-progress.mjs','portal/pilot.html','portal/pilot-guide.mjs','portal/pilot-demo.mjs','portal/estimate.html','portal/estimate.mjs','portal/estimate-ui.mjs','portal/binary-delta.mjs','portal/binary-offer.mjs','portal/binary-offer-verify.mjs','portal/apk-info.mjs','catalogo/trinab.png','catalogo/gallery.mjs','catalogo/trinab-en-home.png','catalogo/trinab-en-answer.png','catalogo/trinab-en-training.png','catalogo/trinab-es-home.png','catalogo/trinab-es-answer.png','catalogo/trinab-es-training.png','portal/binary-publish.mjs','portal/binary-review.mjs','android/Boknex-1.0.26.apk','android/Boknex-1.0.25.apk','android/Boknex-1.0.24.apk','android/Boknex-1.0.23.apk','catalogo/beta.mjs','android/Boknex-1.0.22.apk','catalogo/discover.mjs','android/Boknex-1.0.21.apk','android/Boknex-1.0.20.apk','Boknex-Start.html','android/Boknex-1.0.19.apk','android/Boknex-1.0.18.apk','android/Boknex-1.0.17.apk','portal/card.mjs','portal/extra.mjs','portal/feedback.mjs','portal/updates.mjs','portal/dashboard.mjs','portal/delta.mjs','android/Boknex-1.0.15.apk','android/Boknex-1.0.14.apk','android/Boknex-1.0.13.apk','android/Boknex-1.0.12.apk','android/Boknex-1.0.11.apk','android/download.mjs','android/release.mjs','android/Boknex-1.0.10.apk','android/Boknex-1.0.9.apk','catalogo/demo.html','catalogo/demo.mjs','portal/package-check.mjs','portal/portable.mjs','catalogo/following.mjs','catalogo/offline-worker.js','catalogo/offline.mjs','android/Boknex-1.0.8.apk','portal/vendor/dist/index.js','portal/vendor/dist/chunk-KE73LO5C.js','portal/vendor/wasm/sia_storage_wasm.js','portal/vendor/wasm/sia_storage_wasm_bg.wasm','android/Boknex-1.0.7.apk','catalogo/sia-index.mjs','portal/sia-channel.mjs','catalogo/reports.mjs','portal/channel.mjs','catalogo/network.html','catalogo/network.mjs','catalogo/network-ui.mjs','android/Boknex-1.0.6.apk','portal/intake.mjs','catalogo/transfer.mjs','catalogo/activity.mjs','android/Boknex-1.0.5.apk','portal/receive.html','portal/receive.mjs','portal/receive-ui.mjs','android/Boknex-1.0.4.apk','portal/approval.mjs','catalogo/v2/listings.json','catalogo/v2/downloads.json','catalogo/v2/sources.json','android/Boknex-1.0.3.apk','portal/preflight.mjs','catalogo/secondary.json','licenses.txt','portal/NOTICE.txt','portal/hash/LICENSE','index.html','portal/upload-checkpoint.mjs','android/Boknex-1.0.2.apk','portal/projects.mjs','catalogo/blocks.mjs','catalogo/sources.mjs','catalogo/sources.json','built-on-sia.png','android/index.html','android/language.js','android/Boknex-1.0.1.apk','catalogo/reader-route.mjs','catalogo/reader-sia.mjs','catalogo/reader-sia.html','catalogo/listings.json','catalogo/downloads.json','catalogo/index.html','catalogo/store.js','catalogo/language.js','catalogo/pending.js','catalogo/download.js','catalogo/manifest.js','catalogo/listings.js','portal/index.html','portal/studio.js','portal/request.js','portal/proof.js','portal/manifest-schema.mjs','portal/qrcode.js','portal/catalog-draft.mjs','portal/publish.html','portal/publish.mjs','portal/publisher.mjs','portal/resume-stream.mjs','portal/sdk.mjs','portal/stream-hash.mjs','portal/upload-profile.mjs','portal/upload-progress.mjs','portal/vault.mjs','portal/inspect.mjs','portal/worker.mjs','portal/hash/sha2.js','portal/hash/md.js','portal/hash/u64.js','portal/hash/utils.js'];
export async function audit({read=bounded,now=Date.now()}={}){
 const receipts=new Map();
 for(const path of paths){
  const expected=await readFile(new URL('../docs/'+path,import.meta.url));
  const result=Buffer.from(await read(origin+path,expected.length));
  if(!result.equals(expected))throw Error('Deployment mismatch: '+path);
  if(path.endsWith('.json'))receipts.set(path,JSON.parse(result));
 }
 const listings=await verifyListings(receipts.get('catalogo/listings.json'),operator,{revision:0});
 const feed=receipts.get('catalogo/downloads.json');
 const items=await releases(feed,operator,{getItem:()=>null,setItem:()=>{}},now);
 if(items.size!==feed.data.entries.length)throw Error('Expired release');
 const dualSigned=await checkProof(receipts.get('catalogo/listings.json'),feed,receipts.get('catalogo/sources.json'),receipts.get('catalogo/secondary.json'),now);
 const expectedFeeds=currentFeeds(receipts.get('catalogo/listings.json'),feed,receipts.get('catalogo/sources.json'),receipts.get('catalogo/secondary.json'));
 for(const [name,value] of Object.entries(expectedFeeds)){
  if(JSON.stringify(receipts.get('catalogo/v2/'+name+'.json'))!==JSON.stringify(value))throw Error('Operator feed mismatch: '+name);
 }
 let downloaded=0,bytes=0,nextExpiry=Date.parse(feed.data.expiresAt);
 for(const [id,item] of items){
  if(!listings.apps.some(a=>a.id===id))throw Error('Unlisted release');
  nextExpiry=Math.min(nextExpiry,item.deadline);
  if(item.transport!=='https')throw Error('Transport requires separate acceptance');
  const data=await verifiedBytes(origin+'catalogo/',item);
  downloaded++;bytes+=data.length;
 }
 return {dualSigned,staticFiles:paths.length,listingRevision:listings.revision,releaseRevision:feed.data.revision,apps:listings.apps.length,downloaded,bytes,nextExpiry:new Date(nextExpiry).toISOString()};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 audit().then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error.message);process.exitCode=1});
