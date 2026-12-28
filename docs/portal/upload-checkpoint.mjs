// Store SDK-sealed metadata only. The original file and the account are needed again.
export async function uploadStore(){
 const db=await new Promise((ok,fail)=>{
  const req=indexedDB.open('boknex-upload-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('progress');
  req.onsuccess=()=>ok(req.result);
  req.onerror=req.onblocked=()=>fail(Error('Storage unavailable'));
 });
 const run=(mode,operation)=>new Promise((ok,fail)=>{
  const tx=db.transaction('progress',mode),req=operation(tx.objectStore('progress'));
  tx.oncomplete=()=>ok(req.result);
  tx.onabort=()=>fail(tx.error);
 });
 return {get:id=>run('readonly',s=>s.get(id)),put:(id,v)=>run('readwrite',s=>s.put(v,id)),
  remove:id=>run('readwrite',s=>s.delete(id)),close:()=>db.close()};
}
export async function uploadParts({lib,account,file,options,store,id,step,progress,confirmResume}){
 let obj,offset=0;
 const withKey=fn=>{const key=account.appKey();try{return fn(key)}finally{key.free?.()}};
 try{
  const saved=await store.get(id);
  if(saved){
   obj=withKey(key=>lib.PinnedObject.open(key,saved.sealed));
   offset=Number(obj.size());
   if(!Number.isSafeInteger(offset)||offset<=0||offset>=file.size||offset%step||offset!==saved.offset)throw Error('Invalid upload checkpoint');
   if(!await confirmResume(offset))throw Error('Cancelled');
  }
  while(offset<file.size){
   const end=Math.min(offset+step,file.size);
   const next=await account.upload(obj??new lib.PinnedObject(),file.slice(offset,end).stream(),options);
   obj=next;
   if(Number(obj.size())!==end)throw Error('Unexpected append size');
   offset=end;
   if(end<file.size){
    const sealed=withKey(key=>obj.seal(key));
    await store.put(id,{sealed,offset});
    progress('Saved '+Math.floor(end/1048576)+' MiB');
   }
  }
  const result=obj;obj=null;return result;
 }finally{try{obj?.free?.()}catch{}}
}
