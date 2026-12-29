import {showFollowing} from './following.mjs';
import {offlineButton} from './offline.mjs';
import {siaIndex} from './sia-index.mjs';
import {sources,matchesSource} from './sources.mjs';
let routes=new Map();
import {watchCatalog,pendingUpdates,savedSequence} from './pending.js';
import {translate,spanish} from './language.js';
import {bounded,publicReleases,verifiedBytes} from './download.js';
import {destination,verifyListings} from './listings.js';
const seed={"schema":1,"revision":1,"apps":[{"id":"com.caderazo.app","name":"Caderazo","author":"GPG Digital","category":"Juegos","description":"Crea tu jugador y vive una carrera de balonmano. Elige equipo, compite y construye tu legado.","source":"play"},{"id":"guillermopg89/boknex","name":"Boknex Reader","author":"Boknex","category":"Herramientas","description":"Comprueba en el ordenador que el archivo recibido coincide con el que firmó su autor. Requiere Node.js 24.","source":"github"}]};
const key='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';

const el=id=>document.getElementById(id);
let data=seed,filter='all',opened='',favorites=new Set();
try{favorites=new Set(JSON.parse(localStorage.getItem('favorites-v1')||'[]'))}catch{}
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function visit(a){
 openURL(destination(a));
}
function openURL(url){
 if(window.PrivateStage){
  if(!PrivateStage.openListing(url))el('appInfo').textContent=translate('No hay una aplicación para abrir este destino.');
 }else location.assign(url);
}
const create=(name,text)=>{const e=document.createElement(name);e.textContent=text;return e};
let refreshing=false,available=new Map(),receiver=null,downloading=false;
export function registerReceiver(cb){receiver=cb}
const base='https://guillermopg89.github.io/boknex/catalogo/';
async function loadDownloads(bundle){
 try{
  const raw=bundle.downloads;
  available=await publicReleases(raw,key,localStorage,data.apps);
  routes=new Map(bundle.sources.entries.map(e=>[e.route.data.id,e]));

  return true;
 }catch{available=new Map();return false}
}
async function catalogTransfer(id,manifest,progress){
 const [{resolveCurrent},{transfer},{browserBlocks},{loadSia},{record},bundle]=await Promise.all([
  import('./reader-route.mjs'),import('./transfer.mjs'),import('./blocks.mjs'),import('../portal/sdk.mjs'),import('./activity.mjs'),siaIndex()
 ]);
 const source=bundle.sources.entries.find(e=>e.route.data.id===id);
 if(!source)throw Error('Missing source');
 const reader=await resolveCurrent({...bundle,route:source.route},localStorage,Date.now(),id);
 if(reader.project!==manifest.project||reader.sequence!==manifest.sequence||reader.artifact.sha256!==manifest.artifact.sha256)throw Error('Changed release');
 const cache=await browserBlocks().catch(()=>null);
 const result=await transfer(reader,source.blocks,{load:loadSia,cache,report:done=>progress(Math.floor(done*100/reader.artifact.bytes)+'%')});
 if(Date.now()>=reader.deadline)throw Error('Expired');
 try{record(localStorage,result.bytes.length,result.reused)}catch{}
 return result.bytes;
}
function attachDownload(detail,item,id){
 const viaSia=!window.PrivateStage&&matchesSource(routes.get(id),item);
 const m=item.manifest,a=m.artifact;
 const box=create('div',''),info=create('small','v'+m.version+' · '+(a.bytes/1024).toFixed(1)+' KiB · '+(item.transport==='sia'?'Sia':'HTTPS'));
 box.style.padding='0 14px 8px';
 const btn=create('button',translate('Descargar')),state=create('span','');state.setAttribute('role','status');state.style.fontSize='14px';
 const note=create('p',a.sha256==='3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee'?(spanish?'Android 8+ · ARM64. Versión pública anterior. Conserva tu versión si es más reciente.':'Android 8+ · ARM64. Public archive. Keep your newer version if installed.'):translate(m.details?.notes)||a.name);note.style.padding='0';
 const last=savedSequence(localStorage,m.project);
 if(last)btn.textContent=Number(last)<m.sequence?(spanish?'Actualizar':'Update'):translate('Descargar otra vez');
 btn.onclick=async()=>{
  if(downloading)return;
  if(refreshing){state.textContent=translate('Actualizando catálogo…');return}
  downloading=true;el('language').disabled=true;btn.disabled=true;state.textContent=translate('Comprobando versión…');
  try{
   if(Date.now()>=item.deadline||!Array.from(available.values()).includes(item))throw Error();
   const progress=text=>state.textContent=text;
   if(window.PrivateStage){
    if(!receiver)throw Error();
    await receiver(item,base,progress);
   }else{
    if(!viaSia&&item.transport!=='https')throw Error();
    progress(translate('Descargando y verificando…'));
    const data=viaSia?await catalogTransfer(id,m,progress):await verifiedBytes(base,item);
    const link=document.createElement('a');link.download=a.name;
    link.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   }
   state.textContent=window.PrivateStage?translate('Archivo verificado y guardado.'):translate('Archivo verificado. Revisa las descargas del navegador.');
   try{localStorage.setItem('saved-release:'+m.project,String(m.sequence))}catch{}
   btn.textContent=translate('Descargar otra vez');
   const remaining=refreshUpdates();
   if(filter==='updates'&&!remaining.length){
    filter='all';document.querySelector('[data-filter=all]').setAttribute('aria-pressed','true');
    opened=detail.querySelector('summary').dataset.app;
    display();
    const active=Array.from(el('apps').querySelectorAll('details')).find(d=>d.open);
    const status=active?.querySelector('[role=status]');if(status)status.textContent=state.textContent;
   }
   const tag=detail.querySelector('.updateLabel');if(tag)tag.remove();
  }catch(e){state.textContent=e.name==='AbortError'?translate('Guardado cancelado.'):translate('No se pudo completar. Actualiza el catálogo y comprueba la conexión.')}
  finally{downloading=false;el('language').disabled=false;btn.disabled=false}
 };
 if(a.sha256==='3dd39fa1795a49826b1d7d95215fd50d6e9fcd47bd948ea255ccf459ad6647ee'){
  const source=create('a',spanish?'Código y licencias':'Sources and licenses');
  source.href='https://github.com/guillermopg89/bobak-pro-releases/releases/tag/v1.0.22';source.rel='noreferrer';source.style.color='#a3edcf';
  note.append(' ',source);
 }
 box.append(info,note,btn,state);
 if(viaSia){
  info.textContent=info.textContent.replace('HTTPS','Sia');
  const more=create('a',spanish?'Detalles':'Details');
  more.href='./reader-sia.html?app='+encodeURIComponent(id);
  more.style.cssText='color:#a3edcf;margin-left:10px';
  info.append(more);
 }else if(matchesSource(routes.get(id),item))info.textContent=info.textContent.replace('HTTPS','Sia');
 detail.append(box);
}
function artwork(a){
 const icon=create('i','');icon.className='glyph';icon.setAttribute('aria-hidden','true');
 const type=a.id==='com.caderazo.app'?'sport':a.id==='guillermopg89/boknex'?'reader':a.name==='Bobak Pro'?'video':'';
 if(!type){icon.textContent=a.name[0].toUpperCase();return icon}
 icon.classList.add(type);
 const paths={
 sport:'<circle cx="18" cy="18" r="14"/><path d="M18 11l7 5-3 8h-8l-3-8zM18 11V5M25 16l6-2M22 24l4 5M14 24l-4 5M11 16l-6-2"/>' ,
 reader:'<path d="M10 5h11l6 6v19H10a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"/><path d="M20 6v7h6M13 21l3 3 6-7"/>',
 video:'<rect x="4" y="7" width="28" height="21" rx="6"/><path fill="white" stroke="none" d="M15 12l9 5.5-9 5.5Z"/>'
 };
 icon.innerHTML='<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">'+paths[type]+'</svg>';
 return icon;
}
function display(){
 const q=clean(el('findApp').value.trim());
 const words=q.split(/\s+/).filter(Boolean);
 const pending=refreshUpdates();
 const android=a=>a.category==='Android'||a.source==='play'||available.get(a.id)?.manifest.details?.platform==='android';
 const mine=filter==='mine';
 const downloaded=a=>{const m=available.get(a.id)?.manifest;return !!m&&!!savedSequence(localStorage,m.project)};
 el('following').hidden=!mine;
 document.querySelector('.filters').hidden=mine;
 const items=data.apps.filter(a=>(mine&&(favorites.has(a.id)||downloaded(a))||filter==='updates'&&pending.includes(a.id)||filter==='all'||filter===(android(a)?'play':a.source)||filter==='play'&&available.get(a.id)?.manifest.details?.platform==='any'||filter==='stars'&&favorites.has(a.id))&&words.every(word=>clean([a.name,a.author,a.category,translate(a.category),a.description,translate(a.description)].join(' ')).includes(word)));
 if(mine){const priority=a=>pending.includes(a.id)?0:downloaded(a)?1:2;items.sort((a,b)=>priority(a)-priority(b))}
 el('apps').replaceChildren();el('heading').textContent=mine?(spanish?'Favoritas y descargas':'Favorites & downloads'):filter==='updates'?translate('Actualizaciones'):filter==='stars'?translate('Favoritas'):q?translate('Resultados'):translate('Aplicaciones');
 el('count').textContent=items.length+' '+(items.length===1?translate('ficha'):translate('fichas'));
 el('appInfo').textContent=items.length?'':mine&&!q?(spanish?'Toca ☆ para guardar una app.':'Tap ☆ to save an app.'):filter==='updates'&&!q?translate('No quedan actualizaciones pendientes.'):filter==='stars'&&!q?translate('Abre una ficha y toca la estrella para guardarla.'):translate('No se han encontrado aplicaciones.');
 if(!items.length&&(q||filter!=='all')){
  const reset=create('button',document.documentElement.lang.startsWith('es')?'Ver todas las apps':'Show all apps');
  reset.type='button';reset.style.cssText='display:block;margin:12px auto;min-height:44px';
  reset.onclick=()=>{el('findApp').value='';opened='';document.querySelector('[data-filter=all]').click();el('findApp').focus()};
  el('appInfo').append(reset);
 }
 for(const a of items){
  const item=available.get(a.id);const card=create('article',''),detail=create('details',''),summary=create('summary',''),name=create('span',a.name),play=a.source==='play';
  const icon=artwork(a);
  if(item){const version=create('small','v'+item.manifest.version+' · '+(item.manifest.artifact.bytes/1048576>=1?(item.manifest.artifact.bytes/1048576).toFixed(1)+' MiB':Math.ceil(item.manifest.artifact.bytes/1024)+' KiB'));version.style.color='#87e3bf';name.append(version)}
  name.append(create('small',a.author+' · '+(android(a)?'Android':item?.manifest.details?.platform==='any'?translate('Web · Descargar'):translate('Ordenador'))));
  if(mine&&downloaded(a))name.append(create('small',spanish?'Descargada':'Downloaded'));
  if(pending.includes(a.id)){
   const tag=create('small',translate('Actualización disponible'));
   tag.className='updateLabel';tag.style.color='#87e3bf';name.append(tag);
  }
  summary.dataset.app=a.id;summary.append(icon,name);detail.open=a.id===opened||!!q&&items.length===1;
  detail.ontoggle=()=>{if(detail.open)opened=a.id;else if(opened===a.id)opened=''};
  const controls=create('div',''),btn=create('button',play?translate('Ver en Google Play ↗'):translate(a.category==='Android'?'Ver proyecto en GitHub ↗':'Ver código en GitHub ↗')),star=create('button',favorites.has(a.id)?'★':'☆');
  if(a.id==='guillermopg89/boknex'&&['11f2f39ed5848b81d737c8a23fe8af11cd8ccdfba2d558aa5e098f2f38de94c8','439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e'].includes(item?.manifest.artifact.sha256)){
   btn.textContent=translate('Abrir Reader ↗');btn.onclick=()=>openURL(base+'files/'+item.manifest.artifact.sha256+'/'+(item.manifest.artifact.sha256==='439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e'?'Boknex-Reader-1.0.2.html':'Boknex-Reader-1.0.1.html'));
  }else btn.onclick=()=>visit(a);
  star.className='star';star.setAttribute('aria-label',favorites.has(a.id)?translate('Quitar de favoritas'):translate('Añadir a favoritas'));star.setAttribute('aria-pressed',String(favorites.has(a.id)));
  star.onclick=()=>{if(favorites.has(a.id))favorites.delete(a.id);else favorites.add(a.id);try{localStorage.setItem('favorites-v1',JSON.stringify([...favorites]))}catch{}display()};
  controls.className='links';controls.append(btn);
  detail.append(summary);if(item){attachDownload(detail,item,a.id)}else detail.append(create('p',translate(a.description)));detail.append(controls);card.append(detail,star);el('apps').append(card);
 }
}
async function refresh(quiet=false){
 const previous=available,priorData=data,priorRoutes=routes;
 if(downloading||refreshing)return;
 refreshing=true;el('reload').disabled=true;el('fresh').textContent=translate('Actualizando catálogo…');
 if(quiet!==true){available=new Map();display();}
 try{
  const bundle=await siaIndex();
  const text=JSON.stringify(bundle.listings);
  data=await verifyListings(JSON.parse(text),key,data);
  try{localStorage.setItem('public-list-v2',text)}catch{}
  const ok=await loadDownloads(bundle);
  if(ok)offlineButton(bundle,spanish);
  el('fresh').textContent=bundle.offline?translate('Mostrando el catálogo guardado'):ok?translate('Catálogo actualizado'):translate('Descargas sin verificar. Vuelve a intentarlo.');
 }catch{
  available=new Map();el('fresh').textContent=translate('Mostrando el catálogo guardado');
 }finally{
  refreshing=false;
  const same=JSON.stringify([...routes])===JSON.stringify([...priorRoutes])&&quiet===true&&!el('apps').querySelector('[role=status]:not(:empty)')&&!Array.from(available.values()).some(x=>x.deadline<=Date.now())&&data.revision===priorData.revision&&JSON.stringify([...previous])===JSON.stringify([...available]);
  if(same){available=previous;refreshUpdates()}else display();
  el('reload').disabled=false;
 }
}
function refreshUpdates(){
 const ids=pendingUpdates(data.apps,available,localStorage);
 const b=el('pendingUpdates');
 b.hidden=!ids.length;
 b.textContent=ids.length+' '+translate(ids.length===1?'actualización disponible':'actualizaciones disponibles')+' →';
 return ids;
}
el('pendingUpdates').onclick=()=>{
 if(downloading)return;
 const ids=refreshUpdates();
 if(!ids.length)return;
 el('findApp').value='';filter='updates';opened=ids[0];
 for(const btn of document.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed','false');
 display();el('heading').scrollIntoView({block:'nearest'});
};
el('findApp').oninput=()=>{if(filter==='updates'){filter='all';document.querySelector('[data-filter=all]').setAttribute('aria-pressed','true')}display()};
for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{if(filter==='mine'||b.dataset.filter==='mine'||b.dataset.filter==='all'){el('findApp').value='';opened=''}
 filter=filter===b.dataset.filter&&b.closest('.filters')?'all':b.dataset.filter;for(const btn of document.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',String(btn.dataset.filter===filter||btn.dataset.filter==='all'&&filter!=='mine'));display()};
window.addEventListener('pageshow',()=>{if(filter==='mine')display()});
showFollowing(spanish);display();el('reload').disabled=true;
(async()=>{
 try{const saved=localStorage.getItem('public-list-v2');if(saved){data=await verifyListings(JSON.parse(saved),key,seed);display()}}catch{}
 el('reload').onclick=()=>refresh();await refresh();
 window.addEventListener('storage',e=>{if(e.key?.startsWith('saved-release:')&&!downloading&&!refreshing)display()});
 watchCatalog({page:document,events:window,busy:()=>downloading||refreshing,refresh:()=>refresh(true)});
})();