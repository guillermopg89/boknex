import {compareRelease} from './preflight.mjs';
import {limit} from './inspect.mjs';
import {publicApp,inspectRequest} from './proof.js';
import {requestDraft,pilotSummary} from './request.js';
const savedLanguage=()=>{try{return localStorage.getItem('boknex-language')}catch{return null}};
function remember(value){try{localStorage.setItem('boknex-language',value)}catch{}}
import {normalizeManifest,exactKeys} from './manifest-schema.mjs';
const $=id=>document.getElementById(id),hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join(''),encode=s=>new TextEncoder().encode(s);
let en=savedLanguage()!=='es',link='',until=0,pending=0;
const t=(a,b)=>en?b:a;
const entries=[['Boknex Reader','boknex-reader','Apache-2.0'],['Caderazo','caderazo','Android'],['Bobak IPTV','bobak-iptv','Android']];
const rows=()=>{try{const a=JSON.parse(localStorage.getItem('studio-v1'));return Array.isArray(a)?a.slice(0,50):[]}catch{return []}};
function record(m,kind){
 const entry={project:m.project,version:m.version,sequence:m.sequence,bytes:m.artifact.bytes,kind};
 try{localStorage.setItem('studio-v1',JSON.stringify([entry,...rows().filter(x=>x.project!==m.project||x.sequence!==m.sequence||x.kind!==kind)].slice(0,50)))}catch{$('msg').textContent=t('No se pudo guardar el historial.','History unavailable.')}
 render();
}
function tab(id){
 for(const b of document.querySelectorAll('[data-tab]')){const active=b.dataset.tab===id;$(b.dataset.tab).hidden=!active;b.classList.toggle('active',active)}
 $('msg').textContent='';window.scrollTo(0,0);if(id==='studio')$('prepare').scrollIntoView({block:'start'});
}
function row(parent,name,info,button){
 const el=document.createElement('article'),i=document.createElement('i'),text=document.createElement('div'),desc=document.createElement('small');
 el.className='tile';i.innerHTML=name==='Caderazo'?'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M5 7q8 2 9 14M4 16Q17 15 18 5M9 4q2 8 12 9"/></svg>':name==='Bobak IPTV'?'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18v13H3zM8 21h8M10 9l4 2.5-4 2.5z"/></svg>':'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5"/></svg>';text.textContent=name;desc.textContent=info;text.append(desc);el.append(i,text);if(button)el.append(button);parent.append(el);
}
function render(){
 document.documentElement.lang=en?'en':'es';$('lang').textContent=t('English','Español');
 for(const e of document.querySelectorAll('[data-t]'))e.textContent=e.dataset.t.split('|')[+en];
 $('filter').placeholder=t('Buscar aplicación','Search apps');$('list').replaceChildren();$('rows').replaceChildren();
 for(const [name,id,info] of entries){
 if(!name.toLowerCase().includes($('filter').value.trim().toLowerCase()))continue;
 const reader=id==='boknex-reader',a=document.createElement(reader?'a':'button');
 if(reader){a.href='https://github.com/guillermopg89/boknex';a.textContent=t('Código','Source');a.className='action'}
 else{a.textContent=t('Preparar','Prepare');a.onclick=()=>{setProject(id);tab('studio')}}
 row($('list'),name,info+(reader?'':t(' · Ejemplo',' · Example')),a);
 }
 const history=rows();
 for(const r of history){
 const next=document.createElement('button');next.textContent='+1';next.title=t('Preparar otra versión','Prepare next release');next.setAttribute('aria-label',next.title+' '+r.project);
 next.onclick=()=>{setProject(r.project);$('version').focus()};
 row($('rows'),r.project+' · '+r.version,(r.kind==='draft'?t('Borrador','Draft'):t('Firma comprobada','Signature checked'))+' · #'+r.sequence,next);
 }
 $('clear').hidden=!history.length;
 $('stats').textContent=new Set(history.map(r=>r.project)).size+t(' proyectos · ',' projects · ')+history.length+t(' registros · ',' entries · ')+size(history.reduce((s,r)=>s+r.bytes,0));
}
function setProject(id){
 if(active)return;
 $('project').value=id;
 const prior=rows().filter(r=>r.project===id).sort((a,b)=>b.sequence-a.sequence)[0];
 $('seq').value=prior?prior.sequence+1:1;
 const version=prior?.version?.match(/^(\d+)\.(\d+)\.(\d+)$/);
 $('version').value=version?version[1]+'.'+version[2]+'.'+(Number(version[3])+1):prior?'':'0.1.0';
 $('artifact').value='';$('notes').value='';$('msg').textContent='';
}
$('clear').onclick=()=>{if(!confirm(t('¿Borrar el historial local?','Clear local history?')))return;localStorage.removeItem('studio-v1');render()};
$('lang').onclick=()=>{en=!en;remember(en?'en':'es');render()};$('filter').oninput=render;
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>tab(b.dataset.tab);
$('new').onclick=()=>{setProject($('project').value);tab('studio')};
let active=false;
function size(bytes){
 const unit=Math.min(3,Math.floor(Math.log2(Math.max(1,bytes))/10));
 return +(bytes/1024**unit).toFixed(2)+' '+['B','KiB','MiB','GiB'][unit];
}
function processFile(file){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./worker.mjs',{type:'module'});
  let paused=false;
  const meter=$('meter');
  meter.max=file.size;meter.value=0;
  function paint(){
   $('percent').textContent=(paused?t('En pausa','Paused'):t('Comprobando','Checking'))+' · '+Math.floor(meter.value/file.size*100)+'% · '+size(meter.value)+' / '+size(file.size);
   $('pause').textContent=paused?t('Continuar','Resume'):t('Pausar','Pause');
  }
  function finish(error,digest){
   worker.terminate();
   $('pause').onclick=$('stop').onclick=null;
   error?reject(Error(error)):resolve(digest);
  }
  $('pause').onclick=()=>{paused=!paused;worker.postMessage(paused?'pause':'resume');paint()};
  $('stop').onclick=()=>finish('cancel');
  worker.onerror=()=>finish('read');
  worker.onmessage=({data})=>{
   if(data.error)return finish('read');
   if(data.digest)return finish(null,data.digest);
   meter.value=data.bytes;paint();
  };
  paint();worker.postMessage(file);
 });
}
$('prepare').onsubmit=async e=>{
 e.preventDefault();
 if(active)return;
 $('prepare').append($('job'));const f=$('artifact').files[0];
 const fields=[...$('prepare').querySelectorAll('input,textarea,#export'),$('new')];
 $('msg').textContent='';
 try{
 if(!f||!f.size||f.size>limit)throw Error('size');
 const metadata={schema:2,project:$('project').value,version:$('version').value,sequence:Number($('seq').value),expiresAt:new Date(Date.now()+86400000).toISOString(),details:{notes:$('notes').value,platform:'any',architecture:'any'}};
 const artifact={name:f.name,bytes:f.size,sha256:'0'.repeat(64),indexer:'https://sia.storage',objectId:'pending',sharingSeed:'0'.repeat(64)};
 normalizeManifest({...metadata,artifact});
 active=true;fields.forEach(el=>el.disabled=true);$('job').hidden=false;
 const expectedArtifact={name:f.name,bytes:f.size,sha256:await processFile(f)};
 metadata.expiresAt=new Date(Date.now()+86400000).toISOString();
 const m=normalizeManifest({...metadata,artifact:{...expectedArtifact,indexer:'https://sia.storage',objectId:'pending',sharingSeed:'0'.repeat(64)}});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({metadata,expectedArtifact},null,2)],{type:'application/json'}));a.download=m.project+'-'+m.sequence+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 record(m,'draft');$('seq').value=m.sequence+1;$('msg').textContent=t('Borrador exportado. No se ha subido el archivo.','Draft exported. No upload occurred.');
 }catch(err){
 $('msg').textContent=err.message==='cancel'?t('Cancelado.','Cancelled.'):err.message==='size'?t('Elige un archivo de 1 byte a 20 GiB.','Choose a file between 1 byte and 20 GiB.'):err.message==='read'?t('No se pudo leer el archivo. Vuelve a seleccionarlo.','Could not read the file. Select it again.'):t('Revisa la versión, el proyecto y el nombre del archivo. Usa letras sin acentos, números, puntos, guiones o guiones bajos.','Check the version, project and file name. Use plain letters, numbers, dots, hyphens or underscores.');
 }finally{active=false;fields.forEach(el=>el.disabled=false);$('job').hidden=true}
 $('msg').scrollIntoView({block:'center'});
};
async function openPackage(promise){
 const token=++pending;link='';$('ready').hidden=true;$('qr').hidden=true;$('msg').textContent='';
 try{
 const p=await promise;exactKeys(p,['schema','envelope','publicPem']);exactKeys(p.envelope,['manifest','signature']);
 if(p.schema!==1||typeof p.publicPem!=='string'||p.publicPem.length>1024||!/^-----BEGIN PUBLIC KEY-----\s+[A-Za-z0-9+/=\s]+-----END PUBLIC KEY-----\s*$/.test(p.publicPem))throw Error();
 const m=normalizeManifest(p.envelope.manifest),sig=p.envelope.signature;
 if(typeof sig!=='string'||!/^[a-f0-9]{128}$/.test(sig)||m.artifact.indexer!=='https://sia.storage'||/^0+$/.test(m.artifact.sharingSeed)||Date.parse(m.expiresAt)<=Date.now())throw Error();
 const spki=Uint8Array.from(atob(p.publicPem.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('spki',spki,'Ed25519',false,['verify']);
 if(!await crypto.subtle.verify('Ed25519',key,Uint8Array.from(sig.match(/../g),s=>parseInt(s,16)),encode(JSON.stringify(m))))throw Error();
 const fp=hex(await crypto.subtle.digest('SHA-256',spki));
 const code=btoa(String.fromCharCode(...encode(JSON.stringify(p)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 if(code.length>8183||token!==pending)throw Error();
 until=Date.parse(m.expiresAt);link='https://guillermopg89.github.io/boknex/portal/receive.html#package='+code;
 $('result').textContent=m.artifact.name+' · '+m.version+' · '+size(m.artifact.bytes);
 $('signingInfo').textContent=m.project+' · SHA-256 (SPKI) '+fp;
 $('ready').hidden=false;record(m,'signed');
 }catch{if(token===pending)$('msg').textContent=t('Paquete inválido, alterado o caducado.','Invalid, modified or expired package.')}
}
$('signed').onchange=()=>{const f=$('signed').files[0];openPackage(f&&f.size<16384?f.text().then(JSON.parse):Promise.reject())};
for(const id of ['copy','send','code'])$(id).onclick=async()=>{
 if(!link||Date.now()>=until){$('ready').hidden=true;$('msg').textContent=t('Enlace caducado','Expired link');return}
 try{
 if(id==='code'){
 if(link.length>2300)throw Error();
 const qr=qrcode(0,'M');qr.addData(link);qr.make();const c=$('qr'),n=qr.getModuleCount();c.width=c.height=(n+8)*4;
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(qr.isDark(i,j))ctx.fillRect((j+4)*4,(i+4)*4,4,4);
 c.hidden=!c.hidden;return;
 }
 if(id==='send'&&navigator.share){await navigator.share({text:link});return}
 await navigator.clipboard.writeText(link);$('msg').textContent=t('Enlace copiado','Link copied');
 }catch(e){if(e.name!=='AbortError')$('msg').textContent=t('No se pudo compartir. Prueba a copiar el enlace.','Cannot share. Try copying the link.')}
};
render();tab(location.hash==='#share'?'share':'catalog');
if(location.hash.startsWith('#package=')){
 const incoming=location.hash;history.replaceState(null,'',location.pathname);
 if(incoming.length<=8192)location.replace('./receive.html'+incoming);else $('msg').textContent=t('Enlace inválido','Invalid link');
}else if(location.hash.startsWith('#prepare=')){
 const raw=location.hash.slice(9);history.replaceState(null,'',location.pathname);tab('share');
 openPackage(Promise.resolve().then(()=>{if(raw.length>8183)throw Error();return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}));
}

let requestGeneration=0;
function resetRequest(){
 requestGeneration++;
 $('checkResult').textContent='';
 $('removeOriginal').hidden=!$('originalFile').files.length;
 $('verifiedJSON').value='';$('verifiedJSON').hidden=true;$('copyJSON').hidden=true;
 $('preview').hidden=true;$('previewText').textContent='';$('reviewLink').removeAttribute('href');$('validation').textContent='';
}
$('request').oninput=resetRequest;
function formApp(){
 return publicApp(Object.fromEntries(['name','author','url','description'].map((key,i)=>[key,$(['appName','publisherName','publicURL','purpose'][i]).value.trim()])));
}
$('exportListing').onclick=()=>{
 if(!$('request').reportValidity())return;
 try{
  const a=document.createElement('a');a.download='listing.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify(formApp(),null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }catch{$('validation').textContent=t('Revisa la ficha pública.','Check your public listing.')}
};
$('originalFile').onchange=()=>$('request').requestSubmit();
$('removeOriginal').onclick=()=>{$('originalFile').value='';$('request').requestSubmit()};
$('proof').onchange=async()=>{
 $('originalFile').value='';$('releaseCheck').hidden=true;
 resetRequest();const generation=requestGeneration,file=$('proof').files[0];
 if(!file)return;
 try{
  if(file.size>32768)throw Error();
  const checked=await inspectRequest(JSON.parse(await file.text()));
  if(generation!==requestGeneration)return;
  const {name,author,url,description}=checked.app;
  for(const [id,value] of Object.entries({appName:name,publisherName:author,publicURL:url,purpose:description}))$(id).value=value;
  $('request').requestSubmit();
 }catch{if(generation===requestGeneration)$('validation').textContent=t('Solicitud firmada inválida o caducada.','Invalid or expired signed request.')}
};
$('request').onsubmit=async e=>{
 e.preventDefault();resetRequest();const generation=requestGeneration,file=$('proof').files[0];
 try{
  const app=formApp(),draft=requestDraft(app.name,app.author,app.url,app.description);
  if(file){
   if(file.size>32768)throw Error();
   const proof=JSON.parse(await file.text()),checked=await inspectRequest(proof);
   if(generation!==requestGeneration)return;
   if(JSON.stringify(checked.app)!==JSON.stringify(app))throw Error();
   $('releaseCheck').hidden=false;
   const original=$('originalFile').files[0];
   if(original){
    const active=()=>generation===requestGeneration;
    const show=text=>{if(active())$('checkResult').textContent=text};
    let verdict;
    try{
     verdict=await compareRelease(checked,original,n=>show(t('Comprobando ','Checking ')+n+'%'),active);
    }catch(error){
     show(error.message==='expired'?t('Solicitud caducada.','Request expired.'):t('No se pudo leer el archivo.','Could not read the file.'));return;
    }
    if(!active())return;
    show({
     name:t('El nombre no coincide. Selecciona el archivo original.','Wrong filename. Choose the original archive.'),
     size:t('El tamaño no coincide. Selecciona el archivo original.','Size differs. Choose the original file.'),
     content:t('El contenido ha cambiado. Genera una nueva solicitud.','Contents changed. Create a new request.'),
     match:t('Archivo verificado. Coincide con la solicitud firmada.','File verified. Matches the signed request.')
    }[verdict]);
    if(verdict!=='match')return;
   }
   const target=new URL(draft.href);
   target.searchParams.set('receipt',checked.receipt);
   draft.href=target.href;
   if(checked.publicJSON){
    const s=checked.publicJSON.data;
    draft.preview+='\n\n'+t('Sia · Firma válida · Pendiente de revisión','Sia · Signature valid · Review pending')+'\n'+s.version+' · #'+s.sequence+' · '+s.bytes+' B\nSHA-256 '+s.sha256+'\n'+t('Solicitud','Request')+' '+checked.receipt;
    $('verifiedJSON').value=JSON.stringify(checked.publicJSON,null,2);
   }else{
   const m=checked.entry.envelope.manifest;
   draft.preview+='\n\n'+t('Firma válida · autor pendiente de revisión','Signature valid · publisher review pending')+'\n'+m.project+' · '+m.version+' · #'+m.sequence+'\n'+m.artifact.name+' · '+m.artifact.bytes+' B\nSHA-256 '+m.artifact.sha256+'\n'+t('Solicitud','Request')+' '+checked.receipt;
   $('verifiedJSON').value=JSON.stringify({schema:1,app:checked.app,entry:checked.entry,consent:proof.consent},null,2);
   }
   $('verifiedJSON').hidden=false;$('copyJSON').hidden=false;
   $('validation').textContent=t('Revisa el JSON público y pégalo en la descripción de GitHub.','Review the public JSON and paste it into the GitHub description.');
  }
  $('previewText').textContent=draft.preview;$('reviewLink').href=draft.href;$('preview').hidden=false;
 }catch{
  if(generation===requestGeneration)$('validation').textContent=file?t('La firma no coincide con la ficha o ha caducado.','The signature does not match this listing or has expired.'):t('Usa texto público y la URL exacta de Google Play o GitHub.','Use plain public text and the exact Google Play or GitHub URL.');
 }
};
if(location.hash==='#apply'){$('apply').open=true;$('apply').scrollIntoView()}

$('copyJSON').onclick=async()=>{
 const field=$('verifiedJSON');if(field.hidden||!field.value)return;
 try{await navigator.clipboard.writeText(field.value);$('validation').textContent=t('JSON copiado.','JSON copied.')}
 catch{field.focus();field.select();$('validation').textContent=t('Copia el texto seleccionado.','Copy the selected text.')}
};

if(location.hash==='#pilot'){$('pilot').open=true;$('pilot').scrollIntoView()}

function previewPilot(){
 const field=$('pilotInput'),link=$('pilotDraft'),summary=$('pilotPreview'),status=$('pilotStatus');
 link.hidden=summary.hidden=true;link.removeAttribute('href');summary.textContent=status.textContent='';
 if(!field.value.trim())return;
 try{
  const result=pilotSummary(field.value.trim());
  status.textContent=result.live?t('Lectura en Sia declarada. Añade tu proyecto y explica cómo te ayudó.','Self-reported Sia read. Add your project and explain the benefit.'):t('Demo local. No cuenta como uso de Sia.','Offline demo. This does not count as Sia usage.');
  summary.textContent=result.feedback;link.href=result.href;link.hidden=summary.hidden=false;
 }catch{status.textContent=t('Resultado no válido. Usa solo la línea JSON de Reader.','Invalid result. Use only the Reader JSON output line.')}
}
$('pilotInput').oninput=previewPilot;
$('lang').addEventListener('click',previewPilot);
previewPilot();

if(location.hash==='#check'){$('check').open=true;$('check').scrollIntoView()}
const verdict=$('verdict');
$('verify').oninput=()=>verdict.textContent='';
$('verify').onsubmit=async e=>{
 e.preventDefault();
 if(active)return;
 const file=$('download').files[0];
 verdict.textContent='';
 if(!file?.size||file.size>limit){verdict.textContent=t('Elige un archivo de 1 byte a 20 GiB.','Choose a file between 1 byte and 20 GiB.');return}
 active=true;
 const fields=['compare','download','checksum','export'];
 fields.forEach(id=>$(id).disabled=true);
 $('verify').append($('job'));$('job').hidden=false;
 try{
  const digest=await processFile(file);
  verdict.textContent=digest===$('checksum').value.toLowerCase()
   ?t('Coincide. Comprueba también que confías en el autor.','Match. Make sure you also trust the publisher.')
   :t('No coincide. No abras el archivo.','Mismatch. Do not open this file.');
 }catch(err){verdict.textContent=err.message==='cancel'?t('Cancelado.','Cancelled.'):t('Vuelve a elegir el archivo.','Select the file again.')}
 finally{active=false;fields.forEach(id=>$(id).disabled=false);$('job').hidden=true}
};
