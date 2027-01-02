import {inspectApk,apkReleaseHint} from './apk-info.mjs';
import {preview,paint,reviewCardState} from './card.mjs';
import {actions,saveChannel,clearChannels} from './dashboard.mjs';
import {releaseTrack,releaseTrackProject} from './manifest-schema.mjs';
import {publishSia,channelParts} from './sia-channel.mjs';
import {onApprovalReturn} from './approval.mjs';
import {uploadStore} from './upload-checkpoint.mjs';
import {beginPublisher,finishPublisher,accountCapacity,storagePlan,requiredStorage,publishArtifact} from './publisher.mjs';
import {loadSia} from './sdk.mjs';
import {publishBinaryUpgrade,rememberPublisherBase,previousPublisherBase,clearPublisherBases} from './binary-publish.mjs';
import {binaryDeltaLimit} from './binary-delta.mjs';
import {compareVersions} from './estimate.mjs';
import {binaryReviewPlan} from './binary-review.mjs';
import {createVault,unlock} from './vault.mjs';
import {normalizeManifest} from './manifest-schema.mjs';
const $=id=>document.getElementById(id);
let es=false;
try{es=localStorage.getItem('boknex-language')==='es'}catch{}
const t=(a,b)=>es?b:a;
function showExpiry(){
 const time=$('publishedUntil');
 if(time.dateTime)time.textContent=new Date(time.dateTime).toLocaleString(es?'es-ES':'en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
}
function render(){
 showExpiry();
 document.documentElement.lang=t('en','es');
 for(const el of document.querySelectorAll('[data-i]'))el.textContent=t(...el.dataset.i.split('|'));
 $('removeFile').setAttribute('aria-label',t('Remove file','Quitar archivo'));
 $('lang').textContent=t('Español','English');
}
if(location.hostname==='127.0.0.1'){
 $('copyPrivate').dataset.i='Copy download code|Copiar código de descarga';
 $('copySia').dataset.i='Copy update code|Copiar código de actualización';
 $('share').hidden=true;
 $('share').closest('details').querySelector('summary').dataset.i='Backup|Copia de seguridad';
}
render();
$('lang').onclick=()=>{es=!es;render();trialText();displayProjects();if($('file').files[0]&&!metadata)$('file').onchange();if(!$('review').hidden&&!started)changeMode();try{localStorage.setItem('boknex-language',t('en','es'))}catch{}};
const say=(a,b)=>$('notice').textContent=t(a,b);
$('openSia').onsubmit=e=>{
 e.preventDefault();
 const ref=$('siaCode').value.trim().split('#');
 try{
  if(ref.length!==2)throw Error();
  if(ref[1].startsWith('sia='))channelParts(ref[1].slice(4));
  else if(!/^package=[A-Za-z0-9_-]{1,8183}$/.test(ref[1]))throw Error();
  $('siaCode').value='';
  location.assign('./receive.html#'+ref[1]);
 }catch{say('Invalid Sia link.','Enlace de Sia no válido.')}
};
const show=id=>{
 const step={choose:0,identity:1,backup:1,approval:1,review:2,done:3}[id];
 for(const [i,el] of [...$('steps').children].entries()){
  if(i===step)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
  el.classList.toggle('past',i<step);
 }
 $(id).hidden=false;
 if(id==='backup')$(id).scrollIntoView({block:'nearest'});else window.scrollTo(0,0);
};
function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
let quota=0n,metadata,file,session,identity,account,started=false,binaryBase=null,binaryEstimate=null;
function amount(n){
 const unit=n>=2**30?'GiB':n>=2**20?'MiB':n>=1024?'KiB':'B';
 const scale={GiB:2**30,MiB:2**20,KiB:1024,B:1}[unit];
 return (n/scale).toLocaleString(es?'es-ES':'en-US',{maximumFractionDigits:2})+' '+unit;
}
function plan(file){
 const p=storagePlan(file.size);
 return [t('Storage','Espacio')+' '+amount(p.logicalBytes),
 t('Estimated upload','Subida estimada')+' '+amount(p.encodedBytes),
 t('Verification download','Descarga de verificación')+' '+amount(p.verificationReadBytes)].join(' · ');
}
$('seq').oninvalid=()=>{$('moreRelease').open=true};
const edited=new Set();
let attachment,publicUpdate,apkInfo=null;
const isApk=file=>!!file&&/\.apk$/i.test(file.name);
function showApk(chosen){
 $('apkMeta').hidden=!isApk(chosen);
 $('apkName').textContent=apkInfo?.label||apkInfo?.packageName||'';
 $('apkVersion').textContent=apkInfo?[apkInfo.versionName,apkInfo.versionCode!==null?t('Build ','Compilación ')+apkInfo.versionCode:''].filter(Boolean).join(' · '):'';
 $('apkIcon').hidden=!apkInfo?.icon;
 if(apkInfo?.icon)$('apkIcon').src=apkInfo.icon;else $('apkIcon').removeAttribute('src');
 $('apkStatus').textContent=apkInfo===undefined?t('Reading APK on this device…','Leyendo APK en este dispositivo…'):apkInfo===null?t('Could not read APK details. Review project and version.','No se pudieron leer los datos. Revisa proyecto y versión.'):apkInfo.signature==='present-unverified'?t('APK signing data found, not verified. Boknex signs the release separately.','Datos de firma APK presentes, sin verificar. Boknex firma la publicación por separado.'):t('APK signature not verified. Boknex signs the release separately.','Firma APK sin verificar. Boknex firma la publicación por separado.');
}
$('track').onchange=()=>{
 const id=$('project');
 try{id.value=releaseTrackProject(id.value.replace(/--beta$/,''),$('track').value)}
 catch{$('track').value=releaseTrack(id.value);$('releaseEdit').open=true;id.focus();return}
 edited.delete('seq');
 id.dispatchEvent(new Event('input'));id.dispatchEvent(new Event('change'));
 const prior=recent().find(r=>r.project===id.value);
 $('seq').value=(prior?.sequence||0)+1;
 summarize();
};
function summarize(){
 $('track').value=releaseTrack($('project').value);
 const project=$('project').value,version=$('version').value;
 $('releaseSummary').textContent=(project||t('Project name','Nombre del proyecto'))+(version?' · v'+version:'');
}
for(const id of ['project','version','seq']){
 $(id).addEventListener('invalid',()=>{$('releaseEdit').open=true});
 $(id).addEventListener('input',summarize);
}
$('removeFile').onclick=()=>{
 if(metadata)return;
 $('file').value='';edited.clear();$('file').onchange();
 say('','');$('file').focus();
};
const isPublic=()=>$('byCatalog').checked;
const drop=$('dropZone');
drop.ondragover=e=>{e.preventDefault();if(!$('file').disabled)drop.style.background='#204437'};
drop.ondragleave=()=>drop.style.background='';
drop.ondrop=e=>{
 e.preventDefault();drop.ondragleave();
 if($('file').disabled||metadata)return;
 if(e.dataTransfer.files.length!==1){$('removeFile').click();say('Choose one file.','Elige un solo archivo.');return}
 $('file').files=e.dataTransfer.files;
 $('file').onchange();
};
$('project').addEventListener('change',()=>{
 const file=$('file').files[0];
 if(!file)return;
 const hint=apkReleaseHint(releaseFilename(file.name),recent(),$('project').value,apkInfo);
 for(const id of ['version','seq'])if(!edited.has(id))$(id).value=hint[id];
 summarize();
});
for(const id of ['project','version','seq'])$(id).addEventListener('input',()=>edited.add(id));
$('file').addEventListener('cancel',()=>{
 if(!metadata&&!$('file').files.length){publicUpdate=null;edited.clear();$('releaseEdit').hidden=true}
});
$('file').onchange=()=>{
 const chosen=$('file').files[0];
 if(chosen!==attachment){
  if(attachment){edited.clear();file=null}
  attachment=chosen;apkInfo=isApk(chosen)?undefined:null;$('notes').value='';
  if(isApk(chosen))inspectApk(chosen).then(info=>{if(attachment===chosen&&$('file').files[0]===chosen&&!metadata){apkInfo=info;$('file').onchange()}});
  $(chosen&&publicUpdate&&publicUpdate===$('project').value?'byCatalog':'byLink').checked=true;
  publicUpdate=null;
  $('releaseEdit').open=$('moreRelease').open=false;
  say('','');
 }
 $('trial').hidden=$('openCodes').hidden=$('history').hidden=!!chosen;
 if(!chosen)$('history').hidden=!recent().length;
 $('removeFile').hidden=!chosen;
 $('releaseEdit').hidden=true;
 showApk(chosen);
 const title=drop.querySelector('span');
 title.textContent=chosen?.name||t(...title.dataset.i.split('|'));
 drop.querySelector('small').textContent=chosen?amount(chosen.size):t(...drop.querySelector('small').dataset.i.split('|'));
 $('cost').open=false;$('space').textContent='';
 if(chosen)try{
 const size=requiredStorage(chosen.size,isPublic());
 $('space').textContent=amount(size)+t(' of Sia storage',' de espacio en Sia');
 }catch{$('cost').open=true;$('space').textContent=t('Invalid size','Tamaño no válido')}

 $('estimate').hidden=!chosen;
 $('audience').hidden=$('cost').hidden=true;
 $('continueFile').disabled=true;
 if(!chosen){$('plan').textContent='';return}
 const target=releaseFilename(chosen.name);
 $('publicName').hidden=target===chosen.name;
 $('publicName').textContent=target?t('Download name: ','Nombre de descarga: ')+target:t('Rename this file using a short name and a valid extension.','Usa un nombre corto y una extensión válida.');
 if(!target){
  if(/[.]boknex$/i.test(chosen.name.trim()))$('publicName').textContent=t('Keep this access file private. Choose your app instead.','Guarda este archivo de acceso en privado. Elige tu aplicación.');
  $('plan').textContent='';return
 }
 say('','');
 const hint=apkReleaseHint(target,recent(),edited.has('project')?$('project').value:'',apkInfo);
 for(const id of ['project','version','seq'])if(!edited.has(id))$(id).value=hint[id];
 summarize();
 $('cost').hidden=false;
 $('releaseEdit').hidden=false;
 if(!$('project').value||(isApk(chosen)&&apkInfo===null)||(apkInfo&& !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(apkInfo.versionName||'')))$('releaseEdit').open=true;
 try{$('plan').textContent=plan(chosen)+($('byCatalog').checked?' · '+amount(requiredStorage(chosen.size,true)-requiredStorage(chosen.size))+t(' extra for catalog and updates',' adicionales para catálogo y actualizaciones'):'');$('audience').hidden=false;$('continueFile').disabled=isApk(chosen)&&apkInfo===undefined}
 catch{$('plan').textContent=t('Choose a nonempty file up to 20 GiB.','Elige un archivo de 1 byte a 20 GiB.')}
};
$('shareMode').onchange=()=>{if(metadata)changeMode();else $('file').onchange()};
$('release').onsubmit=e=>{
 e.preventDefault();
 if(window.top!==window.self||metadata)return;
 try{
  file=publicationFile($('file').files[0]);plan(file);
  const m={schema:1,project:$('project').value,version:$('version').value,sequence:Number($('seq').value),expiresAt:new Date(Date.now()+86400000).toISOString()};
  if(!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(m.version)){
   $('releaseEdit').open=true;$('version').focus();say('Use a version like 1.2.0.','Usa una versión como 1.2.0.');return;
  }
  const notes=$('notes').value.trim();
  if(new TextEncoder().encode(notes).length>1024){
   $('releaseEdit').open=$('moreRelease').open=true;$('notes').focus();say('Shorten release notes (1024 bytes).','Acorta las novedades (1024 bytes).');return;
  }
  if(notes)Object.assign(m,{schema:2,details:{notes,platform:'any',architecture:'any'}});
  normalizeManifest({...m,artifact:{name:file.name,bytes:file.size,sha256:'0'.repeat(64),sharingSeed:'0'.repeat(64),objectId:'pending',indexer:'https://sia.storage'}});
  if(recent().some(r=>r.project===m.project&&m.sequence<=r.sequence)){
   $('releaseEdit').open=$('moreRelease').open=true;$('seq').focus();
   say('Increase the release number.','Aumenta el número de publicación.');return;
  }
  metadata=m;$('trial').hidden=$('openCodes').hidden=true;$('history').hidden=true;$('choose').hidden=true;
  for(const field of $('release').elements)if(field.name!=='visibility')field.disabled=true;
  $('picked').textContent=file.name+' · '+metadata.project+' · v'+metadata.version;
  $('selection').hidden=false;
  const updating=recent().some(row=>row.project===metadata.project);
  $('first').hidden=$('accessIntro').hidden=updating;
  $('returning').classList.toggle('update',updating);
  $('first').open=!recent().length;
  $('returning').open=!$('first').open;
  $('resumeHint').hidden=file.size<=41943040;
  say('','');show('identity');
 }catch{say('Check the file name (letters, digits, dot, dash or underscore), size and version (1.0.0).','Revisa nombre de archivo (letras sin acentos, números, punto o guion), tamaño y versión (1.0.0).')}
};
$('editRelease').onclick=()=>{
 if(session||started||$('create').disabled||$('connect').disabled)return;
 clearBackup();$('password').value=$('pass').value=$('vault').value='';
 $('identity').hidden=$('selection').hidden=true;
 metadata=null;identity=null;
 for(const field of $('release').elements)field.disabled=false;
 displayProjects();say('','');show('choose');$('releaseEdit').open=true;$('project').focus();
};
let backup,prepared;
function clearBackup(){
 backup=prepared=null;
 $('backup').hidden=true;$('saved').checked=false;$('nextAccess').disabled=true;
 $('first').hidden=$('returning').hidden=false;
}
$('first').ontoggle=()=>{if($('first').open)$('returning').open=false};
$('returning').ontoggle=()=>{if($('returning').open)$('first').open=false};
$('saved').onchange=()=>{$('nextAccess').disabled=!$('saved').checked};
$('again').onclick=()=>{if(backup)save(backup,'boknex-access.boknex')};
$('nextAccess').onclick=()=>{if(prepared&&$('saved').checked)return connect(prepared)};
$('create').onclick=async()=>{
 if(!metadata||session||backup||$('first').hidden||$('create').disabled)return;
 if($('pass').value.length<12)return say('Use at least 12 characters.','Usa al menos 12 caracteres.');
 $('create').disabled=true;
 try{
  say('Preparing access…','Preparando acceso…');
  const password=$('pass').value;
  $('pass').disabled=true;
  const vault=await createVault(await loadSia(),password);
  const fresh=await unlock(vault,password);
  save(vault,'boknex-access.boknex');
  backup=vault;prepared=fresh;
  $('first').hidden=$('returning').hidden=true;
  $('saved').checked=false;$('nextAccess').disabled=true;
  say('','');show('backup');
 }catch{say('Could not create access. Check your connection and use a recent browser.','No se pudo crear el acceso. Revisa la conexión y usa un navegador reciente.')}
 finally{$('pass').disabled=false;$('pass').value='';$('create').disabled=false}
};
$('pass').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('create').click()}
};
const vaultDrop=$('vaultDrop');
vaultDrop.ondragover=e=>{e.preventDefault();vaultDrop.classList.add('over')};
vaultDrop.ondragleave=()=>vaultDrop.classList.remove('over');
vaultDrop.ondrop=e=>{
 e.preventDefault();vaultDrop.ondragleave();
 if($('identity').hidden||$('connect').disabled||backup)return;
 if(e.dataTransfer.files.length!==1){
  $('vault').value=$('password').value='';
  return say('Choose one access file.','Elige un solo archivo de acceso.');
 }
 $('vault').files=e.dataTransfer.files;
 $('vault').onchange();
};
$('vault').onchange=()=>{
 const selected=$('vault').files[0];
 if(selected&&(!/\.boknex$/i.test(selected.name)||selected.size<64||selected.size>4096)){
  $('vault').value=$('password').value='';
  return say('Choose boknex-access.boknex from your downloads.','Busca boknex-access.boknex en tus descargas.');
 }
 if($('vault').files.length){say('','');$('password').focus()}
};
$('password').onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('connect').click()}
};
$('connect').onclick=()=>{
 if(!$('vault').files.length){$('vault').focus();return say('Choose your access file.','Elige tu archivo de acceso.')}
 if(!$('password').value){$('password').focus();return say('Enter your password.','Escribe tu contraseña.')}
 return connect(null);
};
async function connect(fresh){
 if(session||!metadata||$('create').disabled||$('connect').disabled)return;
 $('connect').disabled=$('create').disabled=true;
 try{
  say('Opening access file…','Abriendo archivo…');
  $('nextAccess').disabled=$('saved').disabled=true;
  identity=fresh??await unlock($('vault').files[0],$('password').value);
  $('password').value='';
  try{checkUpdate(recent().find(r=>r.project===metadata.project),metadata,identity.signer.publicPem)}
  catch{identity=null;clearBackup();$('first').hidden=$('returning').classList.contains('update');$('returning').open=true;$('saved').disabled=false;$('connect').disabled=$('create').disabled=false;say('Use the original access file or edit the release number.','Usa el archivo de acceso original o edita el número de publicación.');return}
  say('Contacting Sia…','Contactando con Sia…');
  session=await beginPublisher();
  clearBackup();$('approve').href=session.url;
  $('vault').disabled=$('password').disabled=true;
  $('identity').hidden=true;$('editRelease').hidden=true;say('','');show('approval');
 }catch{
  if(identity)say('Could not connect to Sia. Check your connection and retry.','No se pudo conectar con Sia. Revisa tu conexión y vuelve a intentarlo.');
  else{say('Check the access file and password.','Revisa el archivo de acceso y la contraseña.');$('password').focus()}
  $('saved').disabled=false;$('nextAccess').disabled=!$('saved').checked;
  identity=null;$('password').value='';$('connect').disabled=$('create').disabled=false;
 }
};
onApprovalReturn($('approve'),$('finish'),document,window);
$('finish').onclick=async()=>{
 if(!session||started||$('approval').hidden||$('finish').disabled)return;
 $('finish').disabled=true;
 try{
  say('Checking Sia approval…','Comprobando autorización…');
  account??=await finishPublisher(session,identity.phrase);
  identity.phrase='';
  const capacity=accountCapacity(await account.account());
  if(!capacity||file.size>capacity.browserMaxBytes){
   say('Insufficient space or account unavailable. No upload started.','Espacio insuficiente o cuenta no disponible. No se inició la subida.');$('finish').disabled=false;return;
  }
  quota=capacity.usableBytes;
  binaryBase=file.size<=binaryDeltaLimit?await previousPublisherBase(metadata,identity.signer):null;
  binaryEstimate=null;
  if(binaryBase){
   say('Comparing versions on this device…','Comparando versiones en este dispositivo…');
   try{binaryEstimate=await compareVersions(binaryBase.baseFile,file)}catch{}
  }
  $('binaryOpt').checked=binaryEstimate?.mode==='delta';
  $('reviewAudience').append($('audience'));$('shareMode').disabled=false;changeMode();
  $('consent').checked=false;$('publish').disabled=true;
  $('approval').hidden=true;show('review');say('','');
 }catch(err){
  $('finish').disabled=false;
  if(err.code==='PHRASE_MISMATCH')say('Reopen this page with the original access file.','Vuelve a abrir la página con tu archivo de acceso original.');
  else say('Check approval in Sia and try again.','Comprueba la autorización en Sia y vuelve a intentarlo.');
 }
};
let draftCard,previewId=0,previewFailed=false;
const currentCard=()=>reviewCardState({publicMode:isPublic(),description:$('cardText').value,selected:$('shots').files.length,prepared:draftCard,failed:previewFailed});
function drawCard(state){
 const status=$('cardStatus');status.dataset.state=state.status;
 status.textContent=state.status==='pending'?t('Preparing screenshots…','Preparando capturas…'):state.status==='invalid'?t('Choose valid images or remove them.','Elige imágenes válidas o quítalas.'):state.status==='ready'?t('Preview ready · extra Sia storage included in total.','Vista previa lista · espacio extra incluido en el total.'):t('No preview added.','Sin ficha añadida.');
 $('clearShots').hidden=!$('shots').files.length;
 const target=$('preview');target.hidden=!state.card;paint(target,state.card||{description:'',images:[]});
}
$('clearShots').onclick=()=>{$('shots').value='';previewId++;draftCard=null;previewFailed=false;changeMode()};
$('cardText').oninput=()=>changeMode();
$('binaryOpt').onchange=()=>changeMode();
$('shots').onchange=async()=>{
 const id=++previewId;
 draftCard=null;previewFailed=false;
 changeMode();
 try{
  const result=await preview([...$('shots').files],'');
  if(id!==previewId)return;
  draftCard=result;changeMode();
 }catch{
  if(id!==previewId)return;
  previewFailed=true;changeMode();
  say('Choose up to two PNG, JPEG or WebP files, 8 MiB each.','Elige hasta dos PNG, JPEG o WebP de 8 MiB cada uno.');
 }
};
function changeMode(){
 $('appCard').hidden=!isPublic();
 say('','');
 const state=currentCard();drawCard(state);
 const card=!!state.card;
 const review=binaryReviewPlan({fileBytes:file.size,publicMode:isPublic(),card,estimate:binaryBase?binaryEstimate:null,quota,checked:$('binaryOpt').checked});
 $('binaryOption').hidden=!review.eligible;
 $('binaryOpt').disabled=!review.available;
 $('binaryOpt').checked=review.selected;
 const estimate=$('binaryEstimate');
 estimate.hidden=!(isPublic()&&binaryBase);
 estimate.textContent='';
 if(!estimate.hidden){
  if(review.eligible){
   const percent=(binaryEstimate.savedBytes/binaryEstimate.fullBytes).toLocaleString(es?'es-ES':'en-US',{style:'percent',maximumFractionDigits:1});
   estimate.textContent=t('Exact previous file: ','Archivo anterior exacto: ')+amount(binaryEstimate.transferBytes)+' / '+amount(binaryEstimate.fullBytes)+' · '+percent+t(' less download',' menos descarga')+' · '+t('Extra Sia storage: ','Espacio extra en Sia: ')+amount(review.extra);
   if(!review.available)estimate.textContent+=' · '+t('Not enough space for patch','No hay espacio para el parche');
  }else if(binaryEstimate?.mode==='identical')estimate.textContent=t('Same file. No smaller update needed.','Mismo archivo. No hace falta un parche.');
  else if(binaryEstimate?.mode==='full')estimate.textContent=t('Full file is preferable. No extra storage for a patch.','Conviene el archivo completo. Sin espacio extra para parche.');
  else estimate.textContent=t('Could not compare locally. Full file only.','No se pudo comparar en local. Solo archivo completo.');
 }
 const {required,left}=review;
 $('summary').textContent=[amount(required)+t(' of Sia storage',' de espacio en Sia'),left<0n?t('Insufficient space','Falta espacio'):amount(Number(left))+t(' left after upload',' libres tras la subida')].join(' · ');
 $('consent').checked=false;$('consent').disabled=left<0n||state.blocked;$('publish').disabled=true;
 $('repoFields').hidden=!isPublic();
 $('recheck').hidden=left>=0n&&!(review.eligible&&!review.available);
}

