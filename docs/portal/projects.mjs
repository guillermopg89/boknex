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
 const prior=rows.find(x=>x.project===project&&x.publisher===publisher);
 const listing=prior?.listing,stats=releaseStats(m);
 const previous=prior?.version===version?prior.previous:prior?.stats;
 storage.setItem(key,JSON.stringify([{project,version,sequence,expiresAt,publisher,listing,stats,previous},...rows.filter(x=>x.project!==project)].slice(0,100)));
}
export function nextVersion(version){
 const parts=version.match(/^(\d+\.\d+\.)(\d+)$/);
 return parts&&Number.isSafeInteger(Number(parts[2])+1)?parts[1]+(Number(parts[2])+1):'';
}
export function suggestRelease(name,history,selected=''){
 const stem=name.replace(/(?:\.tar\.gz|\.[a-z][a-z0-9]{0,9})$/i,'');
 const base=stem.replace(/[-_. ](?:arm64-v8a|arm64|x86_64|x64|amd64|universal|release)$/i,'');
 const short=base.match(/[-_. ]v?(\d{1,9}\.\d{1,9})$/i);
 const match=base.match(/[-_. ]v?(\d{1,9}\.\d{1,9}\.\d{1,9}(?:-(?:alpha|beta|rc)(?:[.]?\d+)?)?)$/i);
 const parsed=match||short;
 const slug=stem.slice(0,parsed?parsed.index:stem.length).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const project=selected||(slug.length<=63?slug:'');
 const prior=history.find(r=>r.project===project);
 return {project,version:(!selected||slug===selected)&&parsed?parsed[1]+(match?'':'.0'):prior?nextVersion(prior.version):'1.0.0',seq:prior?prior.sequence+1:1};
}

export function rememberListing(storage,project,publisher,{name,author,url,description}){
 const rows=projects(storage);
 const row=rows.find(x=>x.project===project&&x.publisher===publisher);
 if(!row)return false;
 row.listing={name,author,url,description};
 storage.setItem(key,JSON.stringify(rows));return true;
}
export function listingFields(rows,project,publisher){
 const saved=rows.find(x=>x.project===project&&x.publisher===publisher)?.listing;
 if(saved&&['name','author','url','description'].every(k=>typeof saved[k]==='string')){
  return {title:saved.name,author:saved.author,url:saved.url,description:saved.description};
 }
 return {title:project.split('-').filter(Boolean).map(s=>s[0].toUpperCase()+s.slice(1)).join(' ').slice(0,60),author:'',url:'',description:''};
}

// Preserve file bytes and extension. Only the public download name changes.
export function releaseFilename(input){
 if(input.endsWith('.')||/[.]boknex$/i.test(input.trim()))return '';
 const safe=input.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^[^a-zA-Z0-9]+|[.]+$/g,'');
 if(!safe||safe.length>128||/^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(?:\.|$)/i.test(safe))return '';
 const ext=input.match(/\.[^.]+$/)?.[0];
 if(ext&&!safe.endsWith(ext))return '';
 return safe;
}
export function publicationFile(input){
 const name=releaseFilename(input.name);
 if(!name)throw Error('Rename file');
 return name===input.name?input:new File([input],name,{type:input.type,lastModified:input.lastModified});
}

const validCount=n=>Number.isSafeInteger(n)&&n>0&&n<=20*1024**3;
const version=v=>typeof v==='string'&&v.length<=64&&/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(v);
export function releaseStats(manifest){
 const bytes=manifest.artifact?.bytes;
 if(!version(manifest.version)||!validCount(bytes)||!Number.isSafeInteger(manifest.sequence)||manifest.sequence<1)return;
 const sha256=manifest.artifact.sha256;
 if(typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))return;
 return {version:manifest.version,sequence:manifest.sequence,bytes,sha256};
}
export function pilotSummary(row){
 const a=row?.previous,b=row?.stats;
 if(!a||!b||!version(a.version)||!version(b.version)||a.version===b.version||
   !Number.isSafeInteger(a.sequence)||a.sequence<1||!Number.isSafeInteger(b.sequence)||
   a.sequence>=b.sequence||b.sequence!==row.sequence||b.version!==row.version||
   !validCount(a.bytes)||!validCount(b.bytes)||a.sha256===b.sha256||
   ![a,b].every(x=>typeof x.sha256==='string'&&/^[a-f0-9]{64}$/.test(x.sha256)))return '';
 return 'Boknex Studio · Sia · self-report · 2 versions · '+(a.bytes+b.bytes)+' bytes verified after upload';
}

export function pilotDraft(row){
 const feedback=pilotSummary(row);
 if(!feedback)return '';
 return 'https://github.com/guillermopg89/boknex/issues/new?'+new URLSearchParams({template:'pilot.yml',feedback});
}
