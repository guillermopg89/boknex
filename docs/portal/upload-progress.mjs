// Aggregate SDK completion events without collecting host identities.
export const MAX_TRACKED_SLABS=640;
// Readback UI updates are advisory; the final 100% is emitted only after
// the independent length and SHA-256 checks have passed.
export function createReadbackProgress({clock=()=>performance.now(),notify=()=>{}}={}){
 let last=-1,at=-Infinity,complete=false;
 const send=percent=>{last=percent;at=clock();try{notify('Verifying remote bytes: '+percent+'%');}catch{}};
 return {
  update(bytes,total){
   if(complete||!Number.isSafeInteger(bytes)||!Number.isSafeInteger(total)||total<1||bytes<1||bytes>total)return;
   const percent=Math.min(99,Math.floor(bytes/total*100));
   if(percent>last&&clock()-at>=125)send(percent);
  },
  verified(){if(!complete){complete=true;send(100);}}
 };
}
export function createUploadProgress({clock=()=>performance.now(),notify=()=>{}}={}){
 const slabs=new Map(),completionTimes=[];
 let completed=0,transferred=0,lastNotice=-Infinity,firstMs=null,lastMs=null,truncated=false;
 const start=clock();
 return {
  onShardUploaded(event){
   const {slabIndex,shardIndex,shardSize,elapsedMs}=event??{};
   if(!Number.isSafeInteger(slabIndex)||slabIndex<0||slabIndex>4096||!Number.isSafeInteger(shardIndex)||shardIndex<0||shardIndex>255||!Number.isSafeInteger(shardSize)||shardSize<1||!Number.isFinite(elapsedMs)||elapsedMs<0)return;
   let slab=slabs.get(slabIndex);
   if(!slab){if(slabs.size>=MAX_TRACKED_SLABS){truncated=true;return;}slab={seen:new Set(),bytes:0,maxShardMs:0,firstCompletionMs:null,lastCompletionMs:0};slabs.set(slabIndex,slab);}
   if(slab.seen.has(shardIndex))return;
   const now=clock(),sinceStart=Math.max(0,Math.round(now-start));
   slab.seen.add(shardIndex);slab.bytes+=shardSize;slab.maxShardMs=Math.max(slab.maxShardMs,Math.round(elapsedMs));
   slab.firstCompletionMs??=sinceStart;slab.lastCompletionMs=sinceStart;
   completionTimes.push(sinceStart);completed++;transferred+=shardSize;firstMs??=sinceStart;lastMs=sinceStart;
   if(now-lastNotice>=500){lastNotice=now;try{notify('Uploading: '+completed+' completed shards across '+slabs.size+' block(s)...');}catch{}}
  },
  summary(){
   const at95Ms=completed?completionTimes[Math.ceil(completed*0.95)-1]:null;
   return {truncated,at95Ms:truncated?null:at95Ms,tailAfter95Ms:completed&&!truncated?lastMs-at95Ms:null,completedShards:completed,reportedShardBytes:transferred,firstCompletionMs:firstMs,lastCompletionMs:lastMs,slabs:[...slabs].sort((a,b)=>a[0]-b[0]).map(([index,s])=>({index,completedShards:s.seen.size,reportedShardBytes:s.bytes,maxShardMs:s.maxShardMs,firstCompletionMs:s.firstCompletionMs,lastCompletionMs:s.lastCompletionMs}))};
  }
 };
}
