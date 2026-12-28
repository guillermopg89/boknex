import {bounded} from './download.mjs';
import {resolveCurrent} from './reader-route.mjs';
import {transfer} from './transfer.mjs';
import {browserBlocks} from './blocks.mjs';
import {loadSia} from './sdk.mjs';

export async function prepareSia(id,item,base,progress){
 const get=async name=>JSON.parse(new TextDecoder().decode(await bounded(base+'v2/'+name+'.json',name==='sources'?2097152:131072)));
 const [listings,downloads,index]=await Promise.all(['listings','downloads','sources'].map(get));
 if(index.schema!==1||!Array.isArray(index.entries)||index.entries.length>50)throw Error('Invalid sources');
 const matches=index.entries.filter(e=>e.route?.data?.id===id);
 if(matches.length!==1)throw Error('Missing route');
 const {route,blocks}=matches[0];
 const reader=await resolveCurrent({listings,downloads,route},localStorage,Date.now(),id);
 const m=item.manifest,a=reader.artifact;
 if(reader.sequence!==m.sequence||reader.project!==m.project||a.sha256!==m.artifact.sha256||a.name!==m.artifact.name)throw Error('Changed release');
 const cache=await browserBlocks().catch(()=>null);
 const result=await transfer(reader,blocks,{load:loadSia,cache,report:n=>progress('Sia · '+Math.floor(100*n/a.bytes)+'%')});
 if(!PrivateStage.startSia(a.name,a.sha256,a.bytes,Math.min(item.deadline,reader.deadline)))throw Error('Storage unavailable');
 try{
  for(let i=0;i<result.bytes.length;i+=32768){
   const b=result.bytes.subarray(i,i+32768);
   if(!PrivateStage.appendSia(btoa(String.fromCharCode(...b))))throw Error('Write failed');
   if(i%1048576===0)await new Promise(r=>setTimeout(r,0));
  }
  return result.reused;
 }catch(e){PrivateStage.cancelSia();throw e}
}
