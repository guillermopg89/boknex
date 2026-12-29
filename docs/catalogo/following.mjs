const key='boknex-following-v1';
function valid(path){
 return typeof path==='string'&&/^(?!0{64}\/)[a-f0-9]{64}\/[a-f0-9]{64}$/.test(path);
}
export function following(store){
 const rows=JSON.parse(store.getItem(key)||'[]');
 if(!Array.isArray(rows)||rows.length>24||rows.some(r=>!valid(r?.path)||typeof r.name!=='string'))throw Error('Invalid collection');
 return rows;
}
export async function follow(text,store,resolve){
 const parts=text.trim().split('#sia=');
 if(parts.length!==2||!valid(parts[1]))throw Error('Use a catalog link');
 const path=parts[1],entries=await resolve(path,store);
 if(!entries.length)throw Error('No active releases');
 const rows=following(store).filter(r=>r.path!==path);
 if(rows.length>=24)throw Error('Limit');
 const name=entries.map(m=>m.project).sort().slice(0,2).join(', ');
 store.setItem(key,JSON.stringify([{name,path},...rows]));
}
export function showFollowing(es,open){
 const box=document.getElementById('following'),t=(en,sp)=>es?sp:en;
 const label=document.createElement('summary'),list=document.createElement('div'),form=document.createElement('form');
 const input=document.createElement('input'),add=document.createElement('button'),status=document.createElement('small');
 box.append(label,list,form,status);
 status.setAttribute('role','status');
 input.placeholder=t('Public Sia catalog link','Enlace al catálogo público de Sia');
 input.setAttribute('aria-label',input.placeholder);
 input.required=true;input.autocomplete='off';input.maxLength=512;
 input.style.cssText='min-width:0;flex:1;background:transparent;color:inherit;padding:10px;border:1px solid #536275;border-radius:10px';
 form.className='line';form.style.marginTop='12px';form.append(input,add);
 add.textContent=t('Follow','Seguir');
 const draw=()=>{
  const rows=following(localStorage);
  label.textContent=t('My catalogs','Mis catálogos')+(rows.length?' · '+rows.length:'');
  list.replaceChildren();
  for(const {path,name} of rows){
   const row=document.createElement('div'),link=document.createElement('a'),remove=document.createElement('button');
   row.className='line';row.style.marginTop='12px';
   link.textContent=name+' · '+path.slice(65,73);
   link.style.cssText='overflow-wrap:anywhere;color:#a3edcf';
   link.href='../portal/receive.html#sia='+path;
   if(open){link.href='#';link.onclick=e=>{e.preventDefault();open(path,row)}}
   remove.textContent=t('Remove','Quitar');
   remove.onclick=()=>{if(open)document.getElementById('publisherFiles').replaceChildren();localStorage.setItem(key,JSON.stringify(following(localStorage).filter(r=>r.path!==path)));draw()};
   row.append(link,remove);list.append(row);
  }
 };
 form.onsubmit=async e=>{
  e.preventDefault();if(add.disabled)return;
  add.disabled=true;status.textContent=t('Checking signature…','Comprobando firma…');
  try{
   const {resolveSia}=await import('../portal/sia-channel.mjs');
   await follow(input.value,localStorage,resolveSia);
   status.textContent='';input.value='';draw();
  }catch{status.textContent=t('Could not follow. Check the public catalog link and connection.','No se pudo seguir. Revisa el enlace público y la conexión.')}
  finally{add.disabled=false}
 };
 try{draw()}catch{box.hidden=true}
}
