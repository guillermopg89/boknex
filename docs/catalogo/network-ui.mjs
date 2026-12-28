import {snapshot} from './network.mjs';
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
const t=(a,b)=>es?b:a;
document.documentElement.lang=t('en','es');
for(const e of document.querySelectorAll('[data-es]'))if(es)e.textContent=e.dataset.es;
const $=id=>document.getElementById(id);
async function update(){
 $('refresh').disabled=true;$('figures').hidden=true;
 $('status').textContent=t('Checking signed catalog and Sia…','Comprobando catálogo firmado y Sia…');
 try{
  const result=await snapshot();
  for(const [k,v] of Object.entries(result))$(k).textContent=(['bytes','pinned'].includes(k)?v/1048576:v).toLocaleString(document.documentElement.lang,{maximumFractionDigits:2});
  $('figures').hidden=false;
  $('status').textContent=t('Checked at ','Comprobado a las ')+new Date().toLocaleTimeString();
 }catch{$('status').textContent=t('Could not verify all data. Try again.','No se han podido verificar todos los datos. Reintenta.')}
 finally{$('refresh').disabled=false}
}
$('refresh').onclick=update;update();
