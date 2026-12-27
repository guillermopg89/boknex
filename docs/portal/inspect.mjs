import {sha256} from './hash/sha2.js';
export const limit=20*1024**3;
export async function inspect(file,report=()=>{},wait=async()=>{}){
 if(!Number.isSafeInteger(file.size)||file.size<1||file.size>limit)throw Error('size');
 const h=sha256.create(),block=4*1024**2;
 try{
  for(let offset=0;offset<file.size;){
   const end=Math.min(offset+block,file.size);
   let data;
   for(let retry=0;;retry++){
    await wait();
    try{
     data=new Uint8Array(await file.slice(offset,end).arrayBuffer());
     if(data.length!==end-offset)throw Error('short read');
     break;
    }catch(error){
     if(retry===2)throw error;
     await new Promise(resolve=>setTimeout(resolve,300*(retry+1)));
    }
   }
   h.update(data);
   offset=end;
   report(offset);
  }
  await wait();
  return Array.from(h.digest(),v=>v.toString(16).padStart(2,'0')).join('');
 }finally{h.destroy()}
}