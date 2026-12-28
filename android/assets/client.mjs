import {registerReceiver} from './store.mjs';
import {translate,spanish} from './language.mjs';
const $=id=>document.getElementById(id);
function history(){
 try{const rows=JSON.parse(localStorage.getItem('verified-summary')||'[]');if(Array.isArray(rows))return rows.slice(0,30)}catch{}
 return [];
}
function render(){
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
registerReceiver(async(item,base,progress)=>{
 const m=item.manifest,a=m.artifact;
 if(finish||item.transport!=='https'||item.deadline<=Date.now())throw Error('Unavailable');
 progress(translate('Descargando y verificando…'));
 try{

  const result=await new Promise(resolve=>{
   finish=resolve;notify=progress;
   if(!(PrivateStage.receive(a.name,a.sha256,a.bytes,item.deadline)))resolve(0);
  });
  if(result===-1)throw new DOMException('Canceled','AbortError');
  if(result===-2)throw new DOMException('Saved copy unverified','DataError');
  if(result!==1)throw Error('Save failed');
  try{localStorage.setItem('verified-summary',JSON.stringify([{name:a.name,version:m.version},...history().filter(x=>x.name!==a.name)].slice(0,30)));render()}catch{}
 }finally{finish=null;notify=null}
});
$('about').textContent='Boknex 1.0.5';
