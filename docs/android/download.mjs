import {receivePackage,inspectPackage} from '../portal/receive.mjs';
import {release} from './release.mjs';
export async function download(pkg,progress,open){
 const {manifest:m}=await inspectPackage(pkg);
 const a=m.artifact,expected=release.envelope.manifest;
 if(pkg.publicPem!==release.publicPem||m.project!==expected.project||m.sequence!==expected.sequence||
    m.version!==expected.version||a.name!==expected.artifact.name||a.sha256!==expected.artifact.sha256||a.bytes!==expected.artifact.bytes)
  throw Error('Wrong Android release');
 return receivePackage(pkg,{progress,open});
}
if(typeof document!=='undefined'){
 const get=id=>document.getElementById(id);
 const btn=get('sia'),out=get('state'),backup=get('backup');
 const t=(en,es)=>document.documentElement.lang==='es'?es:en;
 btn.disabled=false;
 btn.onclick=async()=>{
  if(btn.disabled)return;
  btn.disabled=true;
  out.textContent=t('Connecting to Sia…','Conectando a Sia…');
  try{
   const blob=await download(release,(n,total)=>{out.textContent=Math.floor(n*100/total)+'%'});
   const link=document.createElement('a');
   link.download=release.envelope.manifest.artifact.name;link.href=URL.createObjectURL(blob);
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
   out.textContent=t('APK verified. Check Downloads.','APK verificada. Revisa Descargas.');
  }catch{
   out.textContent=t('Sia download not verified. Retry or use the direct link.','No se pudo verificar la descarga de Sia. Reintenta o usa el enlace directo.');
   backup.open=true;
  }finally{btn.disabled=false}
 };
}
