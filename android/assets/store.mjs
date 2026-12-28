import {watchCatalog,pendingUpdates,savedSequence} from './pending.mjs';
import {translate,spanish} from './language.mjs';
import {bounded,publicReleases,verifiedBytes} from './download.mjs';
import {destination,verifyListings} from './listings.mjs';
const seed={"schema":1,"revision":1,"apps":[{"id":"com.caderazo.app","name":"Caderazo","author":"GPG Digital","category":"Juegos","description":"Crea tu jugador y vive una carrera de balonmano. Elige equipo, compite y construye tu legado.","source":"play"},{"id":"guillermopg89/boknex","name":"Boknex Reader","author":"Boknex","category":"Herramientas","description":"Comprueba en el ordenador que el archivo recibido coincide con el que firmó su autor. Requiere Node.js 24.","source":"github"}]};
const key='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';
const feed='https://guillermopg89.github.io/boknex/catalogo/v2/listings.json';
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
let sources=new Map();
let refreshing=false,available=new Map(),receiver=null,downloading=false;
export function registerReceiver(cb){receiver=cb}
const base='https://guillermopg89.github.io/boknex/catalogo/';
async function loadDownloads(){
 try{
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await bounded(base+'v2/downloads.json',131072)));
  available=await publicReleases(raw,key,localStorage,data.apps);
  sources=new Map();
  try{
   const index=JSON.parse(new TextDecoder().decode(await bounded(base+'v2/sources.json',2097152)));
   if(index.schema===1&&index.entries.length<=50)for(const e of index.entries){
    const d=e.route.data,m=available.get(d.id)?.manifest;
    if(m&&m.sequence===d.sequence&&m.project===d.project&&m.artifact.sha256===d.sha256&&Date.parse(d.expiresAt)>Date.now())sources.set(d.id,d.expiresAt);
   }
  }catch{sources.clear()}

  return true;
 }catch{available=new Map();return false}
}
function attachDownload(detail,item,id){
 const m=item.manifest,a=m.artifact;
 const box=create('div',''),info=create('small','v'+m.version+' · '+(a.bytes/1024).toFixed(1)+' KiB · '+(item.transport==='sia'?'Sia':'HTTPS'));
 box.style.padding='0 14px 8px';
 const btn=create('button',translate('Descargar')),state=create('span','');state.setAttribute('role','status');state.style.fontSize='14px';
 const note=create('p',translate(m.details?.notes)||a.name);note.style.padding='0';
 const last=savedSequence(localStorage,m.project);
 if(last)btn.textContent=Number(last)<m.sequence?(spanish?'Actualizar':'Update'):translate('Descargar otra vez');
 const runDownload=async viaSia=>{
  if(downloading)return;
  if(refreshing){state.textContent=translate('Actualizando catálogo…');return}
  downloading=true;el('language').disabled=true;btn.disabled=true;state.textContent=translate('Comprobando versión…');
  try{
   if(Date.now()>=item.deadline||!Array.from(available.values()).includes(item))throw Error();
   const progress=text=>state.textContent=text;
   if(window.PrivateStage){
    if(!receiver)throw Error();
    await receiver(item,base,progress,viaSia?id:null);
   }else{
    if(item.transport!=='https')throw Error();
    progress(translate('Descargando y verificando…'));
    const data=await verifiedBytes(base,item);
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
 const direct=sources.has(id)&&Date.now()<item.deadline;
 btn.onclick=()=>runDownload(direct);
 if(direct){
  info.textContent=info.textContent.replace('HTTPS','Sia');
  const alt=create('button','');
  alt.style.cssText='background:none;color:#a3edcf;font-size:13px;width:auto';
  alt.textContent=a.name.endsWith('.apk')?(spanish?'Abrir en navegador':'Open in browser'):(spanish?'Alternativa HTTPS':'Use HTTPS instead');
  alt.onclick=()=>{if(downloading)return;if(a.name.endsWith('.apk'))PrivateStage.openListing(base+'reader-sia.html?app='+encodeURIComponent(id));else runDownload(false)};
  box.append(info,note,btn,alt,state);
 }else box.append(info,note,btn,state);
 detail.append(box);
}
function display(){
 const q=clean(el('findApp').value.trim());
 const words=q.split(/\s+/).filter(Boolean);
 const pending=refreshUpdates();
 const android=a=>a.category==='Android'||a.source==='play'||available.get(a.id)?.manifest.details?.platform==='android';
 const items=data.apps.filter(a=>(filter==='updates'&&pending.includes(a.id)||filter==='all'||filter===(android(a)?'play':a.source)||filter==='play'&&available.get(a.id)?.manifest.details?.platform==='any'||filter==='stars'&&favorites.has(a.id))&&words.every(word=>clean([a.name,a.author,a.category,translate(a.category),a.description,translate(a.description)].join(' ')).includes(word)));
 el('apps').replaceChildren();el('heading').textContent=filter==='updates'?translate('Actualizaciones'):filter==='stars'?translate('Favoritas'):q?translate('Resultados'):translate('Aplicaciones');
 el('count').textContent=items.length+' '+(items.length===1?translate('ficha'):translate('fichas'));
 el('appInfo').textContent=items.length?'':filter==='updates'&&!q?translate('No quedan actualizaciones pendientes.'):filter==='stars'&&!q?translate('Abre una ficha y toca la estrella para guardarla.'):translate('No se han encontrado aplicaciones.');
 if(!items.length&&(q||filter!=='all')){
  const reset=create('button',document.documentElement.lang.startsWith('es')?'Ver todas las apps':'Show all apps');
  reset.type='button';reset.style.cssText='display:block;margin:12px auto;min-height:44px';
  reset.onclick=()=>{el('findApp').value='';opened='';document.querySelector('[data-filter=all]').click();el('findApp').focus()};
  el('appInfo').append(reset);
 }
 for(const a of items){
  const item=available.get(a.id);const card=create('article',''),detail=create('details',''),summary=create('summary',''),name=create('span',a.name),play=a.source==='play';
  const icon=create('i',a.id==='com.caderazo.app'?'◉':a.name[0].toUpperCase());icon.className='glyph'+(play?' sport':'');icon.setAttribute('aria-hidden','true');
  if(item){const version=create('small','v'+item.manifest.version+' · '+(item.manifest.artifact.bytes/1048576>=1?(item.manifest.artifact.bytes/1048576).toFixed(1)+' MiB':Math.ceil(item.manifest.artifact.bytes/1024)+' KiB'));version.style.color='#87e3bf';name.append(version)}
  if(play&&window.PrivateStage?.localVersion){
   const version=PrivateStage.localVersion(a.id);
   if(version)name.append(create('small',(spanish?'Instalada · ':'Installed · ')+version));
  }
  name.append(create('small',a.author+' · '+(android(a)?'Android':item?.manifest.details?.platform==='any'?translate('Web · Descargar'):translate('Ordenador'))));
  if(pending.includes(a.id)){
   const tag=create('small',translate('Actualización disponible'));
   tag.className='updateLabel';tag.style.color='#87e3bf';name.append(tag);
  }
  detail.name='catalog-app';summary.dataset.app=a.id;summary.append(icon,name);detail.open=a.id===opened||!!q&&items.length===1;
  detail.ontoggle=()=>{if(detail.open)opened=a.id;else if(opened===a.id)opened=''};
  const controls=create('div',''),btn=create('button',play?translate('Ver en Google Play ↗'):translate(a.category==='Android'?'Ver proyecto en GitHub ↗':'Ver código en GitHub ↗')),star=create('button',favorites.has(a.id)?'★':'☆');
  if(a.id==='guillermopg89/boknex'&&['11f2f39ed5848b81d737c8a23fe8af11cd8ccdfba2d558aa5e098f2f38de94c8','439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e'].includes(item?.manifest.artifact.sha256)){
   btn.textContent=translate('Abrir Reader ↗');btn.onclick=()=>openURL(base+'files/'+item.manifest.artifact.sha256+'/'+(item.manifest.artifact.sha256==='439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e'?'Boknex-Reader-1.0.2.html':'Boknex-Reader-1.0.1.html'));
  }else btn.onclick=()=>visit(a);
  star.className='star';star.setAttribute('aria-label',favorites.has(a.id)?translate('Quitar de favoritas'):translate('Añadir a favoritas'));star.setAttribute('aria-pressed',String(favorites.has(a.id)));
  star.onclick=()=>{if(favorites.has(a.id))favorites.delete(a.id);else favorites.add(a.id);try{localStorage.setItem('favorites-v1',JSON.stringify([...favorites]))}catch{}opened=a.id;display()};
  controls.className='links';controls.append(btn,star);
  detail.append(summary);if(item){attachDownload(detail,item,a.id)}else detail.append(create('p',translate(a.description)));detail.append(controls);card.append(detail);el('apps').append(card);
 }
}
async function refresh(quiet=false){
 const previous=available,priorData=data,priorSources=sources;
 if(downloading||refreshing)return;
 refreshing=true;el('reload').disabled=true;el('fresh').textContent=translate('Actualizando catálogo…');
 if(quiet!==true){available=new Map();display();}
 try{
  const raw=await bounded(feed,131072);
  const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);
  data=await verifyListings(JSON.parse(text),key,data);
  try{localStorage.setItem('public-list-v2',text)}catch{}
  const ok=await loadDownloads();
  el('fresh').textContent=ok?translate('Catálogo actualizado'):translate('Descargas sin verificar. Vuelve a intentarlo.');
 }catch{
  available=new Map();el('fresh').textContent=translate('Mostrando el catálogo guardado');
 }finally{
  refreshing=false;
  const same=JSON.stringify([...sources])===JSON.stringify([...priorSources])&&quiet===true&&!el('apps').querySelector('[role=status]:not(:empty)')&&!Array.from(available.values()).some(x=>x.deadline<=Date.now())&&data.revision===priorData.revision&&JSON.stringify([...previous])===JSON.stringify([...available]);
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
for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;for(const btn of document.querySelectorAll('[data-filter]'))btn.setAttribute('aria-pressed',String(btn===b));display()};
display();el('reload').disabled=true;
(async()=>{
 try{const saved=localStorage.getItem('public-list-v2');if(saved){data=await verifyListings(JSON.parse(saved),key,seed);display()}}catch{}
 el('reload').onclick=()=>refresh();await refresh();
 window.addEventListener('storage',e=>{if(e.key?.startsWith('saved-release:')&&!downloading&&!refreshing)display()});
 watchCatalog({page:document,events:window,busy:()=>downloading||refreshing,refresh:()=>refresh(true)});
})();