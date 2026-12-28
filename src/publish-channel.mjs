import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {makeChannel} from '../docs/portal/channel.mjs';
import {inspectPackage} from '../docs/portal/receive.mjs';

// The publisher's own authenticated GitHub CLI performs the write.
// Pass the public file via stdin. Never put its read capability in arguments.
function github(args,input){
 return new Promise((resolve,reject)=>{
  const p=spawn('gh',['api',...args],{stdio:['pipe','pipe','ignore'],windowsHide:true});
  const chunks=[];let size=0;
  p.stdout.on('data',b=>{size+=b.length;if(size>262144)p.kill();else chunks.push(b)});
  p.on('error',reject);p.stdin.on('error',reject);
  p.on('close',code=>{
   if(code!==0||size>262144)return reject(Error('GitHub API'));
   try{resolve(JSON.parse(Buffer.concat(chunks).toString()))}catch{reject(Error('Response'))}
  });
  p.stdin.end(input?JSON.stringify(input):undefined);
 });
}
export async function publishChannel(repository,pkg,action,api=github){
 if(!['--create-public','--update-public'].includes(action))throw Error('Explicit public action required');
 const {name,path}=await makeChannel(repository,pkg);
 const repo=path.split('/').slice(0,2).join('/');
 const root='repos/'+repo;
 const info=await api([root]);
 if(info.private!==false||info.visibility!=='public'||info.full_name!==repo||!info.permissions?.push)throw Error('Expected writable public repo');
 const endpoint=root+'/contents/'+name;
 const content=Buffer.from(JSON.stringify(pkg));
 if(content.length>16384)throw Error('Oversized');
 const payload={message:'Publish '+name,branch:'main',content:content.toString('base64')};
 if(action==='--update-public'){
  const file=await api([endpoint+'?ref=main']);
  if(file.type!=='file'||file.name!==name||file.encoding!=='base64'||!file.sha||file.size>16384)throw Error('Bad current file');
  const old=decodePrivateJson(Buffer.from(file.content,'base64'));
  const previous=await inspectPackage(old,0);
  const next=await inspectPackage(pkg);
  if(next.fingerprint!==previous.fingerprint||previous.manifest.project!==next.manifest.project||next.manifest.sequence<=previous.manifest.sequence)throw Error('Not an update');
  payload.sha=file.sha;
 }
 await inspectPackage(pkg);
 const result=await api(['-X','PUT',endpoint,'--input','-'],payload);
 if(result?.content?.path!==name||!result.commit?.sha)throw Error('Unconfirmed');
 return 'https://guillermopg89.github.io/boknex/portal/receive.html#channel='+path;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [action,repo,file]=process.argv.slice(2);
 try{
  const pkg=decodePrivateJson((await readPrivateRegularFile(file,16384)).bytes);
  console.log(await publishChannel(repo,pkg,action));
 }catch{console.error('Channel not confirmed. Check gh authentication, repository, main branch, public authorization, release sequence and signing key.');process.exitCode=1}
}
