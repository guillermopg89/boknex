import {readSnapshot} from './sia-index.mjs';
import {resolveCurrent} from './reader-route.mjs';
import {transfer} from './transfer.mjs';
import {loadSia} from '../portal/sdk.mjs';
export async function runSample(){
  const {listings,downloads,sources}=await readSnapshot(loadSia,{getItem:()=>null,setItem:()=>{}});
  const id='guillermopg89/boknex';
  const {route,blocks}=sources.entries.find(e=>e.route.data.id===id);
  const reader=await resolveCurrent({listings,downloads,route},localStorage,Date.now(),id);
  if(reader.artifact.bytes>8388608)throw Error('Demo limit');
  const map=new Map(),cache={get:async k=>map.get(k),put:async(k,v)=>map.set(k,v)};
  const first=await transfer(reader,blocks,{cache,load:loadSia});
  const second=await transfer(reader,blocks,{cache,load:()=>{throw Error('Unexpected request')}});
  if(second.reused!==first.bytes.length)throw Error('Incomplete reuse');
  return {bytes:first.bytes.length,revision:listings.data.revision};
}
