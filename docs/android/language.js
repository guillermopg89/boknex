let es=false;
try{es=localStorage.getItem('boknex-language')==='es'}catch{}
const lang=document.getElementById('lang');
const elements=[...document.querySelectorAll('[data-es]')];
const english=elements.map(e=>e.textContent);
function render(){
 document.documentElement.lang=es?'es':'en';
 elements.forEach((e,i)=>e.textContent=es?e.dataset.es:english[i]);
 lang.textContent=es?'English':'Español';
}
lang.onclick=()=>{es=!es;render();try{localStorage.setItem('boknex-language',es?'es':'en')}catch{}};
render();
