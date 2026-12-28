import {bounded} from './download.js';
const origin='https://github.com/guillermopg89/boknex';
const title='[Usage] Boknex';
const parse=s=>{
 const m=/^Boknex-usage-v1 (web|android) ([1-9]\d{0,6}) (0|[1-9]\d{0,14}) (0|[1-9]\d{0,14})$/.exec(s);
 if(!m)return;
 const [verified,received,reused]=m.slice(2).map(Number);
 if(received+reused<verified||received+reused>verified*134217728)return;
 return {platform:m[1],verified,received,reused};
};
export function draft({verified,received,reused},platform='web'){
 const body='Boknex-usage-v1 '+platform+' '+verified+' '+received+' '+reused;
 if(!parse(body))throw Error('Invalid counters');
 return origin+'/issues/new?'+new URLSearchParams({title,body});
}
// Count at most one reviewed snapshot per account and platform.
export function aggregate(issues){
 const latest=new Map();
 for(const x of issues){
  if(x.pull_request||x.title!==title||x.user?.type!=='User'||!Number.isSafeInteger(x.user.id)||
     ['OWNER','MEMBER','COLLABORATOR'].includes(x.author_association)||
     !x.labels?.some(l=>l.name==='usage-reviewed')||x.labels.some(l=>l.name==='internal-test'))continue;
  const stats=parse((x.body??'').trim()),at=Date.parse(x.updated_at);
  if(!stats||!Number.isFinite(at))continue;
  const id=x.user.id+'/'+stats.platform;
  if(!latest.has(id)||latest.get(id).at<at)latest.set(id,{...stats,at});
 }
 const out={reports:latest.size,verified:0,received:0,reused:0};
 for(const stats of latest.values())for(const k of ['verified','received','reused']){
  out[k]+=stats[k];if(!Number.isSafeInteger(out[k]))throw Error('Too large');
 }
 return out;
}
export async function published(read=bounded){
 const rows=[];
 for(let page=1;page<=10;page++){
  const url='https://api.github.com/repos/guillermopg89/boknex/issues?state=all&labels=usage-reviewed&per_page=50&page='+page;
  const data=JSON.parse(new TextDecoder().decode(await read(url,2097152)));
  if(!Array.isArray(data))throw Error('Unavailable');
  rows.push(...data);
  if(data.length<50)return aggregate(rows);
 }
 throw Error('Incomplete results');
}
