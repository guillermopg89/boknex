import {prepareSia} from './sia.mjs';
import {mountTransferStatus} from './download-progress.mjs';
import {record,activity,reset} from './activity.mjs';
import {refresh,registerBeta,registerReceiver,openRecent,myApps,displayName} from './store.mjs';
import {translate,spanish} from './language.mjs';
const $=id=>document.getElementById(id);
const transfer=mountTransferStatus($('transferPanel'),spanish);
function history(){
 try{const rows=JSON.parse(localStorage.getItem('verified-summary')||'[]');if(Array.isArray(rows))return rows.slice(0,30)}catch{}
 return [];
}
const counts=document.createElement('details');
$('about').before(counts);
const query=$('filterLibrary');
query.placeholder=spanish?'Buscar en mis apps':'Search my apps';
query.setAttribute('aria-label',query.placeholder);
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
function filterLibrary(){
 const term=fold(query.value);
 let found=false;
 for(const row of document.querySelectorAll('#mine .recent,#recent .recent')){
  row.hidden=!fold(row.textContent).includes(term);
  if(!row.hidden)found=true;
 }
 $('recent').previousElementSibling.hidden=!$('recent').querySelector('.recent:not([hidden])');
 $('libraryNone').hidden=!term||found;
 $('libraryNone').textContent=spanish?'Sin resultados':'No results';
}
query.oninput=filterLibrary;
function render(){
 const a=activity(localStorage);
 counts.hidden=!a.verified;
 const title=document.createElement('summary'),text=document.createElement('p'),clear=document.createElement('button');
 title.textContent=spanish?'Actividad de Sia en este móvil':'Sia activity on this phone';
 text.textContent=[(spanish?'Guardados':'Saved')+' · '+a.verified,(spanish?'Descargados':'Downloaded')+' · '+a.received.toLocaleString()+' B',(spanish?'Reutilizados':'Reused')+' · '+a.reused.toLocaleString()+' B'].join('\n');
 text.style.whiteSpace='pre-line';
 clear.textContent=spanish?'Borrar contadores':'Reset counts';
 clear.onclick=()=>{reset(localStorage);render()};
 counts.replaceChildren(title,text,clear);
 const mine=myApps();$('mine').replaceChildren();
 for(const app of mine){
  const button=document.createElement('button'),status=document.createElement('small');
  button.className='recent';
  const mark=document.createElement('span'),title=document.createElement('span');
  mark.className='appMark';mark.textContent=app.name[0].toUpperCase();
  mark.setAttribute('aria-hidden','true');
  if(app.installed){
   const icon=new Image(33,33);icon.alt='';
   icon.onload=()=>mark.replaceChildren(icon);
   icon.src='./icon/'+encodeURIComponent(app.id);
  }
  title.textContent=app.name;title.className='appLabel';button.append(mark,title);
  if(app.installed){
   const version=document.createElement('small');version.textContent='v'+app.installed;title.append(version);
   status.textContent=app.updateAvailable?(spanish?'Actualizar':'Update'):(spanish?'Abrir':'Open');status.className='openApp';
  }else status.textContent=spanish?'Favorita':'Favorite';
  button.append(status);
  button.onclick=()=>{
   if(app.installed){if(app.updateAvailable){if(openRecent(null,app.id))show('home');return}if(!PrivateStage.openApp(app.id))render();return}
   if(openRecent(null,app.id))show('home');
  };
  $('mine').append(button);
 }
 const rows=history().filter(x=>!/^Bobak[ ._-]*Pro/i.test(x.name)&&!/^Boknex-Reader-.*[.]html$/i.test(x.name));$('recent').replaceChildren();$('empty').hidden=!!rows.length||!!mine.length;
 $('clearRecent').hidden=!rows.length&&!mine.some(a=>a.id.startsWith('saved:'));
 $('restore').textContent=translate('Buscar actualizaciones');
 $('recent').previousElementSibling.hidden=!rows.length;
 for(const x of rows){
  const p=document.createElement('button');p.className='recent';p.textContent=displayName(x.name);p.setAttribute('aria-label',(spanish?'Ver ficha de ':'View details for ')+p.textContent);
  const v=document.createElement('small');v.textContent='v'+x.version;p.append(v);
  p.onclick=()=>{
   if(/^Boknex-Portable-[0-9.]+[.]zip$/.test(x.name)){$('portable').closest('details').open=true;$('portable').focus();return}
   if(openRecent(x.name))show('home');
   else {$('following').open=true;$('following').scrollIntoView({block:'center'})}
  };
  $('recent').append(p);
 }
 $('librarySearch').hidden=rows.length+mine.length<4;
 if($('librarySearch').hidden)query.value='';
 filterLibrary();
}
function show(page){
 if(page==='home')query.value='';
 for(const p of ['home','lib']){
  $(p+'Page').hidden=page!==p;$(p+'Tab').setAttribute('aria-selected',String(page===p));
 }
 render();window.scrollTo(0,0);
}
window.addEventListener('catalog-ready',()=>{if(!$('libPage').hidden)render()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('libPage').hidden)render()});
$('homeTab').onclick=()=>show('home');$('libTab').onclick=()=>show('lib');
import {installed,androidChannel} from './build-info.mjs';
import {validateAndroid} from './self-update.mjs';
async function latestAndroid(){
 const {pkg,checked}=await resolveSia(androidChannel,localStorage);
 return {pkg,...validateAndroid(checked.manifest,installed)};
}
const update=$('selfUpdate'),copy=$('copyApk');
let offered=null;
async function saveInstaller(button,status,expected){
 if(active||finish||$('restore').disabled)return;
 $('restore').disabled=button.disabled=true;
 try{
  await saveRelease(async()=>{
   const candidate=await latestAndroid();
   if(expected&&expected!==candidate.pkg.envelope.signature)throw Error('Release changed');
   return candidate.pkg;
  },status,true);
 }finally{button.disabled=$('restore').disabled=false}
}
copy.onclick=()=>saveInstaller(copy,$('copyStatus'));
update.onclick=()=>offered&&saveInstaller(update,$('updateResult'),offered);
$('restore').onclick=async()=>{
 if($('restore').disabled)return;
 const status=$('updateResult'),view=$('viewUpdates');
 $('restore').disabled=true;view.hidden=update.hidden=true;offered=null;
 status.textContent=t('Checking…','Comprobando…');
 try{
  const [ids,self]=await Promise.all([refresh(true).catch(()=>null),latestAndroid().catch(()=>null)]);
  const messages=[];
  if(!self)messages.push(t('Could not check Boknex.','No se pudo comprobar Boknex.'));
  else if(self.newer){
   offered=self.pkg.envelope.signature;
   update.textContent=t('Download Boknex ','Descargar Boknex ')+self.version;
   update.hidden=false;
  }
  if(!ids)messages.push(t('Could not check catalog downloads.','No se pudo comprobar el catálogo.'));
  else if(ids.length){view.hidden=false;view.textContent=$('pendingUpdates').textContent}
  else if(self&&!self.newer)messages.push(t('Boknex and your downloads are up to date.','Boknex y tus descargas están al día.'));
  status.textContent=messages.join(' ');
 }finally{$('restore').disabled=false}
};
$('viewUpdates').onclick=()=>{show('home');$('pendingUpdates').click()};

