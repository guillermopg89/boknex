import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolveReader} from '../docs/catalogo/reader-route.mjs';
import {blockMap} from '../docs/catalogo/blocks.mjs';
import {sha} from '../docs/catalogo/download.js';
import {exactKeys} from '../docs/catalogo/manifest.js';
const json=async name=>JSON.parse(await readFile(new URL('../docs/catalogo/'+name,import.meta.url),'utf8'));
export async function validateSources(index,listings,downloads,now=Date.now()){
 exactKeys(index,['schema','entries']);
 if(index.schema!==1||!Array.isArray(index.entries)||index.entries.length>50||Buffer.byteLength(JSON.stringify(index))>2097152)throw Error('Invalid source index');
 const ids=new Set();
 for(const entry of index.entries){
  exactKeys(entry,['route','blocks']);
  const {route,blocks}=entry,id=route.data.id;
  if(ids.has(id))throw Error('Duplicate route');
  ids.add(id);
  const {artifact:a}=await resolveReader({route,listings,downloads},{getItem:()=>null,setItem:()=>{}},now,id);
  const bytes=await readFile(new URL('../docs/catalogo/files/'+a.sha256+'/'+a.name,import.meta.url));
  if(await sha(bytes)!==a.sha256||bytes.length!==a.bytes||JSON.stringify(blocks)!==JSON.stringify(await blockMap(bytes)))throw Error('Invalid source blocks');
 }
 return ids.size;
}
export async function stage([action,id,out]){
 const [index,listings,downloads]=await Promise.all(['sources.json','listings.json','downloads.json'].map(json));
 const entries=index.entries.filter(e=>action!=='remove'||e.route.data.id!==id);
 if(action==='remove'){
  if(entries.length===index.entries.length)throw Error('Unknown source');
 }else if(action==='add'){
  const route=JSON.parse(await readFile(id,'utf8'));
  const {artifact:a}=await resolveReader({route,listings,downloads},{getItem:()=>null,setItem:()=>{}},Date.now(),route.data.id);
  const bytes=await readFile(new URL('../docs/catalogo/files/'+a.sha256+'/'+a.name,import.meta.url));
  const entry={route,blocks:await blockMap(bytes)};
  const previous=entries.findIndex(e=>e.route.data.id===route.data.id);
  if(previous===-1)entries.push(entry);else entries[previous]=entry;
 }else throw Error('Use add ROUTE OUTPUT or remove APP_ID OUTPUT');
 const next={schema:1,entries};
 await validateSources(next,listings,downloads);
 await writeFile(out,JSON.stringify(next)+'\n',{flag:'wx',mode:0o600});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 stage(process.argv.slice(2)).catch(()=>{console.error('Staging failed. Check signature, catalog version, archive and output path.');process.exitCode=1});
