import {published} from './reports.mjs';
import {snapshot} from './network.mjs';
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
const t=(a,b)=>es?b:a;
document.documentElement.lang=t('en','es');
for(const e of document.querySelectorAll('[data-es]'))if(es)e.textContent=e.dataset.es;
const $=id=>document.getElementById(id);
async function reports(){
 const out=$('usage');out.textContent=t('Checking reports…','Comprobando informes…');
 try{
  const a=await published();
  out.textContent=a.reports?[t('Reports','Informes')+' · '+a.reports,t('Verified files','Archivos verificados')+' · '+a.verified,t('MiB downloaded','MiB descargados')+' · '+(a.received/1048576).toFixed(2),t('MiB reused','MiB reutilizados')+' · '+(a.reused/1048576).toFixed(2)].join(' / '):t('No reviewed reports yet.','Todavía no hay informes revisados.');
 }catch{out.textContent=t('Reports unavailable.','Informes no disponibles.')}
}
async function update(){
 const pending=location.hostname==='127.0.0.1'?($('usage').hidden=true):reports();
 $('refresh').disabled=true;$('figures').hidden=true;
 $('status').textContent=t('Checking signed catalog and Sia…','Comprobando catálogo firmado y Sia…');
 try{
  const result=await snapshot();
  for(const [k,v] of Object.entries(result))$(k).textContent=(['bytes','pinned'].includes(k)?v/1048576:v).toLocaleString(document.documentElement.lang,{maximumFractionDigits:2});
  $('figures').hidden=false;
  $('status').textContent=t('Checked at ','Comprobado a las ')+new Date().toLocaleTimeString();
 }catch{$('status').textContent=t('Could not verify all data. Try again.','No se han podido verificar todos los datos. Reintenta.')}
 finally{await pending;$('refresh').disabled=false}
}
$('refresh').onclick=update;update();
