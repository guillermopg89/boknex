const savedLanguage=()=>{try{return localStorage.getItem('boknex-language')}catch{return null}};
function remember(value){try{localStorage.setItem('boknex-language',value)}catch{}}
const $=id=>document.getElementById(id);
const copy={
 es:['English','Ejemplo local','Original','Alterado','Antiguo','Aceptado','Bloqueado','El archivo coincide con el que firmó el autor.','Un byte cambió. El archivo ya no coincide.','La versión 1 es auténtica, pero se requiere la 2 o posterior.','Prueba con un navegador actualizado.','Actualización','Comprobando…'],
 en:['Español','Local demo','Original','Modified','Older','Accepted','Blocked','The file matches what the developer signed.','One byte changed. The file no longer matches.','Version 1 is authentic, but version 2 or later is required.','Try an up-to-date browser.','Update','Checking…']
};
let lang=savedLanguage()==='es'?'es':'en',mode=1,run=0;
const encode=s=>new TextEncoder().encode(s);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async b=>hex(await crypto.subtle.digest('SHA-256',b));
async function prepare(){
 const keys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 async function release(sequence){
  const bytes=encode('Boknex example '+sequence);
  const manifest={schema:1,project:'sample',version:sequence+'.0.0',sequence,expiresAt:new Date(Date.now()+3600000).toISOString(),artifact:{name:'example.txt',bytes:bytes.length,sha256:await hash(bytes),indexer:'https://sia.storage',objectId:'demo',sharingSeed:'0'.repeat(64)}};
  const signature=await crypto.subtle.sign('Ed25519',keys.privateKey,encode(JSON.stringify(manifest)));
  return {bytes,manifest,signature};
 }
 return {key:keys.publicKey,releases:[await release(2),await release(1)]};
}
let liveState='idle';
function liveText(){
 const es=lang==='es',b=$('live'),out=$('liveStatus');

 b.disabled=liveState==='running';
 b.textContent=({idle:['Run live demo','Probar con Sia'],running:['Checking…','Comprobando…'],done:['Run again','Repetir prueba'],error:['Try again','Reintentar']})[liveState][+es];
 out.dataset.state=liveState;
 out.textContent=liveState==='done'?(es?'✓ Archivo verificado. Al repetir la prueba no hizo falta descargarlo de nuevo.':'✓ File verified. The second check used the saved copy.'):liveState==='error'?(es?'Prueba incompleta. Comprueba tu conexión.':'Test incomplete. Check your connection.'):'';
}
$('live').onclick=async()=>{
 if(liveState==='running')return;
 liveState='running';liveText();
 try{
  const {runSample}=await import('./catalogo/sample.mjs');
  await runSample();
  liveState='done';
 }catch{liveState='error'}
 liveText();
};
for(const el of document.querySelectorAll('[data-es]'))el.dataset.en=el.textContent;
let sample;
$('local').ontoggle=()=>{if($('local').open)render()};

async function render(){
 const token=++run,t=copy[lang],choice=mode;
 document.documentElement.lang=lang;
 for(const el of document.querySelectorAll('[data-es]'))el.textContent=el.dataset[lang];
 $('lang').textContent=t[0];liveText();
 if(!$('local').open)return;
 ['badge','ok','change','old'].forEach((id,i)=>$(id).textContent=t[i+1]);
 ['ok','change','old'].forEach((id,i)=>$(id).setAttribute('aria-pressed',String(i===choice)));
 $('file').textContent=t[11]+' v'+(choice===2?'1':'2');
 $('result').textContent=t[12];$('detail').textContent='';$('result').dataset.result='waiting';
 try{
  const {key,releases}=await (sample??=prepare());
  const {manifest,signature,bytes}=releases[choice===2?1:0];
  const received=bytes.slice();
  if(choice===1)received[0]^=1;
  if(!await crypto.subtle.verify('Ed25519',key,signature,encode(JSON.stringify(manifest)))||Date.parse(manifest.expiresAt)<=Date.now())throw Error();
  const outcome=manifest.sequence<2?2:await hash(received)!==manifest.artifact.sha256?1:0;
  if(token!==run)return;
  $('result').textContent=t[outcome?6:5];$('detail').textContent=t[7+outcome];
  $('result').dataset.result=outcome?'blocked':'accepted';
 }catch{
  if(token!==run)return;
  $('result').textContent=t[10];$('result').dataset.result='error';
 }
}
$('lang').onclick=()=>{lang=lang==='es'?'en':'es';remember(lang);render()};
['ok','change','old'].forEach((id,i)=>$(id).onclick=()=>{mode=i;render()});
render();
