import {prepareSia} from './sia.mjs';
import {record,activity,reset} from './activity.mjs';
import {registerReceiver} from './store.mjs';
import {translate,spanish} from './language.mjs';
const $=id=>document.getElementById(id);
function history(){
 try{const rows=JSON.parse(localStorage.getItem('verified-summary')||'[]');if(Array.isArray(rows))return rows.slice(0,30)}catch{}
 return [];
}
const counts=document.createElement('details');
$('about').before(counts);
function render(){
 const a=activity(localStorage);
 counts.hidden=!a.verified;
 const title=document.createElement('summary'),text=document.createElement('p'),clear=document.createElement('button');
 title.textContent=spanish?'Actividad de Sia en este móvil':'Sia activity on this phone';
 text.textContent=[(spanish?'Guardados':'Saved')+' · '+a.verified,(spanish?'Descargados':'Downloaded')+' · '+a.received.toLocaleString()+' B',(spanish?'Reutilizados':'Reused')+' · '+a.reused.toLocaleString()+' B'].join('\n');
 text.style.whiteSpace='pre-line';
 clear.textContent=spanish?'Borrar contadores':'Reset counts';
 clear.onclick=()=>{reset(localStorage);render()};
 counts.replaceChildren(title,text,clear);
 const rows=history();$('recent').replaceChildren();$('empty').hidden=!!rows.length;
 $('clearRecent').hidden=!rows.length;
 $('recent').previousElementSibling.hidden=!rows.length;
 for(const x of rows){
  const p=document.createElement('p');p.textContent=x.name+' · '+x.version;$('recent').append(p);
 }
}
function show(page){
 for(const p of ['home','lib']){
  $(p+'Page').hidden=page!==p;$(p+'Tab').setAttribute('aria-selected',String(page===p));
 }
 render();window.scrollTo(0,0);
}
$('homeTab').onclick=()=>show('home');$('libTab').onclick=()=>show('lib');
$('restore').onclick=()=>{show('home');$('reload').click()};
$('clearRecent').onclick=()=>{if(confirm(translate('¿Borrar solo el historial de descargas?'))){localStorage.removeItem('verified-summary');render()}};
let finish=null,notify=null;
window.verifying=()=>{if(notify)notify(spanish?'Comprobando la copia guardada…':'Checking the saved copy…')};
window.saved=code=>{if(finish)finish(code)};
registerReceiver(async(item,base,progress,siaId)=>{
 const m=item.manifest,a=m.artifact;
 if(finish||item.transport!=='https'||item.deadline<=Date.now())throw Error('Unavailable');
 progress(translate('Descargando y verificando…'));
 try{

  const reused=siaId?await prepareSia(siaId,item,base,progress):0;
  const result=await new Promise(resolve=>{
   finish=resolve;notify=progress;
   if(!(siaId?PrivateStage.finishSia():PrivateStage.receive(a.name,a.sha256,a.bytes,item.deadline)))resolve(0);
  });
  if(result===-1)throw new DOMException('Canceled','AbortError');
  if(result===-2)throw new DOMException('Saved copy unverified','DataError');
  if(result!==1)throw Error('Save failed');
  if(siaId)try{record(localStorage,a.bytes,reused)}catch{}
  try{localStorage.setItem('verified-summary',JSON.stringify([{name:a.name,version:m.version},...history().filter(x=>x.name!==a.name)].slice(0,30)));render()}catch{}
 }finally{finish=null;notify=null}
});
$('about').textContent='Boknex 1.0.6';
