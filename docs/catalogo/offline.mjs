import {browserBlocks,assemble} from './blocks.mjs';
import {formatReleaseSize} from './release-info.mjs';
import {demoId,resolveCurrent} from './reader-route.mjs';
import {transfer} from './transfer.mjs';
import {loadSia} from '../portal/sdk.mjs';
import {hasSnapshot} from './sia-index.mjs';

export async function saveCopies(bundle,cache,store,progress,load=loadSia){
 const {listings,downloads,sources}=bundle;
 const routes=[];
 let total=0,done=0;
 for(const {route,blocks} of sources.entries){
  const reader=await resolveCurrent({listings,downloads,route},store,Date.now(),route.data.id);
  total+=reader.artifact.bytes;
  routes.push({reader,blocks});
 }
 if(!routes.length||total>128*1024**2)throw Error('Storage limit');
 for(const {reader,blocks} of routes){
  await transfer(reader,blocks,{load,cache,report:n=>progress(Math.floor((done+n)*100/total))});
  done+=reader.artifact.bytes;
 }
 for(const {reader,blocks} of routes)await assemble(reader,blocks,async()=>{throw Error('Storage unavailable')},cache);
 return routes.length;
}
export function offlineButton(bundle,es,native=false){
 const btn=document.getElementById('offline'),out=document.getElementById('offlineStatus');
 if(!btn||btn.disabled||(!native&&!navigator.serviceWorker)||!window.caches)return;
 const entries=bundle.sources.entries;
 const total=entries.reduce((n,x)=>n+x.route.data.bytes,0);
 if(!total||total>128*1024**2){btn.hidden=true;return}
 btn.hidden=false;
 const sampleOnly=entries.length===1&&entries[0].route.data.id===demoId;
 btn.textContent=(sampleOnly?(es?'Guardar ejemplo sin conexión':'Save sample offline'):(es?'Guardar archivos sin conexión':'Save files offline'))+' · '+formatReleaseSize(total);
 btn.onclick=async()=>{
  btn.disabled=true;out.textContent='0%';
  try{
   if(!await hasSnapshot(bundle))throw Error('Missing local snapshot');
   if(!native){
   const reg=await navigator.serviceWorker.register('./offline-worker.js',{scope:'./'});
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,fail)=>setTimeout(()=>fail(Error('Timeout')),30000))]);
   if(!reg.active)throw Error('Inactive');
   }
   const count=await saveCopies(bundle,await browserBlocks(),localStorage,n=>out.textContent=n+'%');
   out.textContent=count+(es?' archivos verificados sin conexión':' files verified offline');
  }catch{out.textContent=es?'No se pudo guardar todo. Reintenta.':'Could not save all files. Retry.'}
  finally{btn.disabled=false}
 };
}
