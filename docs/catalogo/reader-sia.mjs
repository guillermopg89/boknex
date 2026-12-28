import {resolveCurrent} from './reader-route.mjs';
import {sources} from './sources.mjs';
import {assemble,browserBlocks} from './blocks.mjs';
import {bounded,verifiedBytes} from './download.js';
import {loadSia} from '../portal/sdk.mjs';
const $=id=>document.getElementById(id);
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
document.documentElement.lang=es?'es':'en';
const t=(a,b)=>es?b:a;
const say=(a,b)=>$('status').textContent=t(a,b);
$('back').textContent=t('‹ App catalog','‹ Catálogo');
$('fallback').textContent=t('Download via HTTPS','Descargar por HTTPS');
$('get').textContent=t('Download via Sia','Descargar por Sia');
$('clear').textContent=t('Clear saved blocks','Borrar bloques guardados');
$('clear').onclick=async()=>{try{await caches.delete('boknex-public-blocks-v1');say('Saved blocks cleared.','Bloques eliminados.')}catch{say('Storage unavailable.','Almacenamiento no disponible.')}};
say('Checking signatures…','Comprobando firmas…');
async function selection(){
 const id=new URLSearchParams(location.search).get('app')??'guillermopg89/boknex';
 const get=async name=>JSON.parse(new TextDecoder().decode(await bounded(new URL('./v2/'+name,import.meta.url),131072)));
 const [listings,downloads,index]=await Promise.all([get('listings.json'),get('downloads.json'),sources()]);
 const {route,blocks}=index.get(id)??{};
 const reader=await resolveCurrent({listings,downloads,route},localStorage,Date.now(),id);
 return {reader,blocks,name:listings.data.apps.find(a=>a.id===id).name};
}
async function fromSia(reader,blocks){
 const a=reader.artifact;
 const cache=await browserBlocks().catch(()=>null);
 let shared,obj;
 try{
  return await assemble(reader,blocks,async(offset,length)=>{
   if(!shared){
    const sdk=await loadSia();
    shared=await sdk.SharedSdk.connect(a.indexer,a.sharingSeed);
    obj=await shared.object(a.objectId);
    if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Different object');
   }
   const data=new Uint8Array(length);let n=0;
   for await(const part of shared.download(obj,{offset,length,maxBufferedChunks:1})){
    if(!part.length||part.length+n>length)throw Error('Range overflow');
    data.set(part,n);n+=part.length;
   }
   if(n!==length)throw Error('Incomplete range');
   return data;
  },cache,(done,reused)=>{
   $('status').textContent=Math.floor(100*done/a.bytes)+'% · '+Math.floor(100*reused/a.bytes)+t('% reused','% reutilizado');
  },32);
 }finally{obj?.free?.();shared?.free?.()}
}
try{
 const {reader,name}=await selection(),a=reader.artifact;
 document.querySelector('h1').textContent=document.title=name;
 $('info').textContent='v'+reader.version+' · '+a.bytes.toLocaleString(document.documentElement.lang)+' bytes · '+t('Uses the Sia SDK from jsDelivr. Completed blocks can be reused on this device.','Usa el SDK de Sia desde jsDelivr. Los bloques completos se pueden reutilizar en este dispositivo.');
 if(a.sha256==='3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee'){
  $('info').textContent='Android 8+ · ARM64 · 31.2 MiB · v'+reader.version+' · '+t('Public archive. Keep your newer version if installed.','Archivo público. Si tienes una versión posterior, consérvala.');
  const link=document.createElement('a');link.href='https://github.com/guillermopg89/bobak-pro-releases/releases/tag/v1.0.22';link.rel='noreferrer';link.textContent=t('Other devices, sources and licenses','Otros dispositivos, código y licencias');
  $('info').append(document.createElement('br'),link);
 }
 $('digest').textContent=a.sha256;document.querySelector('details').hidden=false;
 const controls=[$('get'),$('clear'),$('fallback')];
 const lock=busy=>controls.forEach(b=>b.disabled=busy);
 lock(false);say('Ready to download.','Listo para descargar.');
 async function download(sia){
  lock(true);
  try{
   say('Checking version…','Comprobando versión…');
   const fresh=await selection();
   if(fresh.reader.artifact.sha256!==a.sha256||fresh.reader.sequence!==reader.sequence)throw Error('Changed');
   const data=sia?await fromSia(fresh.reader,fresh.blocks):await verifiedBytes(new URL('./',import.meta.url).href,fresh.reader.https);
   if(Date.now()>=fresh.reader.deadline)throw Error('Expired');
   const link=document.createElement('a');link.download=a.name;
   link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   try{localStorage.setItem('saved-release:'+reader.project,String(reader.sequence))}catch{}
   say('File verified. Check your downloads.','Archivo verificado. Revisa tus descargas.');
  }catch{say('Download failed. Retry or use the catalog.','Descarga fallida. Reintenta o vuelve al catálogo.')}
  finally{lock(false)}
 }
 $('get').onclick=()=>download(true);
 $('fallback').onclick=()=>download(false);
}catch{say('This copy is unavailable. Use the catalog.','Esta copia no está disponible. Usa el catálogo.')}
