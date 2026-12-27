import {currentReader,verifiedReader} from './reader-route.mjs';
import {openSharedStream} from '../portal/publisher.mjs';
const $=id=>document.getElementById(id);
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
document.documentElement.lang=es?'es':'en';
const t=(a,b)=>es?b:a;
const say=(a,b)=>$('status').textContent=t(a,b);
$('back').textContent=t('‹ App catalog','‹ Catálogo');
$('fallback').textContent=t('Use the catalog’s HTTPS download','Usar la descarga HTTPS del catálogo');
$('get').textContent=t('Download via Sia','Descargar por Sia');
say('Checking signatures…','Comprobando firmas…');
try{
 const reader=await currentReader(),a=reader.artifact;
 $('info').textContent='v'+reader.version+' · '+a.bytes.toLocaleString(document.documentElement.lang)+' bytes · '+t('No account needed. Uses the Sia SDK from jsDelivr.','Sin cuenta. Usa el SDK de Sia desde jsDelivr.');
 $('digest').textContent=a.sha256;document.querySelector('details').hidden=false;
 $('get').disabled=false;
 say('Ready to download.','Listo para descargar.');
 $('get').onclick=async()=>{
  $('get').disabled=true;
  try{
   say('Connecting to Sia…','Conectando con Sia…');
   const data=await verifiedReader(reader,artifact=>openSharedStream(artifact,{onRetry:()=>say('Resuming…','Reanudando…')}),()=>say('Verifying file…','Verificando archivo…'));
   const link=document.createElement('a');link.download=a.name;
   link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   try{localStorage.setItem('saved-release:'+reader.project,String(reader.sequence))}catch{}
   say('File verified. Check your downloads.','Archivo verificado. Revisa tus descargas.');
  }catch{say('Download failed. Retry or use HTTPS.','Descarga fallida. Reintenta o usa HTTPS.')}
  finally{$('get').disabled=false}
 };
}catch{say('This Sia copy is unavailable. Use the catalog.','Esta copia de Sia no está disponible. Usa el catálogo.')}
