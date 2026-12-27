const savedLanguage=()=>{try{return localStorage.getItem('boknex-language')}catch{return null}};
function remember(value){try{localStorage.setItem('boknex-language',value)}catch{}}
const $=id=>document.getElementById(id);
const copy={
 es:['English','¿Aceptarías esta actualización?','El autor firma los datos de una actualización. Elige qué archivo recibe el usuario y comprueba qué sucede.','Ejemplo local','Original','Alterado','Antiguo','Aceptado','Bloqueado','La firma es válida y el archivo coincide con el que firmó el autor.','Se ha cambiado un solo byte. Aunque la firma de los datos sigue siendo válida, el archivo ya no coincide.','La versión 1 es auténtica, pero aquí exigimos la versión 2 o posterior. Así evitamos volver atrás.','Esta demo reproduce las comprobaciones del Reader en tu navegador con una clave temporal. No sube archivos ni instala nada. Una firma válida no garantiza que el programa sea seguro.','Ver el Reader en GitHub ↗','Tu navegador no ha podido completar la prueba. Prueba con Chrome actualizado.','Actualización','Comprobando…'],
 en:['Español','Would you accept this update?','The publisher signs the update details. Choose what the recipient gets and see what happens.','Local demo','Original','Modified','Older','Accepted','Blocked','The signature is valid and the file matches the publisher’s signed description.','One byte changed. The signed description is authentic but the file no longer matches.','Version 1 is authentic, but this example requires version 2 or later to prevent rollback.','This browser demo reproduces Reader checks using a temporary key. It uploads and installs nothing. A valid signature cannot guarantee safe software.','View Reader on GitHub ↗','Your browser could not complete the check. Try an up-to-date Chrome browser.','Update','Checking…']
};
let lang=savedLanguage()==='es'?'es':'en',mode=0,run=0;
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
const sample=prepare();
async function render(){
 const token=++run,t=copy[lang],choice=mode;
 document.documentElement.lang=lang;document.querySelector('a[href="./catalogo/"]').textContent=lang==='es'?'Catálogo ↗':'Catalog ↗';
 ['lang','title','intro','badge','ok','change','old'].forEach((id,i)=>$(id).textContent=t[i]);
 ['ok','change','old'].forEach((id,i)=>$(id).setAttribute('aria-pressed',String(i===choice)));
 $('file').textContent=t[15]+' v'+(choice===2?'1':'2');
 $('note').textContent=t[12];$('link').textContent=t[13];
 $('result').textContent=t[16];$('detail').textContent='';$('result').dataset.result='waiting';
 try{
  const {key,releases}=await sample;
  const {manifest,signature,bytes}=releases[choice===2?1:0];
  const received=bytes.slice();
  if(choice===1)received[0]^=1;
  if(!await crypto.subtle.verify('Ed25519',key,signature,encode(JSON.stringify(manifest)))||Date.parse(manifest.expiresAt)<=Date.now())throw Error();
  const outcome=manifest.sequence<2?2:await hash(received)!==manifest.artifact.sha256?1:0;
  if(token!==run)return;
  $('result').textContent=t[outcome?8:7];$('detail').textContent=t[9+outcome];
  $('result').dataset.result=outcome?'blocked':'accepted';
 }catch{
  if(token!==run)return;
  $('result').textContent=t[14];$('result').dataset.result='error';
 }
}
$('lang').onclick=()=>{lang=lang==='es'?'en':'es';remember(lang);render()};
['ok','change','old'].forEach((id,i)=>$(id).onclick=()=>{mode=i;render()});
render();