$('clearRecent').onclick=()=>{if(confirm(translate('¿Borrar solo el historial de descargas?'))){localStorage.removeItem('verified-summary');PrivateStage.clearSavedApps();render()}};
let finish=null,notify=null;
window.verifying=()=>{if(notify)notify(spanish?'Comprobando la copia guardada…':'Checking the saved copy…')};
window.saved=code=>{if(finish)finish(code)};
registerBeta(saveRelease);
registerReceiver(async(item,base,progress,siaId)=>{
 const m=item.manifest,a=m.artifact;
 if(active||finish||item.transport!=='https'||item.deadline<=Date.now())throw Error('Unavailable');
 active=true;
 const token=transfer.begin(a.name,translate('Descargando y verificando…'));
 $('shareApp').disabled=true;
 const report=text=>{progress(text);transfer.update(token,text)};
 report(translate('Descargando y verificando…'));
 try{

  const reused=siaId?await prepareSia(siaId,item,base,report):0;
  const result=await new Promise(resolve=>{
   finish=resolve;notify=report;
   if(!(siaId?PrivateStage.finishSia():PrivateStage.receive(a.name,a.sha256,a.bytes,item.deadline)))resolve(0);
  });
  if(result===-1)throw new DOMException('Canceled','AbortError');
  if(result===-2)throw new DOMException('Saved copy unverified','DataError');
  if(result!==1)throw Error('Save failed');
  if(siaId)try{record(localStorage,a.bytes,reused)}catch{}
  try{localStorage.setItem('verified-summary',JSON.stringify([{name:a.name,version:m.version},...history().filter(x=>x.name!==a.name)].slice(0,30)));render()}catch{}
  transfer.finish(token,translate('Archivo verificado y guardado.'));
 }catch(error){transfer.finish(token,error.name==='AbortError'?translate('Guardado cancelado.'):translate('No se pudo completar. Actualiza el catálogo y comprueba la conexión.'),error.name==='AbortError'?'canceled':'error');throw error}
 finally{$('shareApp').disabled=false;finish=null;notify=null;active=false}
});
$('about').textContent='Boknex '+installed.version;

