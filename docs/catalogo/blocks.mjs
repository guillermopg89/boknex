import {sha} from './download.js';
export const blockSize=1024**2;
export async function blockMap(bytes){
 const hashes=[];
 for(let i=0;i<bytes.length;i+=blockSize)hashes.push(await sha(bytes.subarray(i,i+blockSize)));
 return hashes;
}
export async function assemble({artifact:a,deadline},hashes,read,cache,report=()=>{},batch=1){
 if(!Number.isSafeInteger(a.bytes)||a.bytes<1||a.bytes>134217728||!Array.isArray(hashes)||hashes.length!==Math.ceil(a.bytes/blockSize)||hashes.some(h=>typeof h!=='string'||!/^[0-9a-f]{64}$/.test(h)))throw Error('Invalid map');
 const valid=()=>{if(!(Date.now()<deadline))throw Error('Expired')};
 valid();
 if(!Number.isInteger(batch)||batch<1||batch>32)throw Error('Invalid batch');
 let reused=0,range,startOfRange=0;
 const cached=async i=>{
  const b=await cache?.get(hashes[i]).catch(()=>null);
  return b instanceof Uint8Array&&b.length===Math.min(blockSize,a.bytes-i*blockSize)&&await sha(b)===hashes[i]?b:null;
 };
 const bytes=new Uint8Array(a.bytes);
 for(const [i,digest] of hashes.entries()){
  valid();
  const start=i*blockSize,size=Math.min(blockSize,a.bytes-start);
  const buffered=range&&start<startOfRange+range.length;
  let block=buffered?null:await cached(i);
  if(block)reused+=size;
  else{
   if(!buffered){
    let end=i+1;
    while(end<hashes.length&&end-i<batch&&!await cached(end))end++;
    const length=Math.min(a.bytes,end*blockSize)-start;
    valid();range=await read(start,length);startOfRange=start;
    if(!(range instanceof Uint8Array)||range.length!==length)throw Error('Block mismatch');
   }
   block=range.subarray(start-startOfRange,start-startOfRange+size);
   if(await sha(block)!==digest)throw Error('Block mismatch');
   valid();await cache?.put(digest,block).catch(()=>{});
  }
  bytes.set(block,start);report(start+size,reused);
 }
 if(await sha(bytes)!==a.sha256)throw Error('Release mismatch');
 valid();return bytes;
}
export async function browserBlocks(){
 const bin=await caches.open('boknex-public-blocks-v1');
 const link=h=>new URL('./.blocks/'+h,import.meta.url).href;
 const keys=await bin.keys();
 for(const key of keys.slice(0,Math.max(0,keys.length-128)))await bin.delete(key);
 return {
 async get(h){const r=await bin.match(link(h));return r&&new Uint8Array(await r.arrayBuffer())},
 async put(h,data){await bin.put(link(h),new Response(data))},
 async clear(){await caches.delete('boknex-public-blocks-v1')}
 };
}