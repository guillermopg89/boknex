import {draft} from './reports.mjs';
import {resolveCurrent} from './reader-route.mjs';
import {sources} from './sources.mjs';
import {transfer} from './transfer.mjs';
import {record,activity,reset} from './activity.mjs';
import {browserBlocks} from './blocks.mjs';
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
function stats(){
 $('activityTitle').textContent=t('Sia activity on this browser','Actividad de Sia en este navegador');
 $('resetStats').textContent=t('Reset counts','Borrar contadores');
 try{
  const a=activity(localStorage);
  $('stats').textContent=[t('Verified files','Archivos verificados')+' · '+a.verified,a.received.toLocaleString(document.documentElement.lang)+t(' bytes downloaded',' bytes descargados'),a.reused.toLocaleString(document.documentElement.lang)+t(' bytes reused',' bytes reutilizados')].join(' · ');
  $('resetStats').hidden=$('privacy').hidden=$('report').hidden=!a.verified;
  $('privacy').textContent=t('Optional. GitHub will receive the three totals above and platform when you open the draft. Submitting makes them and your GitHub name public. Exclude tests.','Opcional. Al abrir el borrador, GitHub recibirá los tres totales y la plataforma. Al enviarlo serán públicos junto a tu usuario. Excluye pruebas.');
  $('report').textContent=t('Review GitHub draft','Revisar borrador en GitHub');
  $('report').onclick=()=>window.open(draft(a),'_blank','noopener,noreferrer');
 }catch{$('stats').textContent=t('Storage unavailable','Almacenamiento no disponible')}
}
$('resetStats').onclick=()=>{try{reset(localStorage);stats()}catch{}};
stats();
async function fromSia(reader,blocks){
 const a=reader.artifact;
 const cache=await browserBlocks().catch(()=>null);
 return transfer(reader,blocks,{cache,load:loadSia,report(done,reused){
  $('status').textContent=Math.floor(100*done/a.bytes)+'% · '+Math.floor(100*reused/a.bytes)+t('% reused','% reutilizado');
 }});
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
   const result=sia?await fromSia(fresh.reader,fresh.blocks):null;
   const data=sia?result.bytes:await verifiedBytes(new URL('./',import.meta.url).href,fresh.reader.https);
   if(Date.now()>=fresh.reader.deadline)throw Error('Expired');
   const link=document.createElement('a');link.download=a.name;
   link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   try{localStorage.setItem('saved-release:'+reader.project,String(reader.sequence))}catch{}
   if(sia)try{record(localStorage,data.length,result.reused);stats()}catch{}
   say('File verified. Check your downloads.','Archivo verificado. Revisa tus descargas.');
  }catch{say('Download failed. Retry or use the catalog.','Descarga fallida. Reintenta o vuelve al catálogo.')}
  finally{lock(false)}
 }
 $('get').onclick=()=>download(true);
 $('fallback').onclick=()=>download(false);
}catch{say('This copy is unavailable. Use the catalog.','Esta copia no está disponible. Usa el catálogo.')}