$('recheck').onclick=async()=>{
 if(!account||started||$('review').hidden||$('recheck').disabled)return;
 $('recheck').disabled=$('shareMode').disabled=true;
 try{
  const fresh=accountCapacity(await account.account());
  if(!fresh)throw Error();
  quota=fresh.usableBytes;changeMode();
 }catch{say('Could not check storage. Try again.','No se pudo consultar el espacio. Vuelve a intentarlo.')}
 finally{$('recheck').disabled=$('shareMode').disabled=false}
};
$('consent').onchange=()=>{$('publish').disabled=started||$('consent').disabled||!$('consent').checked||currentCard().blocked};
$('publish').onclick=async()=>{
 if(started||!account||$('review').hidden||$('consent').disabled||!$('consent').checked)return;
 const publicMode=isPublic(),state=currentCard();
 if(state.blocked){say('Finish the preview or remove the screenshots.','Termina la ficha o quita las capturas.');return}
 const card=state.card||undefined;
 $('shots').disabled=$('cardText').disabled=$('clearShots').disabled=true;
 $('shareMode').disabled=true;
 started=true;$('consent').disabled=$('publish').disabled=true;
 const warn=e=>{e.preventDefault();e.returnValue=true};
 window.addEventListener('beforeunload',warn);
 let store;
 try{
  metadata.expiresAt=new Date(Date.now()+(publicMode?30:1)*86400000).toISOString();
  if(file.size>41943040){
   try{store=await uploadStore()}catch{
    say('Enable browser storage and reload to upload large files.','Activa el almacenamiento del navegador y recarga para subir archivos grandes.');
    return;
   }
  }
  const confirmResume=n=>confirm(es?'¿Reanudar desde '+n/1048576+' MiB?':'Resume from '+n/1048576+' MiB?');
  const allowBinary=publicMode&&!!binaryBase&&$('binaryOpt').checked&&!$('binaryOpt').disabled;
  const publishOptions={card,includeListing:publicMode,store,confirmResume,lib:session.sdk,account,file,metadata,signer:identity.signer,profile:'one-slab',onProgress:m=>{
   if(m.startsWith('Saved '))say(m,'Guardado '+m.slice(6));
   else if(m.startsWith('Hash'))say('Checking file '+m.slice(5),'Comprobando archivo '+m.slice(5));
   else if(m.startsWith('Uploading'))say(m,'Subiendo a Sia · '+(m.match(/\d+/)?.[0]||0)+' fragmentos');
   else say(m,'Verificando la copia en Sia '+(m.match(/\d+%/)?.[0]||'…'));
  }};
  const {envelope,publicPem,binary}=allowBinary?await publishBinaryUpgrade({...publishOptions,...binaryBase,allowBinary:true}):await publishArtifact(publishOptions);
  const blob=new Blob([JSON.stringify({schema:1,envelope,publicPem})],{type:'application/json'});
  const code=btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({schema:1,envelope,publicPem})))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  if(code.length<=8183){
   $('share').href='./#prepare='+code;
   $('share').hidden=location.hostname==='127.0.0.1';
   $('copyPrivate').hidden=publicMode;
   $('copyPrivate').onclick=async()=>{
    if(Date.now()>=Date.parse(envelope.manifest.expiresAt)){say('Link expired.','Enlace caducado.');return}
    const local=location.hostname==='127.0.0.1';
     const link=local?'#package='+code:new URL('./receive.html#package='+code,location.href).href;
    try{
     await navigator.clipboard.writeText(link);
     if(local)return say('Code copied. Paste it in Studio → Open a download or catalog code.','Código copiado. Pégalo en Studio → Abrir código de descarga o catálogo.');
     say('Download link copied.','Enlace de descarga copiado.');
    }catch{
     const box=$('manualCopy');box.value=link;box.hidden=false;box.select();
     say('Copy the selected text and share it privately.','Copia el texto seleccionado y compártelo en privado.');
    }
   };
  }else $('save').closest('details').open=true;
  $('save').onclick=()=>save(blob,metadata.project+'-'+metadata.sequence+'.json');
  const published=envelope.manifest;
  $('publishedFile').textContent=published.artifact.name+' · v'+published.version+' · '+amount(published.artifact.bytes);
  $('publishedUntil').dateTime=published.expiresAt;showExpiry();
  $('review').hidden=true;$('selection').hidden=true;say('','');show('done');
  try{rememberRelease(localStorage,envelope.manifest,publicPem);
   const row=recent().find(r=>r.project===metadata.project),report=pilotSummary(row);
   if(report){
    $('pilotText').value=report;$('pilotText').onclick=()=>$('pilotText').select();
    $('pilotDraft').onclick=()=>window.open(pilotDraft(row),'_blank','noopener,noreferrer');
    $('pilot').hidden=false;
   }
  }catch{say('Save the package. Local history unavailable.','Guarda el paquete. Historial local no disponible.')}
  if(publicMode){
   $('channelSteps').hidden=false;
   const out=$('channelStatus');
   $('copySia').hidden=$('copyCatalog').hidden=true;
   out.textContent=t('Verifying your Sia catalog…','Verificando tu catálogo de Sia…');
   try{
    const path=await publishSia({account,lib:session.sdk,pkg:{schema:1,envelope,publicPem},store:localStorage});
    try{saveChannel(localStorage,envelope.manifest,publicPem,path)}catch{}
    $('copyPrivate').hidden=true;
    const link=ref=>async()=>{
     const url=location.hostname==='127.0.0.1'?'#sia='+ref:new URL('./receive.html#sia='+ref,location.href).href;
     try{await navigator.clipboard.writeText(url);out.textContent=t('Link copied','Enlace copiado')}catch{out.textContent=url}
    };
    $('copySia').onclick=link(path);
    $('copyCatalog').onclick=link(path.split('/').slice(0,2).join('/'));
    $('copySia').hidden=$('copyCatalog').hidden=false;
    out.textContent=t('Available on Sia','Disponible en Sia')+(binary?' | '+Math.round(100*binary.saved/published.artifact.bytes)+t('% smaller update','% menos descarga al actualizar'):'');
   if(file.size<=binaryDeltaLimit)await rememberPublisherBase({schema:1,envelope,publicPem},file).catch(()=>false);
   }catch{$('copyPrivate').hidden=code.length>8183;out.textContent=t('File uploaded. Catalog not confirmed. Check your Sia storage before retrying.','Archivo subido. Catálogo sin confirmar. Revisa el almacenamiento en Sia antes de reintentar.')}
  }else if(location.hostname!=='127.0.0.1')offerListing(envelope,identity.signer);
 }catch(error){
  if(error?.code==='LISTING_SIZE'){
   say('Public listing too long. Restart with shorter notes or file name. Nothing uploaded.','Ficha demasiado larga. Reinicia con un nombre o notas más cortos. No se subió nada.');return;
  }
  if(error?.code==='CAPACITY'&&typeof error.available==='bigint'){
   quota=error.available;started=false;$('shots').disabled=$('cardText').disabled=$('clearShots').disabled=false;$('shareMode').disabled=false;changeMode();
   return;
  }
  say('Publication stopped. Check storage in Sia before retrying. An uploaded file may still use space.','Publicación detenida. Revisa el almacenamiento en Sia antes de repetir. El archivo puede seguir ocupando espacio.');
 }finally{store?.close();window.removeEventListener('beforeunload',warn);if(started){identity=null;account?.free?.();session=null;account=null}}
};

