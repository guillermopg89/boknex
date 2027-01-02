import {extraData} from './extra.mjs';
import {loadSia} from './sdk.mjs';
const utf=new TextEncoder();
const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
function message(m,card){
 return utf.encode(JSON.stringify(['Boknex preview v1',m.project,m.version,m.sequence,m.artifact.sha256,card]));
}
export async function signCard(m,card,signer){
 return {card,proof:encode(await crypto.subtle.sign('Ed25519',signer.privateKey,message(m,card)))};
}
export async function readCard(m,pem,bytes){
 if(!bytes?.length||bytes.length>16384)return;
 const {card,proof}=JSON.parse(new TextDecoder().decode(bytes));
 if(!card||typeof card.description!=='string'||card.description.length>140||!Array.isArray(card.images)||card.images.length>2||card.images.some(s=>typeof s!=='string'||!s.startsWith('/9j/')||s.length>3000))return;
 const key=await crypto.subtle.importKey('spki',decode(pem.replace(/-----[^-]+-----|\s/g,'')),'Ed25519',false,['verify']);
 if(await crypto.subtle.verify('Ed25519',key,decode(proof),message(m,card)))return card;
}
// The same reviewed payload is used for preview, capacity and final consent.
export function reviewCardState({publicMode,description='',selected=0,prepared,failed=false}){
 if(!publicMode)return {status:'hidden',blocked:false,card:null};
 const text=description.trim();
 if(selected&&(failed||selected>2||prepared&&prepared.images?.length!==selected))return {status:'invalid',blocked:true,card:null};
 if(selected&&!prepared)return {status:'pending',blocked:true,card:null};
 const images=selected?prepared.images:[];
 return text||images.length?{status:'ready',blocked:false,card:{description:text,images}}:{status:'empty',blocked:false,card:null};
}
export async function preview(files,description){
 if(files.length>2)throw Error('Two screenshots maximum');
 const images=[];
 for(const file of files){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8388608)throw Error('Invalid screenshot');
  const bitmap=await createImageBitmap(file);
  try{
   const canvas=document.createElement('canvas');
   for(const size of [240,180,144,112,80]){
    const ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    const jpeg=canvas.toDataURL('image/jpeg',0.62).split(',')[1];
    if(jpeg.length<=3000){images.push(jpeg);break}
   }
  }finally{bitmap.close()}
 }
 if(images.length!==files.length)throw Error('Too large');
 return {description,images};
}
export function paint(target,card){
 target.replaceChildren();
 if(card.description){
  const text=document.createElement('p');text.textContent=card.description;target.append(text);
 }
 for(const s of card.images){
  const img=document.createElement('img');img.src='data:image/jpeg;base64,'+s;img.alt='';
  img.style.cssText='display:inline-block;width:46%;max-height:230px;object-fit:contain;border-radius:10px;margin:1%';
  target.append(img);
 }
}
export async function showCard(target,pkg,load=loadSia){
 const m=pkg.envelope.manifest,a=m.artifact;
 let client,obj;
 try{
  client=await (await load()).SharedSdk.connect(a.indexer,a.sharingSeed);
  obj=await client.object(a.objectId);
  if(obj.id()!==a.objectId||Number(obj.size())!==a.bytes)return;
  const card=await readCard(m,pkg.publicPem,await extraData(client,obj));
  if(card)paint(target,card);
 }finally{obj?.free?.();client?.free?.()}
}
