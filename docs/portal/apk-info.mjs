import {suggestRelease} from './projects.mjs';
const utf8=new TextDecoder('utf-8',{fatal:true}),utf16=new TextDecoder('utf-16le',{fatal:true});
const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
const u16=(a,o)=>view(a).getUint16(o,true),u32=(a,o)=>view(a).getUint32(o,true);
const requireThat=(ok)=>{if(!ok)throw Error('unsupported APK metadata')};
const read=async(blob,start,length)=>{requireThat(start>=0&&length>=0&&start+length<=blob.size);const bytes=new Uint8Array(await blob.slice(start,start+length).arrayBuffer());requireThat(bytes.length===length);return bytes};
const limit=8*1024**2;
let crcTable;
function crc32(data){
 if(!crcTable)crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?(i>>>1)^0xedb88320:i>>>1;return i});
 let crc=0xffffffff;for(const byte of data)crc=(crc>>>8)^crcTable[(crc^byte)&255];return (crc^0xffffffff)>>>0;
}
async function archive(file){
 const tail=await read(file,Math.max(0,file.size-65557),Math.min(file.size,65557));
 let end=tail.length-22;
 while(end>=0&&(u32(tail,end)!==0x06054b50||end+22+u16(tail,end+20)!==tail.length))end--;
 requireThat(end>=0&&u16(tail,end+4)===0&&u16(tail,end+6)===0&&u16(tail,end+8)===u16(tail,end+10));
 const size=u32(tail,end+12),offset=u32(tail,end+16),count=u16(tail,end+10);
 requireThat(size<=limit&&count<=40000&&offset+size===file.size-tail.length+end);
 const central=await read(file,offset,size),files=new Map();
 let pos=0;
 for(let i=0;i<count;i++){
  requireThat(pos+46<=central.length&&u32(central,pos)===0x02014b50);
  const flags=u16(central,pos+8),method=u16(central,pos+10),crc=u32(central,pos+16),packed=u32(central,pos+20),plain=u32(central,pos+24),nameLen=u16(central,pos+28),extra=u16(central,pos+30),comment=u16(central,pos+32),at=u32(central,pos+42);
  requireThat(pos+46+nameLen+extra+comment<=central.length&&u16(central,pos+34)===0&&at<offset);
  let name;try{name=utf8.decode(central.subarray(pos+46,pos+46+nameLen))}catch{}
  if(name){requireThat(!files.has(name));files.set(name,{flags,method,crc,packed,plain,at})}
  pos+=46+nameLen+extra+comment;
 }
 requireThat(pos===central.length);
 async function entry(name,max=limit){
  const e=files.get(name);requireThat(e&&!(e.flags&1)&&[0,8].includes(e.method)&&e.plain<=max&&e.packed<=max);
  const header=await read(file,e.at,30);requireThat(u32(header,0)===0x04034b50&&u16(header,8)===e.method&&!(u16(header,6)&1));
  const localName=await read(file,e.at+30,u16(header,26));requireThat(utf8.decode(localName)===name);
  const at=e.at+30+u16(header,26)+u16(header,28);requireThat(at+e.packed<=offset);
  const compressed=await read(file,at,e.packed);
  let data=compressed;
  if(e.method===8){
   const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   data=new Uint8Array(e.plain);let used=0;
   try{for(;;){const {done,value}=await reader.read();if(done)break;requireThat(used+value.byteLength<=data.length);data.set(value,used);used+=value.byteLength}requireThat(used===data.length)}
   finally{await reader.cancel().catch(()=>{})}
  }
  requireThat(data.length===e.plain&&crc32(data)===e.crc);return data;
 }
 let signature=[...files.keys()].some(n=>/^META-INF\/[^/]+\.(?:RSA|DSA|EC)$/i.test(n));
 if(offset>=24){const footer=await read(file,offset-24,24);if(new TextDecoder().decode(footer.subarray(8))==='APK Sig Block 42'){
  const n=view(footer).getBigUint64(0,true);
  if(n>=24n&&n<=BigInt(offset-8)){
   const head=await read(file,offset-Number(n)-8,8);
   signature||=view(head).getBigUint64(0,true)===n;
  }
 }}
 return {entry,signature:signature?'present-unverified':'not-checked'};
}
function chunk(bytes,at,limitAt=bytes.length){
 requireThat(at+8<=limitAt);const type=u16(bytes,at),header=u16(bytes,at+2),size=u32(bytes,at+4);
 requireThat(header>=8&&header<=size&&at+size<=limitAt);return {type,header,size,start:at,end:at+size};
}
function* chunks(bytes,start,end){for(let p=start;p<end;){const c=chunk(bytes,p,end);yield c;p=c.end}}
function pool(bytes,c){
 requireThat(c.type===1&&c.header>=28);
 const count=u32(bytes,c.start+8),flags=u32(bytes,c.start+16),stringBase=c.start+u32(bytes,c.start+20),base=c.start+c.header;
 requireThat(count<=200000&&base+4*count<=stringBase&&stringBase<=c.end);
 return index=>{
  if(index===0xffffffff)return null;
  requireThat(index<count);let p=stringBase+u32(bytes,base+index*4);requireThat(p<c.end);
  if(flags&256){
   const len=()=>{requireThat(p<c.end);const a=bytes[p++];if(a&128){requireThat(p<c.end);return ((a&127)<<8)|bytes[p++]}return a};
   len();const amount=len();requireThat(p+amount<c.end&&bytes[p+amount]===0);return utf8.decode(bytes.subarray(p,p+amount));
  }
  requireThat(p+2<=c.end);let length=u16(bytes,p);p+=2;
  if(length&32768){requireThat(p+2<=c.end);length=(length&32767)*65536+u16(bytes,p);p+=2}
  requireThat(p+length*2+2<=c.end&&u16(bytes,p+length*2)===0);return utf16.decode(bytes.subarray(p,p+length*2));
 };
}
const android='http://schemas.android.com/apk/res/android';
function manifest(bytes){
 const root=chunk(bytes,0);requireThat(root.type===3&&root.end===bytes.length);
 let strings,depth=0,packageName=null,versionName=null,versionCode=null,iconId=null,iconPath=null,label=null;
 for(const c of chunks(bytes,root.header,root.end)){
  if(c.type===1){requireThat(!strings);strings=pool(bytes,c);continue}
  if(c.type===0x0103){depth--;continue}
  if(c.type!==0x0102)continue;
  requireThat(strings&&c.header>=16&&c.start+c.header+20<=c.end);
  const ext=c.start+c.header,tag=strings(u32(bytes,ext+4)),first=u16(bytes,ext+8),stride=u16(bytes,ext+10),count=u16(bytes,ext+12),start=ext+first;
  requireThat(first>=20&&stride>=20&&count<=512&&start+stride*count<=c.end);
  const attrs=new Map();
  for(let i=0;i<count;i++){
   const p=start+stride*i,ns=strings(u32(bytes,p)),name=strings(u32(bytes,p+4)),raw=strings(u32(bytes,p+8)),type=bytes[p+15],value=u32(bytes,p+16);
   requireThat(u16(bytes,p+12)>=8);const key=(ns||'')+':'+name;
   requireThat(!attrs.has(key));attrs.set(key,{type,value,text:type===3?strings(value):null,raw});
  }
  const get=(name)=>attrs.get(android+':'+name);
  if(depth===0&&tag==='manifest'){
   packageName=attrs.get(':package')?.text;versionName=get('versionName')?.text;
   const code=get('versionCode');if(code&&[16,17].includes(code.type))versionCode=code.value;
  }
  if(depth===1&&tag==='application'){
   const icon=get('icon');if(icon?.type===1)iconId=icon.value;if(icon?.type===3)iconPath=icon.text;
   label=get('label')?.text;
  }
  depth++;
 }
 requireThat(depth===0&&typeof packageName==='string'&&/^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/.test(packageName)&&packageName.length<=200);
 if(typeof versionName!=='string'||versionName.length>64||/[\x00-\x1f]/.test(versionName))versionName=null;
 if(typeof label!=='string'||label.length>100||/[\x00-\x1f]/.test(label))label=null;
 return {packageName,versionName,versionCode,iconId,iconPath,label};
}
function resourcePaths(bytes,id){
 const root=chunk(bytes,0);requireThat(root.type===2&&root.end===bytes.length);let strings;const paths=[];
 for(const c of chunks(bytes,root.header,root.end)){
  if(c.type===1){if(!strings)strings=pool(bytes,c);continue}
  if(c.type!==0x0200||c.header<284||u32(bytes,c.start+8)!==(id>>>24)||!strings)continue;
  const offset=c.header>=288?u32(bytes,c.start+284):0;
  for(const t of chunks(bytes,c.start+c.header,c.end)){
   if(t.type!==0x0201||t.header<20||bytes[t.start+8]+offset!==((id>>>16)&255))continue;
   const flags=bytes[t.start+9],idx=id&65535,entries=t.start+u32(bytes,t.start+16),count=u32(bytes,t.start+12),start=t.start+t.header;
   if(flags!==0||idx>=count||start+count*4>entries||entries>t.end)continue;
   const off=u32(bytes,start+idx*4);if(off===0xffffffff)continue;
   const p=entries+off;if(p+8>t.end||u16(bytes,p+2)&1)continue;
   const value=p+u16(bytes,p);
   if(value+8>t.end||u16(bytes,value)<8||bytes[value+3]!==3)continue;
   const name=strings(u32(bytes,value+4));if(name&&!paths.includes(name)&&paths.length<12)paths.push(name);
  }
 }
 return paths;
}
function pngIcon(bytes){
 if(bytes.length<33||!bytes.subarray(0,8).every((n,i)=>n===[137,80,78,71,13,10,26,10][i])||
   new TextDecoder().decode(bytes.subarray(12,16))!=='IHDR')return null;
 const w=view(bytes).getUint32(16),h=view(bytes).getUint32(20);
 if(w<1||h<1||w>512||h>512)return null;
 return 'data:image/png;base64,'+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
}
export async function inspectApk(file){
 if(!file||!(/\.apk$/i.test(file.name))||file.size<22||file.size>20*1024**3)return null;
 try{
  const zip=await archive(file);
  const data=manifest(await zip.entry('AndroidManifest.xml',2*1024**2));let icon=null;
  try{
   const paths=data.iconPath?[data.iconPath]:data.iconId?resourcePaths(await zip.entry('resources.arsc'),data.iconId):[];
   for(const name of paths.filter(n=>/^res\/[a-zA-Z0-9_./-]+\.png$/.test(n)&&!n.includes('..'))){
    try{icon=pngIcon(await zip.entry(name,512*1024));if(icon)break}catch{}
   }
  }catch{}
  return {packageName:data.packageName,versionName:data.versionName,versionCode:data.versionCode,label:data.label,icon,signature:zip.signature};
 }catch{return null}
}
export function apkReleaseHint(name,history,selected='',apk){
 const guess=suggestRelease(name,history,selected);
 if(!apk)return guess;
 const slug=apk.packageName.toLowerCase().replace(/[^a-z0-9]+/g,'-');
 const project=selected||history.find(row=>row.project===guess.project)?.project|| (slug.length<=63?slug:guess.project);
 const prior=history.find(row=>row.project===project);
 const version=typeof apk.versionName==='string'&&/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(apk.versionName)?apk.versionName:guess.version;
 return {project,version,seq:prior?prior.sequence+1:1};
}