import {intake} from './intake.mjs';
import {catalogDraft,eligible} from './catalog-draft.mjs';

function offerListing(release,signer){
 const allowed=eligible(release.manifest.artifact);
 $('listing').hidden=false;
 $('copyOption').hidden=!allowed;$('onlyListing').hidden=allowed;
 $('allowCopy').checked=false;
 const project=release.manifest.project;
 const fields=listingFields(recent(),project,signer.publicPem);
 for(const [id,value] of Object.entries(fields))$(id).value=value;
 $('url').onchange=()=>{
  const parts=$('url').value.trim().match(/^https:\/\/github\.com\/([A-Za-z0-9-]+)\/[A-Za-z0-9_.-]+$/);
  if(parts&&!$('author').value)$('author').value=parts[1];
 };
 let generation=0;
 const reset=()=>{
  generation++;$('exportRequest').hidden=true;$('exportRequest').onclick=null;$('issue').hidden=true;$('issue').removeAttribute('href');$('listingStatus').textContent='';
 };
 $('listingForm').oninput=reset;
 $('listingForm').onsubmit=async e=>{
  e.preventDefault();reset();
  const ticket=generation;
  const values=Object.fromEntries(['title','author','url','description'].map(id=>[id,$(id).value.trim()]));
  try{
   const {title:name,author,url,description}=values;
   const draft=await catalogDraft({name,author,url,description},{release,signer,authorizeCopy:allowed&&$('allowCopy').checked});
   if(ticket!==generation)return;
   let note='';
   if(draft.proof){
    $('listingStatus').textContent=t('Checking catalog…','Comprobando catálogo…');
    const status=await intake(draft.proof).catch(()=>'offline');
    if(ticket!==generation)return;
    const message={
     stale:t('Increase the release number before submitting.','Aumenta el número de publicación antes de enviar.'),
     project:t('This project ID is taken. Choose another.','El identificador ya existe. Elige otro.'),
     identity:t('Check the original project ID and publisher key.','Comprueba el identificador original y la clave del desarrollador.'),
     reserved:t('Existing listing. Ask for publisher review.','Ficha existente. Solicita revisión del desarrollador.'),
     offline:t('Catalog check unavailable. Retry before submitting.','Catálogo no disponible. Reintenta antes de enviar.')
    }[status];
    if(message){
     $('listingStatus').textContent=message;
     if(status==='offline'||status==='reserved'){
      $('exportRequest').hidden=false;
      $('exportRequest').onclick=()=>save(new Blob([JSON.stringify(draft.proof,null,2)],{type:'application/json'}),'public-review.json');
     }
     return;
    }
    note=status==='update'?t('Update','Actualización'):t('New publisher review','Revisión inicial');
   }
   try{rememberListing(localStorage,project,signer.publicPem,{name,author,url,description})}catch{}
   $('listingStatus').textContent=draft.preview+(draft.proof?' · '+release.manifest.artifact.name+' · '+release.manifest.version+' · '+note:' · '+t('Listing only','Solo ficha'));
   $('exportRequest').hidden=false;
   $('exportRequest').onclick=()=>save(new Blob([JSON.stringify(draft.proof??{name,author,url,description},null,2)],{type:'application/json'}),'public-review.json');
   $('issue').href=draft.href;$('issue').hidden=false;
  }catch{
   if(ticket===generation)$('listingStatus').textContent=t('Check the public URL and use plain text without contact details. If the release expired, request a listing only.','Revisa la URL pública y usa texto sin datos de contacto. Si la versión caducó, solicita solo la ficha.');
  }
 };
}

