import {bounded,publicReleases} from '../catalogo/download.js';
import {verifyListings} from '../catalogo/listings.js';
import {currentOperator} from '../catalogo/reader-route.mjs';
import {inspectProof} from './proof.js';

export function classify(entry,apps,entries){
 const id=entry.id.toLowerCase();
 const old=entries.find(x=>x.id.toLowerCase()===id);
 if(entries.some(x=>x.project===entry.project&&x.id.toLowerCase()!==id))return 'project';
 if(!old)return apps.some(x=>x.id.toLowerCase()===id)?'reserved':'new';
 if(old.id!==entry.id||old.publisher!==entry.publisher||old.project!==entry.project)return 'identity';
 return entry.envelope.manifest.sequence<=old.envelope.manifest.sequence?'stale':'update';
}
// Only public signed feeds are fetched. Never send publisher input.
export async function intake(proof,read=bounded){
 const {entry}=await inspectProof(proof);
 const fetchFeed=async name=>JSON.parse(new TextDecoder().decode(await read(new URL('../catalogo/v2/'+name+'.json',import.meta.url),131072)));
 const [listing,feed]=await Promise.all([fetchFeed('listings'),fetchFeed('downloads')]);
 const {apps}=await verifyListings(listing,currentOperator,{revision:0});
 await publicReleases(feed,currentOperator,{getItem:()=>null,setItem:()=>{}},apps);
 return classify(entry,apps,feed.data.entries);
}
