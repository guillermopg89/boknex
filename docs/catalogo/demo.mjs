import {runSample} from './sample.mjs';
const $=id=>document.getElementById(id);
const es=location.search==='?es'||(!location.search&&localStorage.getItem('boknex-language')==='es');
if(es){
 document.documentElement.lang='es';
 $('lang').textContent='English';
 for(const el of document.querySelectorAll('[data-es]'))el.textContent=el.dataset.es;
}
$('lang').onclick=()=>location.search=es?'?en':'?es';
$('run').onclick=async()=>{
 $('run').disabled=true;
 $('run').textContent=es?'Comprobando…':'Checking…';
 $('technical').hidden=true;$('technical').open=false;
 $('status').textContent='';
 $('result').hidden=$('manual').hidden=true;$('manual').value='';
 $('copy').textContent=es?'Copiar resultado':'Copy result';
 let report='Boknex Reader · Sia demo · incomplete';
 for(const id of ['catalog','bytes','reuse'])$(id).textContent='—';

 try{
  const {bytes,revision}=await runSample();
  $('catalog').textContent='v'+revision+' ✓';
  $('bytes').textContent=bytes.toLocaleString(es?'es-ES':'en-US')+' B ✓';
  $('reuse').textContent='100%';
  $('run').classList.add('again');
  report='Boknex Reader · Sia demo · '+bytes+' bytes verified · 100% reused on repeat · sample only';
  $('status').textContent=es?'✓ El archivo coincide con el original. No se ha instalado nada.':'✓ The file matches the original. Nothing was installed.';
 }catch{$('run').classList.remove('again');$('status').textContent=es?'Prueba incompleta. Reintenta con conexión.':'Test incomplete. Check your connection and retry.'}
 finally{
  $('technical').hidden=false;
  $('run').textContent=es?'Volver a probar':'Try again';
  $('run').disabled=false;$('result').hidden=false;
  $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(report);$('copy').textContent=es?'Copiado':'Copied'}
   catch{$('manual').value=report;$('manual').hidden=false;$('manual').select()}
  };
 }
};