import {releaseFilename,publicationFile,projects,pilotSummary,pilotDraft,checkUpdate,rememberRelease,nextVersion,suggestRelease,rememberListing,listingFields} from './projects.mjs';
function recent(){
 try{return projects(localStorage)}catch{return []}
}
function displayProjects(){
 const list=$('mine');
 list.replaceChildren();
 const shortcut=$('recentApp');
 shortcut.hidden=true;shortcut.onclick=null;shortcut.textContent='';
 const rows=recent();
 $('history').hidden=!!metadata||!!attachment||!rows.length;
 for(const row of rows){
  const btn=document.createElement('button');
  btn.type='button';
  btn.textContent=row.project+' · v'+row.version+(Date.parse(row.expiresAt)<=Date.now()?t(' · Expired',' · Caducada'):'');
  btn.onclick=()=>{
   if(metadata)return;
   edited.clear();edited.add('project');$('byLink').checked=true;$('estimate').hidden=true;$('project').value=row.project;$('seq').value=row.sequence+1;
   $('version').value=nextVersion(row.version);
   $('file').value='';$('file').onchange();$('plan').textContent='';$('continueFile').disabled=true;$('history').open=false;publicUpdate=btn.dataset.publicProject;$('file').focus();$('file').click();
  };
  const card=document.createElement('article');
  btn.textContent=t('Update ','Actualizar ')+btn.textContent;
  card.append(btn);list.append(card);actions(card,row,t);
  if(row===rows[0]){
   shortcut.textContent=btn.textContent;
   shortcut.onclick=()=>btn.click();
   shortcut.hidden=false;
  }
 }
}
displayProjects();
$('forget').onclick=()=>{
 if(!confirm(t('Clear local project history? This does not revoke shares.','¿Borrar historial local? Los enlaces seguirán activos.')))return;
 clearChannels(localStorage);clearPublisherBases(localStorage).catch(()=>{});localStorage.removeItem('boknex-projects-v1');displayProjects();
};

