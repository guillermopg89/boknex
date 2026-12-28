import {writeFile,mkdir,mkdtemp,link,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyListings} from '../docs/catalogo/listings.js';
import {bounded,publicReleases,verifiedBytes} from '../docs/catalogo/download.js';
import {currentOperator as operator,resolveCurrent as resolveReader} from '../docs/catalogo/reader-route.mjs';
import {assemble} from '../docs/catalogo/blocks.mjs';
import {openSharedObject} from './sia-recipient.mjs';
import {inspectRequest} from '../docs/portal/proof.js';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
const base='https://guillermopg89.github.io/boknex/catalogo/';
const store={getItem:()=>null,setItem:()=>{}};
async function get(name){
 const data=await bounded(base+'v2/'+name,name==='sources.json'?2097152:131072);
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
async function fromSia(bundle,id,folder){
 const entry=(await get('sources.json')).entries.find(e=>e.route.data.id===id);
 if(!entry)throw Error('No approved Sia route');
 const reader=await resolveReader({...bundle,route:entry.route},store,Date.now(),id);
 const cacheDir=join(folder,'.boknex-cache');
 await mkdir(cacheDir,{recursive:true,mode:0o700});
 const cache={
  get:async h=>(await readPrivateRegularFile(join(cacheDir,h),1048576)).bytes,
  put:async(h,b)=>writeFile(join(cacheDir,h),b,{flag:'wx',mode:0o600})
 };
 let conn;
 return assemble(reader,entry.blocks,async(offset,length)=>{
  conn??=await openSharedObject(reader.artifact);
  const bytes=new Uint8Array(length);let written=0;
  for await(const part of conn.sdk.download(conn.object,{offset:BigInt(offset),length:BigInt(length)})){
   if(!part.length||written+part.length>length)throw Error('Range overflow');
   bytes.set(part,written);written+=part.length;
  }
  if(written!==length)throw Error('Incomplete range');
  return bytes;
 },cache,undefined,32);
}
export async function catalog([command,id,min,dir,transport]){
 if(command==='review'&&id&&!min){
  const proof=decodePrivateJson((await readPrivateRegularFile(id,32768)).bytes);
  const {app,fingerprint,receipt}=await inspectRequest(proof);
  return {app,fingerprint,receipt,status:'pending review'};
 }
 if(command!=='list'&&command!=='get')throw Error('Use list, review FILE or get ID MIN_SEQUENCE DIRECTORY https|sia');
 const bundle={listings:await get('listings.json'),downloads:await get('downloads.json')};
 const {apps}=await verifyListings(bundle.listings,operator,{revision:0});
 const items=await publicReleases(bundle.downloads,operator,store,apps);
 if(command==='list')return apps.map(({id,name})=>({id,name,version:items.get(id)?.manifest.version,sequence:items.get(id)?.manifest.sequence}));
 const item=items.get(id),m=item?.manifest;
 if(!m||!dir||!['https','sia'].includes(transport)||!Number.isSafeInteger(Number(min))||Number(min)<1||m.sequence<Number(min))throw Error('Invalid request, unavailable or stale release');
 const folder=resolve(dir);
 await mkdir(folder,{recursive:true,mode:0o700});
 const bytes=transport==='sia'?await fromSia(bundle,id,folder):await verifiedBytes(base,item);
 const tmp=await mkdtemp(join(folder,'.boknex-'));
 try{
  const path=join(tmp,'verified'),file=join(folder,m.artifact.name);
  await writeFile(path,bytes,{flag:'wx',mode:0o600});
  if(Date.now()>=item.deadline)throw Error('Expired');
  await link(path,file);
  return {id,version:m.version,file,bytes:bytes.length,sha256:m.artifact.sha256};
 }finally{await rm(tmp,{recursive:true,force:true})}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 catalog(process.argv.slice(2)).then(v=>console.log(JSON.stringify(v,null,2))).catch(e=>{console.error(e.code==='EEXIST'?'Destination exists':'Unable to verify or complete request');process.exitCode=1});
