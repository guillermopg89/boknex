import {readSnapshot} from './sia-index.mjs';
import {resolveCurrent} from './reader-route.mjs';
import {transfer} from './transfer.mjs';
import {loadSia} from '../portal/sdk.mjs';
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
  const {listings,downloads,sources}=await readSnapshot(loadSia,{getItem:()=>null,setItem:()=>{}});
  const id='guillermopg89/boknex';
  const {route,blocks}=sources.entries.find(e=>e.route.data.id===id);
  const reader=await resolveCurrent({listings,downloads,route},localStorage,Date.now(),id);
  $('catalog').textContent='v'+listings.data.revision+' ✓';
  if(reader.artifact.bytes>8388608)throw Error('Demo limit');
  const map=new Map(),cache={get:async k=>map.get(k),put:async(k,v)=>map.set(k,v)};
  const first=await transfer(reader,blocks,{cache,load:loadSia});
  $('bytes').textContent=first.bytes.length.toLocaleString(es?'es-ES':'en-US')+' B ✓';
  const second=await transfer(reader,blocks,{cache,load:()=>{throw Error('Unexpected request')}});
  if(second.reused!==first.bytes.length)throw Error('Incomplete reuse');
  $('reuse').textContent='100%';
  $('run').classList.add('again');
  report='Boknex Reader · Sia demo · '+first.bytes.length+' bytes verified · 100% reused on repeat · sample only';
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
