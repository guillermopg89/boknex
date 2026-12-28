import {bounded} from './download.js';
export async function sources(){
 const map=JSON.parse(new TextDecoder().decode(await bounded(new URL('./v2/sources.json',import.meta.url),2097152)));
 if(map.schema!==1||!Array.isArray(map.entries)||map.entries.length>50)throw Error('Invalid sources');
 const out=new Map();
 for(const e of map.entries){
  const d=e.route?.data;
  if(!d||typeof d.id!=='string'||out.has(d.id))throw Error('Duplicate source');
  out.set(d.id,e);
 }
 return out;
}
export function matchesSource(entry,item){
 const d=entry?.route?.data,m=item.manifest;
 return !!d&&d.project===m.project&&d.sequence===m.sequence&&d.sha256===m.artifact.sha256&&Date.parse(d.expiresAt)>Date.now();
}