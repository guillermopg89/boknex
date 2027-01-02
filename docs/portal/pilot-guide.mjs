const $=id=>document.getElementById(id);
let es=false;try{es=localStorage.getItem('boknex-language')==='es'}catch{}
function render(){
 document.documentElement.lang=es?'es':'en';
 for(const el of document.querySelectorAll('[data-i]'))el.textContent=el.dataset.i.split('|')[+es];
 $('lang').textContent=es?'English':'Español';
 $('lang').setAttribute('aria-label',es?'Switch to English':'Cambiar a español');
 const count=Number($('v1').checked)+Number($('v2').checked);
 $('progress').textContent=es?count+' de 2 marcadas como completas':count+' of 2 marked complete';
}
$('lang').addEventListener('click',()=>{es=!es;try{localStorage.setItem('boknex-language',es?'es':'en')}catch{}render()});
for(const id of ['v1','v2'])$(id).addEventListener('change',render);
$('reset').addEventListener('click',()=>{$('v1').checked=$('v2').checked=false;render()});
render();