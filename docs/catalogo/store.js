import {destination,verifyListings} from './listings.js';
const seed={"schema":1,"revision":1,"apps":[{"id":"com.caderazo.app","name":"Caderazo","author":"GPG Digital","category":"Juegos","description":"Crea tu jugador y vive una carrera de balonmano. Elige equipo, compite y construye tu legado.","source":"play"},{"id":"guillermopg89/boknex","name":"Boknex Reader","author":"Boknex","category":"Herramientas","description":"Comprueba en el ordenador que el archivo recibido coincide con el que firmó su autor. Requiere Node.js 24.","source":"github"}]};
const key='MCowBQYDK2VwAyEAqmcbTHC+magG55CxjVg/A7nNV6mFP1ov1+oKbOGZnzI=';
const feed='https://guillermopg89.github.io/boknex/catalogo/listings.json';
const el=id=>document.getElementById(id);
let data=seed,filter='all',opened='',favorites=new Set();
try{favorites=new Set(JSON.parse(localStorage.getItem('favorites-v1')||'[]'))}catch{}
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function visit(a){
 const url=destination(a);
 if(window.PrivateStage){
  if(!PrivateStage.openListing(url))el('appInfo').textContent='No hay una aplicación para abrir este destino.';
 }else location.assign(url);
}
const create=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e};
function display(){
 const q=clean(el('findApp').value.trim());
 const items=data.apps.filter(a=>(filter==='all'||filter===a.source||filter==='stars'&&favorites.has(a.id))&&clean([a.name,a.author,a.category].join(' ')).includes(q));
 const featured=items.find(a=>a.id==='com.caderazo.app'&&a.source==='play'&&a.name==='Caderazo');
 el('featured').hidden=!featured||!!q||filter!=='all';
 el('featureLink').onclick=featured?()=>visit(featured):null;
 el('apps').replaceChildren();el('heading').textContent=filter==='stars'?'Favoritas':q?'Resultados':'Aplicaciones';
 el('count').textContent=items.length+' '+(items.length===1?'ficha':'fichas');
 el('appInfo').textContent=items.length?'':filter==='stars'&&!q?'Abre una ficha y toca la estrella para guardarla.':'No se han encontrado aplicaciones.';
 for(const a of items){
  const card=create('article',''),detail=create('details',''),summary=create('summary',''),name=create('span',a.name),play=a.source==='play';
  const icon=create('i',a.id==='com.caderazo.app'?'◉':a.name[0].toUpperCase());icon.className='glyph'+(play?' sport':'');icon.setAttribute('aria-hidden','true');
  name.append(create('small',a.author+' · '+(play?'Android':'Ordenador')));
  summary.append(icon,name);detail.open=a.id===opened;
  detail.ontoggle=()=>{if(detail.open)opened=a.id;else if(opened===a.id)opened=''};
  const controls=create('div',''),btn=create('button',play?'Ver en Google Play ↗':'Ver código en GitHub ↗'),star=create('button',favorites.has(a.id)?'★':'☆');
  btn.onclick=()=>visit(a);star.className='star';star.setAttribute('aria-label',favorites.has(a.id)?'Quitar de favoritas':'Añadir a favoritas');star.setAttribute('aria-pressed',String(favorites.has(a.id)));
  star.onclick=()=>{if(favorites.has(a.id))favorites.delete(a.id);else favorites.add(a.id);try{localStorage.setItem('favorites-v1',JSON.stringify([...favorites]))}catch{}opened=a.id;display()};
  controls.className='links';controls.append(btn,star);
  detail.append(summary,create('p',a.description),controls);card.append(detail);el('apps').append(card);
 }
}
async function refresh(){
 el('reload').disabled=true;el('fresh').textContent='Actualizando catálogo…';
 try{
  const response=await fetch(feed,{redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!response.ok||Number(response.headers.get('Content-Length'))>131072)throw Error();
  const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>131072){await reader.cancel();throw Error()}text+=decoder.decode(value,{stream:true})}
  const current=await verifyListings(JSON.parse(text+decoder.decode()),key,data);
  if(current.revision!==data.revision){data=current;display()}
  try{localStorage.setItem('public-list-v1',text)}catch{}
  el('fresh').textContent='Catálogo actualizado';
 }catch{el('fresh').textContent='Mostrando el catálogo guardado'}
 finally{el('reload').disabled=false}
}
el('findApp').oninput=display;
for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;for(const btn of document.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',String(btn===b));display()};
display();el('reload').disabled=true;
(async()=>{
 try{const saved=localStorage.getItem('public-list-v1');if(saved){data=await verifyListings(JSON.parse(saved),key,seed);display()}}catch{}
 el('reload').onclick=refresh;await refresh();
})();