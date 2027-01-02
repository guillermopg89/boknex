import {runPilotDemo} from './pilot-demo.mjs';
const $=id=>document.getElementById(id);
let localState='idle',localResult=null;
function paintDemo(){
 const out=$('localDemoResult');out.replaceChildren();out.dataset.state=localState;
 if(localState==='running'){out.textContent=es?'Verificando dos versiones…':'Verifying two releases…';return}
 if(localState==='error'){out.textContent=es?'La prueba no pudo completarse. Usa un navegador actualizado y vuelve a intentarlo.':'Demo could not complete. Try again in a current browser.';return}
 if(localState!=='done')return;
 const row=document.createElement('p');row.className='budget';row.textContent=(es?'2 firmas verificadas · parche alterado rechazado':'2 signatures verified · altered patch rejected');out.append(row);
 const data=document.createElement('p'),fmt=n=>new Intl.NumberFormat(es?'es':'en',{maximumFractionDigits:1}).format(n/1024)+' KiB';const percent=new Intl.NumberFormat(es?'es':'en',{style:'percent',maximumFractionDigits:1}).format(localResult.savedBytes/localResult.fullBytes);
 data.textContent=(es?'Archivo completo: ':'Full file: ')+fmt(localResult.fullBytes)+(es?' · Parche: ':' · Patch: ')+fmt(localResult.patchBytes)+(es?' · Ahorro de datos de ejemplo: ':' · Sample payload savings: ')+percent;out.append(data);
}
$('runLocalDemo').addEventListener('click',async()=>{
 if(localState==='running')return;localState='running';localResult=null;$('runLocalDemo').disabled=true;paintDemo();
 try{localResult=await runPilotDemo();localState='done'}catch{localState='error'}finally{$('runLocalDemo').disabled=false;paintDemo()}
});
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
function render(){
 document.documentElement.lang=es?'es':'en';
 for(const el of document.querySelectorAll('[data-i]'))el.textContent=el.dataset.i.split('|')[+es];
 $('lang').textContent=es?'English':'Español';
 $('lang').setAttribute('aria-label',es?'Switch to English':'Cambiar a español');
 const count=Number($('v1').checked)+Number($('v2').checked);
 $('progress').textContent=es?count+' de 2 marcadas como completas':count+' of 2 marked complete';
 paintDemo();
}
$('lang').addEventListener('click',()=>{es=!es;try{localStorage.setItem('boknex-language',es?'es':'en')}catch{}render()});
for(const id of ['v1','v2'])$(id).addEventListener('change',render);
$('reset').addEventListener('click',()=>{$('v1').checked=$('v2').checked=false;render()});
render();