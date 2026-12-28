import {sign,verify,createPublicKey} from 'node:crypto';
import {operator} from '../docs/catalogo/reader-route.mjs';
import {verifyListings} from '../docs/catalogo/listings.js';
import {publicReleases} from '../docs/catalogo/download.js';
import {validateSources} from './catalog-sources.mjs';
export const secondary='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';
const domains=['boknex-list-v1','boknex-delivery-v1','boknex-public-reader-v1'];
const payload=(data,i)=>Buffer.from(domains[Math.min(i,2)]+'\n'+JSON.stringify(data));
const records=(l,d,s)=>[l.data,d.data,...s.entries.map(e=>e.route.data)];
async function original(l,d,s,now){
 const list=await verifyListings(l,operator,{revision:0});
 const items=await publicReleases(d,operator,{getItem:()=>null,setItem:()=>{}},list.apps,now);
 if(items.size!==d.data.entries.length)throw Error('Expired delivery');
 await validateSources(s,l,d,now);
}
export async function makeProof(l,d,s,key){
 if(createPublicKey(key).export({format:'der',type:'spki'}).toString('base64')!==secondary)throw Error('Wrong second operator');
 await original(l,d,s,Date.now());
 return {schema:1,signatures:records(l,d,s).map((data,i)=>sign(null,payload(data,i),key).toString('base64'))};
}
export async function checkProof(l,d,s,proof,now=Date.now()){
 await original(l,d,s,now);
 const rows=records(l,d,s),sig=proof?.signatures;
 if(proof?.schema!==1||!Array.isArray(sig)||sig.length!==rows.length||Object.keys(proof).length!==2)throw Error('Invalid second signature set');
 const key=createPublicKey({type:'spki',format:'der',key:Buffer.from(secondary,'base64')});
 for(const [i,data] of rows.entries()){
  if(typeof sig[i]!=='string'||!verify(null,payload(data,i),key,Buffer.from(sig[i],'base64')))throw Error('Second signature rejected');
 }
 const list=await verifyListings({data:l.data,signature:sig[0]},secondary,{revision:0});
 const items=await publicReleases({data:d.data,signature:sig[1]},secondary,{getItem:()=>null,setItem:()=>{}},list.apps,now);
 if(items.size!==d.data.entries.length)throw Error('Expired secondary delivery');
 return rows.length;
}

export function currentFeeds(listings,downloads,sources,proof){
 const signatures=proof.signatures;
 return {
  listings:{data:listings.data,signature:signatures[0]},
  downloads:{data:downloads.data,signature:signatures[1]},
  sources:{...sources,entries:sources.entries.map((entry,i)=>({...entry,route:{data:entry.route.data,signature:signatures[i+2]}}))}
 };
}
