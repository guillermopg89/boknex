import {bounded,publicReleases,sha} from './download.js';
import {verifyListings} from './listings.js';
import {exactKeys} from './manifest.js';
export const operator='MCowBQYDK2VwAyEAqmcbTHC+magG55CxjVg/A7nNV6mFP1ov1+oKbOGZnzI=';
const id='guillermopg89/boknex';
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function resolveReader(bundle,store,now=Date.now()){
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
 if(d.id!==id||d.project!==m.project||d.sequence!==m.sequence||d.sha256!==a.sha256||d.bytes!==a.bytes||d.bytes>8388608||
    !Number.isFinite(Date.parse(d.expiresAt))||Date.parse(d.expiresAt)<=now||Date.parse(d.expiresAt)>item.deadline||
    !/^[a-zA-Z0-9:_-]{1,256}$/.test(d.objectId)||d.objectId==='local-only'||!(/^[a-f0-9]{64}$/).test(d.sharingSeed)||/^0+$/.test(d.sharingSeed))throw Error('Expired or mismatched route');
 return {artifact:{...a,objectId:d.objectId,sharingSeed:d.sharingSeed},deadline:Date.parse(d.expiresAt),version:m.version,project:m.project,sequence:m.sequence};
}
export async function currentReader(){
 async function get(name){return JSON.parse(new TextDecoder().decode(await bounded(new URL(name,import.meta.url),131072)))}
 const [listings,downloads,route]=await Promise.all(['listings.json','downloads.json','reader-sia.json'].map(get));
 return resolveReader({listings,downloads,route},localStorage);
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
