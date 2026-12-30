const by=id=>document.getElementById(id);
let spanish=false;
function localize(){
 document.documentElement.lang=spanish?'es':'en';
 for(const el of document.querySelectorAll('[data-es]')){
  el.dataset.en??=el.textContent;
  el.textContent=spanish?el.dataset.es:el.dataset.en;
 }
}
by('lang').onclick=()=>{spanish=!spanish;localize()};
const memory=new Map();
const storage={
 getItem(k){try{return localStorage.getItem(k)??memory.get(k)}catch{return memory.get(k)}},
 setItem(k,v){memory.set(k,v);try{localStorage.setItem(k,v)}catch{}}
};
async function downloadApp(index){
 const {path,min,signature}=channels[index],out=by('status');
 const txt=(a,b)=>spanish?b:a;
 const controls=document.querySelectorAll('button');
 if(by('apk').disabled)return;
 controls.forEach(b=>b.disabled=true);
 let client,obj;
 try{
  out.textContent=txt('Checking release…','Comprobando versión…');
  const {pkg,checked:{manifest:m}}=await resolveSia(path,storage);
  const a=m.artifact;
  if(m.sequence<min||(m.sequence===min&&pkg.envelope.signature!==signature)||a.bytes>32*1024*1024||
    a.name!==(index?'Boknex-Portable-'+m.version+'.zip':'Boknex-'+m.version+'.apk'))throw Error('Unexpected release');
  const sdk=await loadSia();
  client=await sdk.SharedSdk.connect(endpoint,a.sharingSeed);
  obj=await client.object(a.objectId);
  if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)throw Error('Wrong object');
  const bytes=new Uint8Array(a.bytes);let n=0;
  for await(const part of client.download(obj,{maxBufferedChunks:1})){
   if(!part.length||n+part.length>a.bytes)throw Error('Invalid size');
   bytes.set(part,n);n+=part.length;
   out.textContent=m.version+' · '+Math.floor(100*n/a.bytes)+'%';
  }
  if(n!==a.bytes||hex(await crypto.subtle.digest('SHA-256',bytes))!==a.sha256||Date.now()>=Date.parse(m.expiresAt))throw Error('Not verified');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([bytes]));link.download=a.name;
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  out.textContent=a.name+txt(' verified. Check Downloads.',' verificado. Revisa Descargas.');
 }catch{out.textContent=txt('Could not verify the file. Check your connection and retry.','No se pudo verificar el archivo. Comprueba tu conexión e inténtalo de nuevo.')}
 finally{obj?.free?.();client?.free?.();controls.forEach(b=>b.disabled=false)}
}
by('apk').onclick=()=>downloadApp(0);
by('zip').onclick=()=>downloadApp(1);
