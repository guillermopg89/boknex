import {inspect} from './inspect.mjs';
let resume,paused;
onmessage=async({data})=>{
 if(data==='pause'){paused??=new Promise(r=>resume=r);return}
 if(data==='resume'){resume?.();paused=null;return}
 try{
  const digest=await inspect(data,bytes=>postMessage({bytes}),()=>paused);
  postMessage({digest});
 }catch{postMessage({error:true})}
};