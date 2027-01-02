import {renderGallery} from './gallery.mjs';
import {beta,betaPackage,withBeta} from './beta.mjs';
import {mountTransferStatus} from './download-progress.mjs';
import {discover,topic} from './discover.mjs';
import {betaReleasePin,formatReleaseSize,recordReleaseReceipt,renderReleaseHistory} from './release-info.mjs';
import {demoId,setupTest} from './reader-route.mjs';
setupTest(document.getElementById('sampleCheck'),document.getElementById('sampleResult'),spanish,siaIndex,async()=> (await import('../portal/sdk.mjs')).loadSia());
import {showFollowing} from './following.mjs';
import {offlineButton} from './offline.mjs';
import {siaIndex} from './sia-index.mjs';
import {sources,matchesSource} from './sources.mjs';
let routes=new Map();
import {watchCatalog,pendingUpdates,savedSequence} from './pending.js';
import {translate,spanish} from './language.js';
import {bounded,publicReleases,verifiedBytes} from './download.js';
import {destination,verifyListings} from './listings.js';
const seed={"schema":1,"revision":6,"apps":[{"id":"guillermopg89/boknex","name":"Boknex Reader","author":"Boknex","category":"Herramientas","description":"Compara dos archivos o verifica una descarga con el SHA-256 del autor. Hasta 128 MiB por archivo.","source":"github"}]};
const key='MCowBQYDK2VwAyEApbr5c1I8Z07jmdKTnT1/od3xz7/gzcoNuFjqsB/Oj7g=';

