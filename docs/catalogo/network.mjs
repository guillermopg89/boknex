import {resolveCurrent} from './reader-route.mjs';
import {siaIndex} from './sia-index.mjs';
import {loadSia} from '../portal/sdk.mjs';
export async function totals(routes,load){
 const seen=new Set(),keys=new Set();
 let bytes=0,pinned=0;
 for(const {artifact:a,deadline} of routes){
  if(seen.has(a.objectId))continue;
  if(a.indexer!=='https://sia.storage'||!(Date.now()<deadline)||keys.has(a.sharingSeed))throw Error('Ambiguous route');
  const sdk=await load();
  const client=await sdk.SharedSdk.connect(a.indexer,a.sharingSeed);
  let object,stats;
  try{
   object=await client.object(a.objectId);
   stats=await client.stats();
   const n=Number(stats.pinnedData);
   if(object.id()!==a.objectId||Number(object.size())!==a.bytes||Number(stats.objectCount)!==1||
      Number(stats.objectSize)!==a.bytes||!Number.isSafeInteger(n)||n<a.bytes||Date.now()>=deadline)throw Error('Mismatch');
   bytes+=a.bytes;pinned+=n;seen.add(a.objectId);keys.add(a.sharingSeed);
  }finally{stats?.free?.();object?.free?.();client.free?.()}
 }
 return {objects:seen.size,bytes,pinned};
}
export async function snapshot(){
 const {listings,downloads,sources}=await siaIndex();
 const index=new Map(sources.entries.map(e=>[e.route.data.id,e]));
 if(!index.size)throw Error('No routes');
 const routes=[];
 for(const [id,{route}] of index)routes.push(await resolveCurrent({listings,downloads,route},localStorage,Date.now(),id));
 return {apps:listings.data.apps.length,...await totals(routes,loadSia)};
}
