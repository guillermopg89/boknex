import {published} from '../docs/catalogo/reports.mjs';
import {createHash} from 'node:crypto';
const sources=[];
const counts=await published(async(url,max)=>{
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Usage reports unavailable ('+r.status+')');
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>max)throw Error('Report page too large');
 sources.push({url,sha256:createHash('sha256').update(bytes).digest('hex')});
 return bytes;
});
console.log(JSON.stringify({checkedAt:new Date().toISOString(),scope:'Boknex, all releases. Latest reviewed voluntary report per GitHub account and platform. Self-reported downloads, not installations or unique people.',...counts,sources},null,2));
