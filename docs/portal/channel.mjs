import {inspectPackage} from './receive.mjs';
import {bounded} from '../catalogo/download.js';

const repo=/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}\/[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/;
export function channelPath(repository,project,pin){
 if(!repo.test(repository)||!(/^[a-z0-9][a-z0-9-]{0,62}$/).test(project)||!(/^[a-f0-9]{64}$/).test(pin))throw Error('Invalid channel');
 return repository+'/'+project+'/'+pin;
}
export async function makeChannel(raw,pkg){
 const repository=raw.trim().replace(/^https:\/\/github\.com\//,'').replace(/\/$/,'');
 const {manifest,fingerprint}=await inspectPackage(pkg);
 const path=channelPath(repository,manifest.project,fingerprint);
 return {path,name:'boknex-'+manifest.project+'.json',upload:'https://github.com/'+repository+'/upload/main'};
}
export async function resolveChannel(path,store,read=bounded){
 if(typeof path!=='string'||path.length>300)throw Error('Invalid channel');
 const [owner,name,project,pin]=path.split('/');
 const repo=owner+'/'+name;
 if(channelPath(repo,project,pin)!==path)throw Error('Invalid channel');
 const raw=await read('https://raw.githubusercontent.com/'+repo+'/main/boknex-'+project+'.json',16384);
 const pkg=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 const checked=await inspectPackage(pkg);
 if(checked.fingerprint!==pin||checked.manifest.project!==project)throw Error('Publisher changed');
 const key='boknex-channel-v1:'+pin+':'+project;
 const last=JSON.parse(store.getItem(key)||'null');
 const n=checked.manifest.sequence,signature=pkg.envelope.signature;
 if(last&&(!Number.isSafeInteger(last.n)||last.n>n||last.n===n&&last.signature!==signature))throw Error('Stale release');
 store.setItem(key,JSON.stringify({n,signature}));
 return {pkg,checked};
}
