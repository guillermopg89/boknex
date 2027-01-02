import {showCard} from './card.mjs';
import {receipt} from './feedback.mjs';
import {downloadUpdate} from './updates.mjs';
import {resolveSia,channelParts} from './sia-channel.mjs';
import {resolveChannel} from './channel.mjs';
import {decodePackage,inspectPackage,receivePackage,memoryLimit} from './receive.mjs';
const $=id=>document.getElementById(id);
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
const t=(en,sp)=>es?sp:en;
const sia=location.hash.startsWith('#sia=')?location.hash.slice(5):'';
const channel=location.hash.startsWith('#channel=')?location.hash.slice(9):'';
const code=location.hash.startsWith('#package=')?location.hash.slice(9):'';
const portable=location.search==='?portable'&&!location.hash;
if(!portable)history.replaceState(null,'',location.pathname);
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#sia='))location.reload()});
let pkg,checked,busy=false,message=['Checking signature…','Comprobando firma…'];
function display(){
 document.documentElement.lang=es?'es':'en';
 $('lang').textContent=t('Español','English');
 $('status').textContent=t(...message);
 $('reportTitle').textContent=t('Share download report','Compartir informe de descarga');
 $('privacy').textContent=t('Optional. Send this code to the developer. It contains the public release, bytes, reuse and a random receipt. Nothing is sent automatically.','Opcional. Envía este código al desarrollador. Incluye versión pública, bytes, ahorro y un recibo aleatorio. No se envía automáticamente.');
 $('copyReport').textContent=t('Copy report','Copiar informe');
 if(!checked)return;
 const m=checked.manifest,a=m.artifact,large=a.bytes>memoryLimit;
 $('name').textContent=a.name;
 $('notes').textContent=m.details?.notes||'';
 $('notes').hidden=!$('notes').textContent;
 $('info').textContent='v'+m.version+' · '+(a.bytes>=1048576?(a.bytes/1048576).toFixed(1)+' MiB':Math.ceil(a.bytes/1024)+' KiB');
 $('get').textContent=busy?t('Downloading…','Descargando…'):t('Download via Sia','Descargar por Sia');
 $('warning').textContent=portable?t('Studio, catalog and Android APK. On a computer, unzip and run node src/local-studio.mjs with Node 24.','Studio, catálogo y APK de Android. En el ordenador, descomprime y ejecuta node src/local-studio.mjs con Node 24.'):t('Only download if you trust the sender. Anyone with this link can access the file.','Descarga solo si confías en el remitente. Quien tenga el enlace podrá acceder al archivo.');
 $('more').textContent=t('File details','Datos del archivo');
 $('expires').textContent=t('Expires ','Caduca el ')+new Date(m.expiresAt).toLocaleString(es?'es-ES':'en-GB');
 $('publisher').textContent=t('Signing key fingerprint · sender identity unverified','Huella de firma · identidad del remitente sin verificar');
 $('digest').textContent=a.sha256;$('fingerprint').textContent=checked.fingerprint;
 $('valid').hidden=$('details').hidden=false;
 const unsupported=large&&typeof window.showSaveFilePicker!=='function';
 const expired=Date.parse(m.expiresAt)<=Date.now();
 $('get').disabled=busy||unsupported||expired;
 if(unsupported)$('status').textContent=t('Over 128 MiB. Open the original link in a desktop browser that supports saving directly to disk.','Más de 128 MiB. Abre el enlace original en un navegador de ordenador que permita guardar directamente en disco.');
 if(expired)$('status').textContent=t('Link expired. Ask the sender for a new one.','Enlace caducado. Pide uno nuevo al remitente.');
}
$('lang').onclick=()=>{es=!es;try{localStorage.setItem('boknex-language',es?'es':'en')}catch{}display()};
$('get').onclick=async()=>{
 if(!checked||busy||$('get').disabled||window.top!==window.self)return;
 const a=checked.manifest.artifact;
 busy=true;message=['Connecting to Sia…','Conectando con Sia…'];display();
 try{
  const handle=a.bytes>memoryLimit?await window.showSaveFilePicker({suggestedName:a.name}):null;
  const options={handle,progress:(n,total)=>{
   $('progress').hidden=false;$('progress').value=100*n/total;
   message=[Math.floor(100*n/total)+'%',Math.floor(100*n/total)+'%'];display();
  }};
  const {blob,reused,transfer}=(sia||portable)?await downloadUpdate(pkg,{...options,pin:checked.fingerprint,store:localStorage}):{blob:await receivePackage(pkg,options),reused:0};
  if(blob){
   const el=document.createElement('a');el.download=a.name;el.href=URL.createObjectURL(blob);
   el.click();setTimeout(()=>URL.revokeObjectURL(el.href),60000);
  }
  message=blob?['File verified. Check your downloads.','Archivo verificado. Revisa tus descargas.']:['Verified and saved.','Verificado y guardado.'];
  if(sia||portable){
   $('reportCode').textContent=receipt(checked.fingerprint,checked.manifest,reused);
   $('feedback').hidden=false;
   $('copyReport').onclick=async()=>{
    try{await navigator.clipboard.writeText($('reportCode').textContent);$('copyReport').textContent=t('Copied','Copiado')}
    catch{window.getSelection().selectAllChildren($('reportCode'))}
   };
  }
  if(reused)message=message.map((s,i)=>s+' '+(reused/1048576).toFixed(2)+(transfer==='binary-delta'?(i?' MiB ahorrados.':' MiB saved.'):(i?' MiB reutilizados.':' MiB reused.')));
 }catch(e){message=e.name==='AbortError'?['Cancelled.','Cancelado.']:['Could not verify the file. Retry or request a new link.','No se pudo verificar el archivo. Reintenta o pide otro enlace.']}
 finally{busy=false;$('progress').hidden=true;display()}
};
display();
try{
 if(sia){
  document.querySelector('header a').href='./publish.html';
  if(channelParts(sia)[2])({pkg,checked}=await resolveSia(sia,localStorage));
  else{
   const entries=await resolveSia(sia,localStorage);
   $('name').textContent='Boknex · Sia';
   $('siaList').hidden=false;
   $('info').textContent=entries.length?t('Publisher catalog','Catálogo del desarrollador'):t('No active releases','Sin versiones activas');
   for(const m of entries){
    const a=document.createElement('a');
    a.textContent=m.artifact.name+' · v'+m.version;
    a.style.cssText='display:block;padding:14px 0;color:#a3edcf;overflow-wrap:anywhere';
    a.href='./receive.html?release#sia='+sia+'/'+m.project;
    $('siaList').append(a);
   }
  }
 }else if(channel)({pkg,checked}=await resolveChannel(channel,localStorage));
 else{pkg=decodePackage(portable?'eyJzY2hlbWEiOjEsImVudmVsb3BlIjp7Im1hbmlmZXN0Ijp7InNjaGVtYSI6MSwicHJvamVjdCI6ImJva25leC1wb3J0YWJsZSIsInZlcnNpb24iOiIxLjAuMzQiLCJzZXF1ZW5jZSI6MjUsImV4cGlyZXNBdCI6IjIwMjctMDYtMjRUMTI6MDA6MDAuMDAwWiIsImFydGlmYWN0Ijp7Im5hbWUiOiJCb2tuZXgtUG9ydGFibGUtMS4wLjM0LnppcCIsImJ5dGVzIjozMjQzOTUyLCJzaGEyNTYiOiIzMmUxYjYwNmJmYjYyNzYwN2RmNzVjYjc1ZTM5ZjBmOGIzMDFlODkyNGRhMzcyZjIwNDE5YTIzMWI5NmNmMTdkIiwiaW5kZXhlciI6Imh0dHBzOi8vc2lhLnN0b3JhZ2UiLCJvYmplY3RJZCI6IjA3OTA2MDhiMGIxNTEwY2RkMTdkNWYwNzJiNTQ2MDE3ZGNlOTUyZWIzMjFkZTUyMzAyM2QxZmE5YzkwN2E4YjAiLCJzaGFyaW5nU2VlZCI6IjQxOTY3NjQyODRkZmVkZjhmOWY1NGNmODc2NWJmNTJiNmNkODllOTViYTMwNjUyNjNlYjkwMmQzZmFkYTlkYWEifX0sInNpZ25hdHVyZSI6IjU2YmVjOGMxODA2M2MxYTc4MmUxNjYzMDVmODU2OGJkNmMxYmI4MGQ4NDE0ZDk1OTM2MTMyMmJjZGI4Y2FkYzQxNTNkZTgzODViMTg4MTk3NTIxODFhMDRmZjNlNDg2MzIyY2Q2MGNmYzU1ODVmMjllY2M3NDZhMzU2OTMzYzA1In0sInB1YmxpY1BlbSI6Ii0tLS0tQkVHSU4gUFVCTElDIEtFWS0tLS0tXG5NQ293QlFZREsyVndBeUVBM2NMcTk1WHZBL2V1TDFzeXorMGthdXFWK0w0Z214MGpiVkxCQjhGdGxGVT1cbi0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLVxuIn0':code);checked=await inspectPackage(pkg)}
 message=['',''];
}catch{message=(channel||sia)?['No verified release available. Retry or contact the publisher.','No hay una versión verificable. Reintenta o contacta con el autor.']:['Invalid or expired link. Ask the sender for a new one.','Enlace inválido o caducado. Pide otro al remitente.']}
display();

if((sia||portable)&&checked)showCard($('preview'),pkg).catch(()=>{});
