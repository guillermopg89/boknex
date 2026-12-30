import {publicReleases,sha} from './download.js';
import {verifyListings} from './listings.js';
import {exactKeys} from './manifest.js';
export const operator='MCowBQYDK2VwAyEAqmcbTHC+magG55CxjVg/A7nNV6mFP1ov1+oKbOGZnzI=';
const defaultId='guillermopg89/boknex';
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export const currentOperator='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';
export const resolveReader=(bundle,store,now=Date.now(),id=defaultId)=>resolveWith(operator,bundle,store,now,id);
export const resolveCurrent=(bundle,store,now=Date.now(),id=defaultId)=>resolveWith(currentOperator,bundle,store,now,id);
async function resolveWith(operator,bundle,store,now,id){
 const {listings,downloads,route}=bundle;
 const list=await verifyListings(listings,operator,{revision:0});
 const items=await publicReleases(downloads,operator,store,list.apps,now);
 const item=items.get(id);
 if(!item)throw Error('Reader unavailable');
 exactKeys(route,['data','signature']);
 const d=route.data;
 exactKeys(d,['id','project','sequence','sha256','bytes','expiresAt','objectId','sharingSeed']);
 const key=await crypto.subtle.importKey('spki',decode(operator),'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,decode(route.signature),new TextEncoder().encode('boknex-public-reader-v1\n'+JSON.stringify(d))))throw Error('Invalid public route');
 const m=item.manifest,a=m.artifact;
 if(d.id!==id||d.project!==m.project||d.sequence!==m.sequence||d.sha256!==a.sha256||d.bytes!==a.bytes||d.bytes>134217728||
    !Number.isFinite(Date.parse(d.expiresAt))||Date.parse(d.expiresAt)<=now||Date.parse(d.expiresAt)>item.deadline||
    !/^[a-zA-Z0-9:_-]{1,256}$/.test(d.objectId)||d.objectId==='local-only'||!(/^[a-f0-9]{64}$/).test(d.sharingSeed)||/^0+$/.test(d.sharingSeed))throw Error('Expired or mismatched route');
 return {https:item,artifact:{...a,objectId:d.objectId,sharingSeed:d.sharingSeed},deadline:Date.parse(d.expiresAt),version:m.version,project:m.project,sequence:m.sequence};
}
export async function verifiedReader({artifact,deadline},open,progress=()=>{}){
 if(!(deadline>Date.now())||!Number.isSafeInteger(artifact.bytes)||artifact.bytes<1||artifact.bytes>8388608)throw Error('Expired or invalid');
 const out=new Uint8Array(artifact.bytes);let n=0;
 for await(const part of open(artifact)){
  if(!(part instanceof Uint8Array)||!part.length||n+part.length>out.length||Date.now()>=deadline)throw Error('Invalid data');
  out.set(part,n);n+=part.length;progress(n);
 }
 if(n!==out.length||await sha(out)!==artifact.sha256||Date.now()>=deadline)throw Error('Integrity');
 return out;
}

// Exercise the signed download path in memory. Never open or save the demo.
export const demoId=defaultId;
export async function testDownload({store,load,getIndex,progress=()=>{}}){
 const bundle=await getIndex();
 const matches=bundle.sources.entries.filter(e=>e.route?.data?.id===defaultId);
 if(matches.length!==1)throw Error('Missing sample');
 const {route,blocks}=matches[0];
 const release=await resolveCurrent({...bundle,route},store);
 if(release.project!=='boknex-reader-web'||release.artifact.bytes>1048576)throw Error('Invalid sample');
 const {transfer}=await import('./transfer.mjs');
 const {bytes}=await transfer(release,blocks,{load,report:n=>progress(Math.floor(100*n/release.artifact.bytes))});
 if(Date.now()>=release.deadline)throw Error('Expired');
 return bytes.length;
}
export function setupTest(button,status,spanish,getIndex,load){
 const t=(en,es)=>spanish?es:en;
 button.textContent=t('Test a download','Probar una descarga');
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  status.textContent=t('Checking connection…','Comprobando conexión…');
  try{
   const bytes=await testDownload({store:localStorage,getIndex,load,progress:n=>status.textContent=n+'%'});
   status.textContent=bytes.toLocaleString(spanish?'es-ES':'en-GB')+t(' bytes verified. No file saved.',' bytes verificados. No se guardó ningún archivo.');
   return bytes;
  }catch{
   status.textContent=t('Could not verify the sample. Try again.','No se pudo verificar el ejemplo. Vuelve a intentarlo.');
  }finally{button.disabled=false}
 };
}
