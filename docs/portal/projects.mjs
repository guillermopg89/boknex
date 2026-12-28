const key='boknex-projects-v1';
export function projects(storage){
 try{
  return JSON.parse(storage.getItem(key)||'[]').filter(x=>/^[a-z0-9][a-z0-9-]{0,62}$/.test(x.project)&&Number.isSafeInteger(x.sequence)&&x.sequence>0&&typeof x.version==='string'&&typeof x.publisher==='string'&&Number.isFinite(Date.parse(x.expiresAt))).slice(0,100);
 }catch{return []}
}
export function checkUpdate(prior,metadata,publisher){
 if(!prior)return;
 if(prior.publisher!==publisher)throw Error('Different publisher');
 if(prior.sequence>=metadata.sequence)throw Error('Old sequence');
}
export function rememberRelease(storage,m,publisher){
 const rows=projects(storage);
 checkUpdate(rows.find(x=>x.project===m.project),m,publisher);
 const {project,version,sequence,expiresAt}=m;
 storage.setItem(key,JSON.stringify([{project,version,sequence,expiresAt,publisher},...rows.filter(x=>x.project!==project)].slice(0,100)));
}
export function nextVersion(version){
 const parts=version.match(/^(\d+\.\d+\.)(\d+)$/);
 return parts&&Number.isSafeInteger(Number(parts[2])+1)?parts[1]+(Number(parts[2])+1):'';
}