import {showFollowing} from './following.mjs';
import {resolveSia} from './sia-channel.mjs';
import {inspectPackage} from './package-check.mjs';
const portableChannel='ffbcb2fb29914f4018c7c393435a6f3f4f73297ce297390d70b7414d12834cd5/2dd498c22853bbdb06b9f651aa3e9446964070209af1e89dc118731f1cbe8a4c/boknex-portable';
import {loadSia} from './sdk.mjs';
const t=(en,es)=>spanish?es:en;
copy.textContent=t('Save Boknex installer · APK','Guardar instalador de Boknex · APK');
const share=$('shareApp');
share.hidden=typeof window.PrivateStage?.shareInstaller!=='function';
share.title=t('Share Boknex installer','Compartir instalador de Boknex');
share.setAttribute('aria-label',share.title);
window.shareUnavailable=()=>{$('shareError').textContent=t('Could not open sharing. Try again.','No se pudo abrir el menú. Inténtalo de nuevo.')};
share.onclick=()=>{$('shareError').textContent='';PrivateStage.shareInstaller()};
let active=false,generation=0;
async function saveRelease(getPackage,status,self=false,label='Boknex'){
 if(active||finish)return false;
 active=true;
 const token=transfer.begin(label,t('Checking signature…','Comprobando firma…'));
 $('language').disabled=$('shareApp').disabled=true;
 const report=(text,name)=>{status.textContent=text;transfer.update(token,text,name)};
 let client,obj,started=false;
 try{
  report(t('Checking signature…','Comprobando firma…'));
  const {manifest:m}=await inspectPackage(await getPackage());
  const a=m.artifact,expires=Date.parse(m.expiresAt);
  report(t('Connecting…','Conectando…'),a.name);
  if(a.bytes>134217728||!/[.](zip|tar[.]gz|apk)$/i.test(a.name)){
   status.textContent=t('Use Studio for this file.','Usa Studio para este archivo.');transfer.finish(token,status.textContent,'error');return false;
  }
  const sdk=await loadSia();
  client=await sdk.SharedSdk.connect(a.indexer,a.sharingSeed);
  obj=await client.object(a.objectId);
  if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes||!PrivateStage.startSia(a.name,a.sha256,a.bytes,expires))throw Error('Unavailable');
  started=true;
  let n=0;
  for await(const part of client.download(obj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>a.bytes||Date.now()>=expires)throw Error('Invalid data');
   for(let i=0;i<part.length;i+=32768){
    const chunk=part.subarray(i,i+32768);
    if(!PrivateStage.appendSia(btoa(String.fromCharCode(...chunk))))throw Error('Write failed');
    n+=chunk.length;
    if(i%1048576===0)await new Promise(r=>setTimeout(r,0));
   }
   report(Math.floor(100*n/a.bytes)+'%');
  }
  if(n!==a.bytes)throw Error('Incomplete');
  const result=await new Promise(resolve=>{
   finish=resolve;notify=report;
   if(!PrivateStage.finishSia())resolve(0);
  });
  started=false;
  if(result===-1){status.textContent=translate('Guardado cancelado.');transfer.finish(token,status.textContent,'canceled');return false}
  if(result!==1)throw Error('Verification failed');
  status.textContent=a.name.endsWith('.apk')?t('Open the saved APK in Files to install.','Abre el APK guardado en Archivos para instalarlo.'):t('Verified and saved','Verificado y guardado');
  if(self){status.textContent=t('Verified. Open the APK in Files to install.','Verificado. Abre el APK en Archivos para instalarlo.');transfer.finish(token,status.textContent);return true}
  try{record(localStorage,n,0);localStorage.setItem('verified-summary',JSON.stringify([{name:a.name,version:m.version},...history().filter(x=>x.name!==a.name)].slice(0,30)));render()}catch{}
  transfer.finish(token,status.textContent);return true;
 }catch{status.textContent=t('Could not verify or save this file.','No se pudo verificar o guardar el archivo.');transfer.finish(token,status.textContent,'error');return false;}
 finally{
  if(started)PrivateStage.cancelSia();
  obj?.free?.();client?.free?.();finish=null;notify=null;active=false;
 $('language').disabled=$('shareApp').disabled=false;
 }
}
$('portable').onclick=()=>saveRelease(async()=>(await resolveSia(portableChannel,localStorage)).pkg,$('portableStatus'));
showFollowing(spanish,async path=>{
 const id=++generation,box=$('publisherFiles');
 box.textContent=t('Checking catalog…','Comprobando catálogo…');
 try{
  const entries=await resolveSia(path,localStorage);
  if(id!==generation)return;
  box.textContent=entries.length?t('Independent publisher · Verify the source before installing.','Desarrollador independiente · Comprueba el origen antes de instalar.'):t('No active releases','Sin versiones activas');
  for(const m of entries){
   const b=document.createElement('button'),status=document.createElement('small');
   b.textContent=m.artifact.name+' · '+m.version+' · '+(m.artifact.bytes/1048576).toFixed(1)+' MiB';
   b.onclick=()=>saveRelease(async()=>{
    const result=await resolveSia(path+'/'+m.project,localStorage);
    if(JSON.stringify(result.checked.manifest)!==JSON.stringify(m))throw Error('Changed release');
    return result.pkg;
   },status);
   box.append(b,status);
  }
 }catch{if(id===generation)box.textContent=t('Catalog unavailable','Catálogo no disponible')}
});