import {rehearse} from './rehearse.mjs';
let run=0,trialResult=null,checkedFile=null;
function clearTrialFile(){checkedFile=null;$('useTrial').hidden=true}
function trialText(){
 const r=trialResult;
 if(!r)return;
 $('trialStatus').textContent=r.name+' · '+amount(r.bytes)+'\n'+t('Signature verified. A changed release was rejected. Nothing was published.','Firma verificada. Se rechazó una versión modificada. No se publicó nada.');
 $('trialHash').textContent=r.project+' · v'+r.version+' · SHA-256 '+r.sha256;
}
async function tryFile(input){
 const current=++run;clearTrialFile();
 trialResult=null;$('trialHash').textContent='';$('pilotLink').hidden=$('trialInfo').hidden=true;$('trialInfo').open=false;
 const out=$('trialStatus');
 out.textContent='';
 if(!input)return;
 if(/[.]boknex$/i.test(input.name.trim())){
  out.textContent=t('Keep your access file private. Choose an app.','Guarda tu archivo de acceso en privado. Elige una app.');return;
 }
 try{
  const result=await rehearse(input,n=>out.textContent=t('Checking ','Comprobando ')+n+'%',()=>{if(current!==run)throw Error()});
  if(current!==run)return;
  if(input===$('trialFile').files[0]){
   checkedFile=input;$('useTrial').hidden=false;
  }
  trialResult=result;trialText();$('pilotLink').hidden=$('trialInfo').hidden=false;
 }catch{
  if(current===run)out.textContent=t('Check the file name and size (1 byte to 20 GiB), or try a recent browser.','Revisa el nombre y tamaño (1 byte a 20 GiB) o usa un navegador reciente.');
 }
}
$('sample').onclick=()=>{
 $('trialFile').value='';
 return tryFile(new File(['Boknex Studio local signing example\n'],'Example-1.0.0.txt'));
};
$('trialFile').onchange=()=>tryFile($('trialFile').files[0]);
$('trial').querySelector('summary').onclick=()=>{
 if(!$('trial').open&&!metadata)$('sample').click();
};
$('trial').ontoggle=()=>{
 const trial=$('trial').open;
 $('choose').hidden=trial||!!metadata;
 if(!trial){clearTrialFile();run++;trialResult=null;$('trialFile').value='';$('trialHash').textContent='';$('trialStatus').textContent='';$('pilotLink').hidden=$('trialInfo').hidden=true}
};
$('useTrial').onclick=()=>{
 if(!checkedFile||checkedFile!==$('trialFile').files[0]||metadata||!$('trial').open)return;
 try{
  const transfer=new DataTransfer();transfer.items.add(checkedFile);
  $('file').files=transfer.files;
  if($('file').files[0]!==checkedFile)throw Error();
 }catch{
  $('trialStatus').textContent=t('Choose this file again in Studio.','Vuelve a elegir el archivo en Studio.');return;
 }
 edited.clear();$('byLink').checked=true;$('file').onchange();
 $('leaveTrial').click();$('choose').hidden=false;$('continueFile').focus();
};
$('leaveTrial').onclick=()=>{$('trial').open=false;history.replaceState(null,'',location.pathname)};
if(new URLSearchParams(location.search).has('try'))$('trial').open=true;