const el=id=>document.getElementById(id);
const transfer=mountTransferStatus(el('transferPanel'),spanish);
const warnLeaving=e=>{e.preventDefault();e.returnValue=true};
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
function attachDownload(detail,item,id,card,appName){
 const viaSia=!window.PrivateStage&&matchesSource(routes.get(id),item);
 const m=item.manifest,a=m.artifact;
 const box=create('div',''),info=create('small','');
 box.style.padding='0 14px 8px';
 const btn=create('button',translate('Descargar')),state=create('span','');state.setAttribute('role','status');state.style.fontSize='14px';
 const meter=create('progress','');
 meter.max=100;meter.hidden=true;meter.style.cssText='width:100%;height:6px;accent-color:#a3edcf';
 meter.setAttribute('aria-label',spanish?'Progreso de descarga':'Download progress');
 let token;
 const report=text=>{
  transfer.update(token,text);
  const percent=text.match(/(\d+)%/);
  if(percent)meter.value=Number(percent[1]);else meter.removeAttribute('value');
  state.textContent=text;
 };
 const note=create('p',translate(m.details?.notes)||a.name);note.style.padding='0';
 let syncLabel=()=>{};
 const last=savedSequence(localStorage,m.project);
 if(last)btn.textContent=Number(last)<m.sequence?(spanish?'Actualizar':'Update'):translate('Descargar otra vez');
 btn.onclick=async()=>{
  if(downloading)return;
  if(refreshing){state.textContent=translate('Actualizando catálogo…');return}
  meter.hidden=false;meter.removeAttribute('value');downloading=true;el('language').disabled=true;btn.disabled=true;state.textContent=translate('Comprobando versión…');
  token=transfer.begin(appName,state.textContent);window.addEventListener('beforeunload',warnLeaving);
  try{
   if(Date.now()>=item.deadline||!Array.from(available.values()).includes(item))throw Error();
   const progress=report;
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
   transfer.finish(token,state.textContent);
   try{localStorage.setItem('saved-release:'+m.project,String(m.sequence))}catch{}
   if(id!==demoId){recordReleaseReceipt(localStorage,m,item.identity?.fingerprint);renderReleaseHistory(detail,localStorage,m,item.identity?.fingerprint,spanish)}
   btn.textContent=translate('Descargar otra vez');syncLabel();
   const remaining=refreshUpdates();
   if(filter==='updates'&&!remaining.length){
    filter='all';document.querySelector('[data-filter=all]').setAttribute('aria-pressed','true');
    opened=detail.querySelector('summary').dataset.app;
    display();
    const active=Array.from(el('apps').querySelectorAll('details')).find(d=>d.open);
    const status=active?.closest('article').querySelector('[role=status]');if(status)status.textContent=state.textContent;
   }
   const tag=detail.querySelector('.updateLabel');if(tag)tag.remove();delete card.dataset.update;
  }catch(e){state.textContent=e.name==='AbortError'?translate('Guardado cancelado.'):translate('No se pudo completar. Actualiza el catálogo y comprueba la conexión.');transfer.finish(token,state.textContent,e.name==='AbortError'?'canceled':'error')}
  finally{window.removeEventListener('beforeunload',warnLeaving);meter.hidden=true;downloading=false;el('language').disabled=false;btn.disabled=false}
 };
 box.append(note,btn,meter,state,info);
 if(viaSia){
  const quick=create('button','');
  quick.type='button';quick.className='quick';
  quick.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>';
  syncLabel=()=>{quick.title=btn.textContent+' · '+appName;quick.setAttribute('aria-label',quick.title)};
  syncLabel();
  quick.onclick=async()=>{
   if(downloading)return;
   quick.disabled=true;
   try{await btn.onclick()}finally{quick.disabled=false}
  };
  card.classList.add('direct');state.className='progress';
  card.append(quick,meter,state);
 }
 if(viaSia){

  const more=create('a',spanish?'Detalles':'Details');
  more.href='./reader-sia.html?app='+encodeURIComponent(id);
  more.style.cssText='color:#a3edcf;display:inline-block;padding:8px 0';
  info.append(more);
 }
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
let collection='all';
const localStudio=location.hostname==='127.0.0.1';
const originalSearch=localStudio?(spanish?'Buscar o pegar enlace de Boknex':'Search or paste a Boknex link'):el('findApp').placeholder;
if(localStudio){
 const input=el('findApp');
 input.autocomplete='off';
 const open=create('button',spanish?'Abrir':'Open');
 open.type='button';open.hidden=true;open.id='openLocalCode';
 input.after(open);
 const readCode=()=>{
  const parts=input.value.trim().split('#');
  if(parts.length!==2)return '';
  const token=parts[1];
  if(/^package=[A-Za-z0-9_-]{1,8183}$/.test(token))return token;
  if(/^sia=(?!0{64}\/)[a-f0-9]{64}\/[a-f0-9]{64}(?:\/[a-z0-9][a-z0-9-]{0,62})?$/.test(token))return token;
  return '';
 };
 input.addEventListener('input',()=>{open.hidden=!readCode()});
 input.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing&&readCode()){e.preventDefault();open.click()}
 });
 open.onclick=()=>{
  const code=readCode();
  if(!code)return;
  input.value='';open.hidden=true;
  location.assign('../portal/receive.html#'+code);
 };
}
function libraryFilters(mine,downloaded){
 const group=el('libraryFilters');
 const search=el('findApp');
 if(localStudio&&!search.value)el('openLocalCode').hidden=true;
 search.placeholder=mine?(spanish?'Buscar en mis apps':'Search my apps'):originalSearch;
 search.setAttribute('aria-label',search.placeholder);
 if(!mine){group.hidden=true;collection='all';return}
 const counts={saved:0,stars:0,all:0};
 for(const app of withBeta(data.apps)){
  const saved=downloaded(app),star=favorites.has(app.id);
  if(saved)counts.saved++;
  if(star)counts.stars++;
  if(saved||star)counts.all++;
 }
 group.hidden=!counts.all;
 if(!counts[collection])collection='all';
 const labels=spanish?['Todas','Descargas','Favoritas']:['All','Downloads','Favorites'];
 for(const [i,b] of [...group.children].entries()){
  const key=b.dataset.collection;
  b.textContent=labels[i]+' '+counts[key];
  b.disabled=!counts[key];
  b.setAttribute('aria-pressed',String(key===collection));
  b.onclick=()=>{collection=key;opened='';display()};
 }
}
function display(){
 const q=clean(el('findApp').value.trim());

 const pending=refreshUpdates();
 const android=a=>a.category==='Android'||a.source==='play'||available.get(a.id)?.manifest.details?.platform==='android';
 const mine=filter==='mine';
 const downloaded=a=>{if(a===beta){try{return !!savedSequence(localStorage,betaPackage.envelope.manifest.project)}catch{return false}}const m=available.get(a.id)?.manifest;return !!m&&!!savedSequence(localStorage,m.project)};
 el('following').hidden=!mine;
 const catalog=withBeta(data.apps).filter(a=>a===beta||a.id===demoId||available.has(a.id)&&matchesSource(routes.get(a.id),available.get(a.id)));
 const publicApps=catalog.filter(a=>a.id!==demoId);
 const both=publicApps.some(android)&&publicApps.some(a=>!android(a));
 document.querySelector('.filters').hidden=mine||(!both&&!['play','github','stars'].includes(filter));
 libraryFilters(mine,downloaded);
 const sampleQuery=['reader','boknex reader','sample','sample download','ejemplo','ejemplo de descarga','demo'].includes(q);
 const appTitle=a=>a.id===demoId?(spanish?'Ejemplo de descarga':'Sample download'):a.name;
 const eligible=catalog.filter(a=>(a.id!==demoId||mine||filter==='stars'||(filter==='all'&&sampleQuery))&&(mine&&(collection==='stars'?favorites.has(a.id):collection==='saved'?downloaded(a):favorites.has(a.id)||downloaded(a))||filter==='updates'&&pending.includes(a.id)||filter==='all'||filter===(android(a)?'play':a.source)||filter==='play'&&available.get(a.id)?.manifest.details?.platform==='any'||filter==='stars'&&favorites.has(a.id)));
 const {items,suggestion}=discover(eligible,q,translate,android,demoId,a=>a===beta?betaPackage.envelope.manifest:available.get(a.id)?.manifest);
 if(mine){const priority=a=>pending.includes(a.id)?0:downloaded(a)?1:2;items.sort((a,b)=>priority(a)-priority(b))}
 el('heading').parentElement.hidden=!q&&filter!=='updates';
 el('apps').replaceChildren();el('heading').textContent=mine?translate('Resultados'):filter==='updates'?translate('Actualizaciones'):filter==='stars'?translate('Favoritas'):q?translate('Resultados'):translate('Aplicaciones');
 el('count').textContent=items.length+' '+(items.length===1?translate('ficha'):translate('fichas'));
 el('appInfo').textContent=items.length?'':mine&&!q?(spanish?'Toca ☆ para guardar una app.':'Tap ☆ to save an app.'):filter==='updates'&&!q?translate('No quedan actualizaciones pendientes.'):filter==='stars'&&!q?translate('Abre una ficha y toca la estrella para guardarla.'):translate('No se han encontrado aplicaciones.');
 if(!items.length&&(q||filter!=='all')){
  const reset=create('button',q?(spanish?'Borrar búsqueda':'Clear search'):(spanish?'Ver todas las apps':'Show all apps'));
  reset.type='button';reset.style.cssText='display:block;margin:12px auto;min-height:44px';
  reset.onclick=()=>{el('findApp').value='';opened='';if(q)display();else document.querySelector('[data-filter=all]').click();el('findApp').focus()};
  if(suggestion){
   const fix=create('button',spanish?'¿Buscabas '+suggestion+'?':'Did you mean '+suggestion+'?');
   fix.type='button';fix.className='suggestion';fix.style.cssText='display:block;margin:12px auto;min-height:44px;overflow-wrap:anywhere';
   fix.onclick=()=>{el('findApp').value=suggestion;opened='';display()};
   el('appInfo').append(fix);
  }else el('appInfo').append(reset);
 }
 for(const a of items){
  const item=available.get(a.id);const card=create('article',''),detail=create('details',''),summary=create('summary',''),name=create('span',appTitle(a)),play=a.source==='play';
  const icon=artwork(a);
  if(a===beta){
   const img=new Image(56,56);img.alt='';img.src='./trinab.png';
   icon.replaceChildren(img);card.classList.add('betaApp');
  }
  const platform=android(a)?'Android':item?.manifest.details?.platform==='any'?'Web':translate('Ordenador');
  if(a===beta)name.append(create('small',spanish?'Geografía · Android':'Geography · Android'));else name.append(create('small',[topic(a,spanish),a.author,platform].filter(Boolean).join(' · ')));
  const release=a===beta?betaPackage.envelope.manifest:item?.manifest;
  if(release){
   const source=a===beta||matchesSource(routes.get(a.id),item)||item?.transport==='sia'?'Sia':'HTTPS';card.dataset.source=source;
   const label=create('small','v'+release.version+' · '+formatReleaseSize(release.artifact.bytes)+' · '+source);
   label.className='releaseMeta';name.append(label);
  }
  if(mine&&collection!=='saved'&&downloaded(a))name.append(create('small',spanish?'Descargada':'Downloaded'));
  if(pending.includes(a.id)){
   const tag=create('small',translate('Actualización disponible'));
   tag.className='updateLabel';card.dataset.update='true';name.append(tag);
  }
  summary.dataset.app=a.id;summary.append(icon,name);detail.open=a===beta&&!mine&&items.length===1||a.id===opened||!!q&&items.length===1&&a.id!==demoId;
  detail.ontoggle=()=>{if(detail.open)opened=a.id;else if(opened===a.id)opened=''};
  const controls=create('div',''),btn=create('button',play?translate('Ver en Google Play ↗'):translate(a.category==='Android'?'Ver proyecto en GitHub ↗':'Ver código en GitHub ↗')),star=create('button',favorites.has(a.id)?'★':'☆');
  btn.onclick=()=>visit(a);
  star.className='star';star.setAttribute('aria-label',(favorites.has(a.id)?translate('Quitar de favoritas'):translate('Añadir a favoritas'))+' · '+appTitle(a));star.setAttribute('aria-pressed',String(favorites.has(a.id)));
  star.onclick=()=>{if(favorites.has(a.id))favorites.delete(a.id);else favorites.add(a.id);try{localStorage.setItem('favorites-v1',JSON.stringify([...favorites]))}catch{}display()};
  controls.className='links';controls.append(btn);
  detail.append(summary);if(a===beta){
   card.dataset.source='Sia';
   const status=create('p','');status.setAttribute('role','status');
   const update=pending.includes(a.id);
   btn.textContent=update?(spanish?'Actualizar por Sia':'Update via Sia'):(spanish?'Descargar por Sia':'Download via Sia');
   btn.onclick=async()=>{
    if(downloading)return;
    downloading=btn.disabled=true;status.textContent=spanish?'Conectando…':'Connecting…';
    const token=transfer.begin(a.name,status.textContent);el('language').disabled=true;window.addEventListener('beforeunload',warnLeaving);
    try{
     const {receivePackage}=await import('../portal/receive.mjs');
     const blob=await receivePackage(betaPackage,{progress:(n,total)=>{status.textContent=Math.floor(n*100/total)+'%';transfer.update(token,status.textContent)}});
     const m=betaPackage.envelope.manifest,link=document.createElement('a');
     link.href=URL.createObjectURL(blob);link.download=m.artifact.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
     status.textContent=spanish?'APK verificada. Confirma la descarga si el navegador te lo pide.':'APK verified. Confirm the download if prompted.';
     transfer.finish(token,status.textContent);
     btn.textContent=spanish?'Volver a descargar':'Download again';
     try{localStorage.setItem('saved-release:'+m.project,String(m.sequence));(await import('./activity.mjs')).record(localStorage,blob.size,0)}catch{}
     recordReleaseReceipt(localStorage,m,betaReleasePin);renderReleaseHistory(detail,localStorage,m,betaReleasePin,spanish);
     detail.querySelector('.updateLabel')?.remove();delete card.dataset.update;
     const remaining=refreshUpdates();if(filter==='updates'&&!remaining.length){filter='all';document.querySelector('[data-filter=all]').setAttribute('aria-pressed','true');opened=a.id;display()}
    }catch{status.textContent=spanish?'No se pudo verificar. Reintenta.':'Verification failed. Retry.';transfer.finish(token,status.textContent,'error')}
    finally{window.removeEventListener('beforeunload',warnLeaving);el('language').disabled=false;downloading=btn.disabled=false}
   };
   detail.append(create('p',spanish?'Encuentra la foto de una ciudad diferente.':'Find the photo from a different city.'),status);
   if(downloaded(a)&&!update)btn.textContent=spanish?'Volver a descargar':'Download again';
  }else if(item){attachDownload(detail,item,a.id,card,appTitle(a))}else detail.append(create('p',translate(a.description)));detail.append(controls);if(a===beta)renderGallery(detail,release,spanish);if(release&&a.id!==demoId)renderReleaseHistory(detail,localStorage,release,a===beta?betaReleasePin:item.identity?.fingerprint,spanish);card.prepend(detail);card.append(star);el('apps').append(card);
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
 const ids=pendingUpdates(data.apps.filter(a=>a.id!==demoId),available,localStorage);
 const m=betaPackage.envelope.manifest,prior=savedSequence(localStorage,m.project);
 if(withBeta(data.apps).includes(beta)&&prior>0&&prior<m.sequence&&!ids.includes(beta.id))ids.push(beta.id);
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