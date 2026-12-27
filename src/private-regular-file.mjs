import {lstat,open} from 'node:fs/promises';
import {constants} from 'node:fs';
export function samePrivateFile(a,b){
 return !!a&&!!b&&a.isFile()&&b.isFile()&&a.nlink===1n&&b.nlink===1n&&['dev','ino','size','mtimeNs','ctimeNs'].every(k=>a[k]===b[k]);
}
// Requires an application-private parent directory. Reject aliases, oversized
// inputs, incomplete reads and observed replacement/mutation of the path.
export async function readPrivateRegularFile(path,max,{missing=false}={}){
 if(!Number.isSafeInteger(max)||max<1||max>16*1024*1024)throw Error('Invalid local file size limit');
 let first;try{first=await lstat(path,{bigint:true});}catch(e){if(missing&&e.code==='ENOENT')return null;throw e;}
 if(!first.isFile()||first.nlink!==1n||first.size<1n||first.size>BigInt(max))throw Error('Invalid private regular file');
 // ENOENT after the initial lstat means a change, never initial absence.
 let handle;try{handle=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0));}catch(e){throw Error('Private file changed before open',{cause:e});}
 try{
  const before=await handle.stat({bigint:true});if(!samePrivateFile(first,before))throw Error('Private file changed before read');
  const bytes=Buffer.alloc(Number(before.size)+1);let at=0;
  while(at<bytes.length){const {bytesRead}=await handle.read(bytes,at,bytes.length-at,at);if(!bytesRead)break;at+=bytesRead;}
  const after=await handle.stat({bigint:true});
  let current;try{current=await lstat(path,{bigint:true});}catch(e){throw Error('Private file changed during read',{cause:e});}
  if(BigInt(at)!==before.size||!samePrivateFile(before,after)||!samePrivateFile(after,current))throw Error('Private file changed during read');
  return {bytes:bytes.subarray(0,at),stat:after};
 }finally{await handle.close();}
}
export function decodePrivateJson(bytes){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
