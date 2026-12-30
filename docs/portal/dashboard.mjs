import {reportPanel} from './feedback.mjs';
import {localStats} from './updates.mjs';
import {channelParts} from './sia-channel.mjs';
const prefix='boknex-public:';
export function saveChannel(store,m,publisher,path){
 const [,,project]=channelParts(path);
 if(project!==m.project)throw Error('Wrong project');
 store.setItem(prefix+project,JSON.stringify({path,publisher,sequence:m.sequence}));
}
export function clearChannels(store){
 for(let i=store.length-1;i>=0;i--){
  const k=store.key(i);
  if(k.startsWith('boknex-reports:')||k.startsWith(prefix)||k.startsWith('boknex-stats:'))store.removeItem(k);
 }
}
export async function actions(box,row,t){
 const expiry=Date.parse(row.expiresAt);
 const info=document.createElement('small');
 info.textContent=(expiry<=Date.now()?t('Expired','Caducó'):t('Expires','Caduca'))+' · '+new Date(expiry).toLocaleDateString();
 if(expiry-Date.now()<3*86400000)info.style.color='#ffce80';
 box.append(info);
 try{
  const saved=JSON.parse(localStorage.getItem(prefix+row.project));
  if(!saved||saved.publisher!==row.publisher||saved.sequence!==row.sequence)return;
  const [,pin,project]=channelParts(saved.path);
  const bytes=Uint8Array.from(atob(row.publisher.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(project!==row.project||Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==pin)return;
  const update=box.querySelector('button');
  update.dataset.publicProject=project;
  update.textContent=(expiry<=Date.now()?t('Renew public link · ','Renovar enlace público · '):t('Update public app · ','Actualizar app pública · '))+project;
  const stats=localStats(localStorage,pin,project);
  const details=document.createElement('details'),head=document.createElement('summary');
  head.textContent=t('Download stats','Estadísticas de descarga');
  details.append(head);
  if(stats.length)details.append(t('On this device','En este dispositivo'));
  for(const r of stats){
   const line=document.createElement('p');
   line.textContent='v'+r.version+' · '+r.count+t(' verified downloads · ',' descargas verificadas · ')+(r.saved/1048576).toFixed(2)+t(' MiB reused',' MiB reutilizados');
   details.append(line);
  }
  if(!stats.length)details.append(t('No verified downloads here yet.','Aún sin descargas verificadas aquí.'));
  reportPanel(details,localStorage,pin,row,t);
  box.append(details);
  if(expiry<=Date.now())return;
  const portable=location.hostname==='127.0.0.1';
  const url=portable?'#sia='+saved.path:new URL('./receive.html#sia='+saved.path,location.href).href;
  const result=document.createElement('small');
  const copy=(label,value)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=async()=>{try{await navigator.clipboard.writeText(value);result.textContent=t('Copied','Copiado')}catch{result.textContent=value}};
   box.append(b);
  };
  copy(t('Copy latest link','Copiar enlace estable'),url);
  if(!portable)copy(t('README badge','Insignia README'),'[![Download with Boknex]('+new URL('./badge.svg',location.href).href+')]('+url+')');
  box.append(result);
 }catch{}
}
