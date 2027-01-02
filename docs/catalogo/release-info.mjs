// Presentation-only receipts. Authorization and release eligibility remain in the signed download path.
export const betaReleasePin='db52525aeefa7e4119475422fa45503d9772486ce7471c36b0470784c8229ee7';
const limit=8;
const hex=/^[a-f0-9]{64}$/;
const version=/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/;
const project=/^[a-z0-9][a-z0-9-]{0,62}$/;
const valid=r=>r&&typeof r.version==='string'&&r.version.length<=64&&version.test(r.version)&&Number.isSafeInteger(r.sequence)&&r.sequence>0&&typeof r.sha256==='string'&&hex.test(r.sha256);
const row=m=>({version:m?.version,sequence:m?.sequence,sha256:m?.artifact?.sha256});
const key=(m,pin)=>typeof pin==='string'&&hex.test(pin)&&project.test(m?.project||'')?'boknex-receipts:'+m.project+':'+pin:null;
function receipts(store,k){
 if(!k)return [];
 try{
  const raw=store.getItem(k);
  if(!raw||raw.length>4096)return [];
  const parsed=JSON.parse(raw);
  if(!Array.isArray(parsed)||parsed.length>limit)return [];
  const result=[],seen=new Set();
  for(const r of parsed){
   if(!valid(r)||seen.has(r.sequence))continue;
   seen.add(r.sequence);result.push({version:r.version,sequence:r.sequence,sha256:r.sha256});
  }
  return result.sort((a,b)=>b.sequence-a.sequence);
 }catch{return []}
}
export function recordReleaseReceipt(store,m,pin){
 const k=key(m,pin),r=row(m);
 if(!k||!valid(r))return;
 try{
  const prior=receipts(store,k),same=prior.find(x=>x.sequence===r.sequence);
  if(same&&(same.version!==r.version||same.sha256!==r.sha256))return;
  store.setItem(k,JSON.stringify([r,...prior.filter(x=>x.sequence!==r.sequence)].sort((a,b)=>b.sequence-a.sequence).slice(0,limit)));
 }catch{}
}
export function releaseHistory(store,m,pin){
 const r=row(m);if(!valid(r))return [];
 const prior=receipts(store,key(m,pin));
 return [{version:r.version,sequence:r.sequence,current:true,saved:prior.some(p=>p.sequence===r.sequence&&p.version===r.version&&p.sha256===r.sha256)},...prior.filter(p=>p.sequence<r.sequence).slice(0,limit-1).map(p=>({version:p.version,sequence:p.sequence,current:false,saved:true}))];
}
export function formatReleaseSize(bytes){
 if(!Number.isSafeInteger(bytes)||bytes<0)return '';
 if(bytes>=1048576)return (bytes/1048576).toFixed(1)+' MiB';
 if(bytes>=1024)return Math.ceil(bytes/1024)+' KiB';
 return bytes+' B';
}
export function renderReleaseHistory(detail,store,m,pin,es){
 detail.querySelector('.versionHistory')?.remove();
 const rows=releaseHistory(store,m,pin);
 if(!rows.length)return;
 const t=(en,sp)=>es?sp:en,create=(tag,text)=>{const e=detail.ownerDocument.createElement(tag);e.textContent=text;return e};
 const box=create('details','');box.className='versionHistory';
 const label=create('summary',t('Version history','Historial de versiones'));
 const list=create('div','');list.className='historyRows';
 for(const r of rows){
  const line=create('div','');line.className='historyRow';
  line.append(create('strong','v'+r.version),create('small',r.current?t('Current signed release','Versión firmada actual')+(r.saved?' · '+t('Verified here','Verificada aquí'):''):t('Verified here','Verificada aquí')));
  list.append(line);
 }
 const note=create('small',rows.length===1?t('No earlier download receipts on this device.','No hay descargas anteriores registradas en este dispositivo.'):t('Previous downloads are local records, not available releases.','Las descargas anteriores son registros locales, no versiones disponibles.'));
 note.className='historyNote';
 box.append(label,list,note);detail.append(box);
}
