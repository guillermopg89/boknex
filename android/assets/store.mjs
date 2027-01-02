import {renderGallery} from './gallery.mjs';
import {beta,betaPackage,withBeta,betaUpdateAvailable} from './beta.mjs';
import {discover,topic} from './discover.mjs';
import {betaReleasePin,formatReleaseSize,recordReleaseReceipt,renderReleaseHistory} from './release-info.mjs';
import {demoId,setupTest} from './reader-route.mjs';
setupTest(document.getElementById('sampleCheck'),document.getElementById('sampleResult'),spanish,siaIndex,async()=> (await import('./sdk.mjs')).loadSia());
import {offlineButton} from './offline.mjs';
import {watchCatalog,pendingUpdates,savedSequence} from './pending.mjs';
import {translate,spanish} from './language.mjs';
import {publicReleases,verifiedBytes} from './download.mjs';
import {destination,verifyListings} from './listings.mjs';
const seed={"schema":1,"revision":6,"apps":[{"id":"guillermopg89/boknex","name":"Boknex Reader","author":"Boknex","category":"Herramientas","description":"Compara dos archivos o verifica una descarga con el SHA-256 del autor. Hasta 128 MiB por archivo.","source":"github"}]};
const key='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';
import {siaIndex} from './sia-index.mjs';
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
let saveBeta;
export function registerBeta(fn){saveBeta=fn}
export function registerReceiver(cb){receiver=cb}
const base='https://guillermopg89.github.io/boknex/catalogo/';
async function loadDownloads(bundle){
 try{
  const raw=bundle.downloads;
  available=await publicReleases(raw,key,localStorage,data.apps);
  sources=new Map();
  try{
   const index=bundle.sources;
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
 const box=create('div',''),info=create('small',data.apps.find(x=>x.id===id).author+' · v'+m.version+' · HTTPS');
 box.style.padding='0 14px 8px';
 const btn=create('button',translate('Descargar')),state=create('span','');state.setAttribute('role','status');state.style.fontSize='14px';
 const meter=create('progress','');
 meter.max=100;meter.hidden=true;meter.style.cssText='width:100%;height:6px;accent-color:#a3edcf';
 meter.setAttribute('aria-label',spanish?'Progreso de descarga':'Download progress');
 const report=text=>{
  const percent=text.match(/(\d+)%/);
  if(percent)meter.value=Number(percent[1]);else meter.removeAttribute('value');
  state.textContent=text;
 };
 const note=create('p',translate(m.details?.notes)||a.name);note.style.padding='0';
 const last=savedSequence(localStorage,m.project);
 if(last)btn.textContent=Number(last)<m.sequence?(spanish?'Actualizar':'Update'):translate('Descargar otra vez');
 const runDownload=async viaSia=>{
  if(downloading)return;
  if(refreshing){state.textContent=translate('Actualizando catálogo…');return}
  meter.hidden=false;meter.removeAttribute('value');downloading=true;el('language').disabled=true;btn.disabled=true;state.textContent=translate('Comprobando versión…');
  try{
   if(Date.now()>=item.deadline||!Array.from(available.values()).includes(item))throw Error();
   const progress=report;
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
   if(id!==demoId){recordReleaseReceipt(localStorage,m,item.identity?.fingerprint);renderReleaseHistory(detail.closest('article>details')||detail,localStorage,m,item.identity?.fingerprint,spanish)}
   btn.textContent=translate('Descargar otra vez');
   const remaining=refreshUpdates();
   if(filter==='updates'&&!remaining.length){
    filter='all';document.querySelector('[data-filter=all]').setAttribute('aria-pressed','true');
    opened=detail.querySelector('summary').dataset.app;
    display();
    const active=Array.from(el('apps').querySelectorAll('details')).find(d=>d.open);
    const status=active?.querySelector('[role=status]');if(status)status.textContent=state.textContent;
   }
   const tag=detail.querySelector('.updateLabel');if(tag)tag.remove();const card=detail.closest('article');if(card)delete card.dataset.update;
  }catch(e){state.textContent=e.name==='AbortError'?translate('Guardado cancelado.'):translate('No se pudo completar. Actualiza el catálogo y comprueba la conexión.')}
  finally{meter.hidden=true;downloading=false;el('language').disabled=false;btn.disabled=false}
 };
 const direct=sources.has(id)&&Date.now()<item.deadline;
 btn.onclick=()=>runDownload(direct);
 if(direct){
  if(!last)btn.textContent=translate('Descargar');
  info.textContent=info.textContent.replace('HTTPS','Sia');
  const alt=create('button','');
  alt.style.cssText='background:none;color:#a3edcf;font-size:13px;width:auto';
  alt.textContent=a.name.endsWith('.apk')?(spanish?'Abrir en navegador':'Open in browser'):(spanish?'Alternativa HTTPS':'Use HTTPS instead');
  alt.onclick=()=>{if(downloading)return;if(a.name.endsWith('.apk'))PrivateStage.openListing(base+'reader-sia.html?app='+encodeURIComponent(id));else runDownload(false)};
  box.append(info,note,btn,meter,state);const more=create('details','');more.className='more';more.append(create('summary',spanish?'Más opciones':'More options'),alt);box.append(more);
 }else box.append(info,note,btn,meter,state);
 detail.append(box);
}
function artwork(a){
 const icon=create('i','');icon.className='glyph';icon.setAttribute('aria-hidden','true');
 const type=a.id===demoId?'reader':'';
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
const localIds=[beta.id];
export function myApps(){
 const rows=[];
 for(const id of localIds){
  const installed=window.PrivateStage?.localVersion?.(id);
  if(!installed)continue;
  const name=PrivateStage.localName(id)||data.apps.find(a=>a.id===id)?.name;
  if(name)rows.push({name,id,installed,updateAvailable:id===beta.id&&withBeta(data.apps).includes(beta)&&betaUpdateAvailable(window.PrivateStage)});
 }
 try{
  for(const entry of JSON.parse(window.PrivateStage?.savedApps?.()||'[]')){
   const id=entry.id;if(!data.apps.some(a=>a.id===id&&sources.has(id)))continue;
   if(!localIds.includes(id))rows.push({...entry,id:'saved:'+id});
  }
 }catch{}
 rows.sort((a,b)=>a.name.localeCompare(b.name));
 for(const a of withBeta(data.apps))if(a.id!==demoId&&favorites.has(a.id)&&!rows.some(r=>r.id===a.id))rows.push({name:a.name,id:a.id});
 return rows;
}
export function displayName(filename){
 if(filename===betaPackage.envelope.manifest.artifact.name)return beta.name;
 const entry=Array.from(available).find(([,x])=>x.manifest.artifact.name===filename);
 return data.apps.find(a=>a.id===entry?.[0])?.name??filename;
}
export function openRecent(filename,id){
 if(filename===betaPackage.envelope.manifest.artifact.name)id=beta.id;
 if(id&&!withBeta(data.apps).some(a=>a.id===id))return false;
 const entry=Array.from(available).find(([,x])=>x.manifest.artifact.name===filename);
 if(!entry&&!id)return false;
 opened=id||entry[0];filter='all';el('findApp').value='';
 for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter==='all'));
 display();requestAnimationFrame(()=>el('apps').querySelector('details[open]')?.scrollIntoView({block:'center'}));return true;
}
function display(){
 const q=clean(el('findApp').value.trim());

 const pending=refreshUpdates();
 const android=a=>a.category==='Android'||a.source==='play'||available.get(a.id)?.manifest.details?.platform==='android';
 const catalog=withBeta(data.apps).filter(a=>a.id!==demoId&&(a===beta||available.has(a.id)&&sources.has(a.id)&&Date.parse(sources.get(a.id))>Date.now()));
 const both=catalog.some(android)&&catalog.some(a=>!android(a));
 document.querySelector('.filters').hidden=!both&&!['play','github','stars'].includes(filter);
 const eligible=catalog.filter(a=>filter==='updates'&&pending.includes(a.id)||filter==='all'||filter===(android(a)?'play':a.source)||filter==='play'&&available.get(a.id)?.manifest.details?.platform==='any'||filter==='stars'&&favorites.has(a.id));
 const {items,suggestion}=discover(eligible,q,translate,android,demoId,a=>a===beta?betaPackage.envelope.manifest:available.get(a.id)?.manifest);
 el('apps').replaceChildren();el('heading').textContent=filter==='updates'?translate('Actualizaciones'):filter==='stars'?translate('Favoritas'):q?translate('Resultados'):translate('Aplicaciones');
 el('count').textContent=items.length+' '+(items.length===1?translate('ficha'):translate('fichas'));
 el('appInfo').textContent=items.length?'':filter==='updates'&&!q?translate('No quedan actualizaciones pendientes.'):filter==='stars'&&!q?(spanish?'Toca la estrella de una app para guardarla aquí.':'Tap the star beside an app to save it here.'):translate('No se han encontrado aplicaciones.');
 if(!items.length&&(q||filter!=='all')){
  const reset=create('button',document.documentElement.lang.startsWith('es')?'Ver todas las apps':'Show all apps');
  reset.type='button';reset.style.cssText='display:block;margin:12px auto;min-height:44px';
  reset.onclick=()=>{el('findApp').value='';opened='';document.querySelector('[data-filter=all]').click();el('findApp').focus()};
  if(suggestion){
   const fix=create('button',spanish?'¿Buscabas '+suggestion+'?':'Did you mean '+suggestion+'?');
   fix.type='button';fix.className='suggestion';fix.style.cssText='display:block;margin:12px auto;min-height:44px;overflow-wrap:anywhere';
   fix.onclick=()=>{el('findApp').value=suggestion;opened='';display()};
   el('appInfo').append(fix);
  }else el('appInfo').append(reset);
 }
 for(const a of items){
  const item=available.get(a.id);const card=create('article',''),detail=create('details',''),summary=create('summary',''),name=create('span',a.name),play=a.source==='play';
  const icon=artwork(a);
  if(a===beta){const img=new Image(44,44);img.alt='';img.src='./trinab.png';icon.replaceChildren(img)}
  const version=window.PrivateStage?.localVersion?.(a.id);
  const subject=topic(a,spanish);
  if(subject)name.append(create('small',subject));
  if(version){
   const real=new Image(44,44);real.alt='';real.onload=()=>icon.replaceChildren(real);real.src='./icon/'+encodeURIComponent(a.id);
   name.append(create('small',(spanish?'Instalada · ':'Installed · ')+version));
  }
  const label=play?'Google Play':item?.manifest.details?.platform==='any'?'Web':android(a)?'Android':translate('Ordenador');
  const release=a===beta?betaPackage.envelope.manifest:item?.manifest;
  if(release){const meta=create('small','v'+release.version+' · '+formatReleaseSize(release.artifact.bytes)+' · '+(a===beta||sources.has(a.id)?'Sia':'HTTPS'));meta.className='releaseMeta';name.append(meta)}
  else if(!version)name.append(create('small',a.author+' · '+label));
  if(pending.includes(a.id)){
   const tag=create('small',translate('Actualización disponible'));
   tag.className='updateLabel';card.dataset.update='true';name.append(tag);
  }
  detail.name='catalog-app';summary.dataset.app=a.id;summary.append(icon,name);detail.open=a.id===opened||!!q&&items.length===1;
  detail.ontoggle=()=>{if(detail.open)opened=a.id;else if(opened===a.id)opened=''};
  const controls=create('div',''),btn=create('button',play?translate('Ver en Google Play ↗'):translate(a.category==='Android'?'Ver proyecto en GitHub ↗':'Ver código en GitHub ↗')),star=create('button',favorites.has(a.id)?'★':'☆');
  btn.onclick=()=>visit(a);
  if(version){
   btn.textContent=(spanish?'Abrir ':'Open ')+a.name;
   btn.onclick=()=>{if(!PrivateStage.openApp(a.id))display()};
  }
  star.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="'+(favorites.has(a.id)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2l3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1Z"/></svg>';
  star.className='star';star.setAttribute('aria-label',favorites.has(a.id)?translate('Quitar de favoritas'):translate('Añadir a favoritas'));star.setAttribute('aria-pressed',String(favorites.has(a.id)));
  star.onclick=()=>{if(favorites.has(a.id))favorites.delete(a.id);else favorites.add(a.id);try{localStorage.setItem('favorites-v1',JSON.stringify([...favorites]))}catch{}if(filter==='stars'){display();return}const on=favorites.has(a.id);star.setAttribute('aria-pressed',String(on));star.setAttribute('aria-label',translate(on?'Quitar de favoritas':'Añadir a favoritas'));star.firstChild.setAttribute('fill',on?'currentColor':'none')};
  controls.className='links';controls.append(btn);
  const betaUpdate=a===beta&&pending.includes(a.id);
  detail.append(summary);if(a===beta){
   const status=create('p','');status.setAttribute('role','status');
   if(!version||betaUpdate){
    btn.textContent=betaUpdate?(spanish?'Actualizar por Sia':'Update via Sia'):(spanish?'Descargar por Sia':'Download via Sia');
    btn.onclick=async()=>{if(!saveBeta||downloading)return;btn.disabled=downloading=true;
     try{if(await saveBeta(async()=>betaPackage,status,false,a.name)){try{localStorage.setItem('saved-release:'+betaPackage.envelope.manifest.project,String(betaPackage.envelope.manifest.sequence))}catch{}recordReleaseReceipt(localStorage,betaPackage.envelope.manifest,betaReleasePin);renderReleaseHistory(detail,localStorage,betaPackage.envelope.manifest,betaReleasePin,spanish)}}finally{btn.disabled=downloading=false}};
   }
   if(betaUpdate){const open=create('button',spanish?'Abrir':'Open');open.className='secondary';open.onclick=()=>PrivateStage.openApp(a.id);controls.append(open)}
   const m=betaPackage.envelope.manifest;
   if(betaUpdate)detail.append(create('p',(spanish?'Nueva versión · ':'New version · ')+m.version));
   detail.append(controls,status,create('p',spanish?'Encuentra la foto de una ciudad diferente.':'Find the photo from a different city.'));
  }else if(version){
   detail.append(controls);
   const more=create('details','');more.className='more';
   more.append(create('summary',spanish?'Más opciones':'More options'));
   if(item)attachDownload(more,item,a.id);
   else more.append(create('p',translate(a.description)));
   const source=create('button',play?translate('Ver en Google Play ↗'):translate('Ver proyecto en GitHub ↗'));
   source.onclick=()=>visit(a);(more.querySelector('.more')||more).append(source);detail.append(more);
  }else{
   if(item)attachDownload(detail,item,a.id);else detail.append(create('p',translate(a.description)));
   (detail.querySelector('.more')||detail).append(controls);
  }if(a===beta)renderGallery(detail,release,spanish);if(release)renderReleaseHistory(detail,localStorage,release,a===beta?betaReleasePin:item.identity?.fingerprint,spanish);card.append(detail,star);
  const action=create('button',betaUpdate?(spanish?'Actualizar':'Update'):version?(spanish?'Abrir':'Open'):a===beta?(spanish?'Descargar':'Download'):(spanish?'Ver':'View'));
  action.className='primaryAction';action.type='button';
  action.setAttribute('aria-label',action.textContent+' '+a.name);
  action.onclick=()=>{if(version||a===beta){btn.click();return}detail.open=true;summary.focus({preventScroll:true});card.scrollIntoView({block:'nearest'})};
  card.append(action);el('apps').append(card);
 }
}
export async function refresh(quiet=false){
 const previous=available,priorData=data,priorSources=sources;
 if(downloading||refreshing)return;
 let verified=false;refreshing=true;el('reload').disabled=true;el('fresh').textContent=translate('Actualizando catálogo…');
 if(quiet!==true){available=new Map();display();}
 try{
  const bundle=await siaIndex();
  const text=JSON.stringify(bundle.listings);
  data=await verifyListings(JSON.parse(text),key,data);
  try{localStorage.setItem('public-list-v2',text)}catch{}
  const ok=await loadDownloads(bundle);
  if(ok){offlineButton(bundle,spanish,true);window.dispatchEvent(new Event('catalog-ready'))}
  verified=ok&&!bundle.offline;
  el('fresh').textContent=bundle.offline?translate('Mostrando el catálogo guardado'):ok?translate('Catálogo actualizado'):translate('Descargas sin verificar. Vuelve a intentarlo.');
 }catch{
  available=new Map();el('fresh').textContent=translate('Mostrando el catálogo guardado');
 }finally{
  refreshing=false;
  const same=JSON.stringify([...sources])===JSON.stringify([...priorSources])&&quiet===true&&!el('apps').querySelector('[role=status]:not(:empty)')&&!Array.from(available.values()).some(x=>x.deadline<=Date.now())&&data.revision===priorData.revision&&JSON.stringify([...previous])===JSON.stringify([...available]);
  if(same){available=previous;refreshUpdates()}else display();
  el('reload').disabled=false;
 }
 return verified?refreshUpdates():null;
}
function refreshUpdates(){
 const ids=pendingUpdates(data.apps.filter(a=>a.id!==demoId),available,localStorage);
 if(withBeta(data.apps).includes(beta)&&betaUpdateAvailable(window.PrivateStage)&&!ids.includes(beta.id))ids.push(beta.id);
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