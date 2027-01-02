import {compareVersions} from './estimate.mjs';
import {binaryDeltaLimit} from './binary-delta.mjs';
const $=id=>document.getElementById(id);
const old=$('oldFile'),next=$('newFile'),button=$('compare'),output=$('result');
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
let state='idle',result=null;
const tr=(a,b)=>es?b:a;
const valid=f=>f&&f.size>0&&f.size<=binaryDeltaLimit;
function paint(){
 document.documentElement.lang=es?'es':'en';
 for(const el of document.querySelectorAll('[data-i]'))el.textContent=el.dataset.i.split('|')[+es];
 $('lang').textContent=tr('Español','English');
 const busy=state==='running';old.disabled=next.disabled=busy;
 button.disabled=busy||!valid(old.files[0])||!valid(next.files[0]);
 output.replaceChildren();output.dataset.state=state;
 if(state==='idle')return;
 if(state==='running'){output.textContent=tr('Comparing locally…','Comparando en local…');return}
 if(state==='invalid'){output.textContent=tr('Choose two non-empty files, up to 32 MiB each.','Elige dos archivos no vacíos, de hasta 32 MiB cada uno.');return}
 if(state==='error'){output.textContent=tr('Could not compare these files. Choose them again.','No se pudieron comparar estos archivos. Vuelve a elegirlos.');return}
 const heading=document.createElement('strong');output.append(heading);
 if(result.mode==='identical'){heading.textContent=tr('Identical files','Archivos idénticos');const p=document.createElement('p');p.textContent=tr('No new update needed.','No hace falta una actualización.');output.append(p);return}
 const size=n=>new Intl.NumberFormat(es?'es':'en',{maximumFractionDigits:2}).format(n/1024)+' KiB';
 const pct=new Intl.NumberFormat(es?'es':'en',{style:'percent',maximumFractionDigits:1}).format(result.savedBytes/result.fullBytes);
 heading.textContent=result.mode==='delta'?tr(pct+' less payload',pct+' menos datos'):tr('Full file recommended','Se recomienda el archivo completo');
 const detail=document.createElement('p');
 detail.textContent=tr('Full: ','Completo: ')+size(result.fullBytes)+tr(' · Download: ',' · Descarga: ')+size(result.transferBytes);
 output.append(detail);
 if(result.mode==='delta'){const note=document.createElement('p');note.textContent=tr('Only if the recipient has the exact previous version and a valid signed update.','Solo si el destinatario tiene la versión anterior exacta y una actualización firmada válida.');output.append(note)}
}
for(const input of [old,next])input.addEventListener('change',()=>{
 if(state==='running')return;
 result=null;state=[old.files[0],next.files[0]].some(f=>f&&!valid(f))?'invalid':'idle';paint();
});
$('lang').addEventListener('click',()=>{es=!es;paint()});
button.addEventListener('click',async()=>{
 if(state==='running'||!valid(old.files[0])||!valid(next.files[0]))return;
 state='running';result=null;paint();
 try{result=await compareVersions(old.files[0],next.files[0]);state='done'}
 catch{state='error'}
 finally{old.value=next.value='';paint()}
});
paint();
