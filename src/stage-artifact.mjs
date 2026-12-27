import {createHash,randomUUID} from 'node:crypto';
import {open,link,unlink} from 'node:fs/promises';
import {dirname,join} from 'node:path';
// Bounded coalescing of small chunks, preserving backpressure and atomic visibility.
export async function stageArtifact(stream,destination,expectedBytes,expectedHash,{bufferBytes=1024*1024,onProgress=()=>{},beforeCommit=()=>{}}={}) {
  if(!Number.isSafeInteger(expectedBytes)||expectedBytes<1||typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash))throw Error('Invalid expected artifact');
  if(!Number.isSafeInteger(bufferBytes)||bufferBytes<0||bufferBytes>4*1024*1024)throw Error('Invalid write buffer');
  if(typeof beforeCommit!=='function')throw Error('Invalid commit policy');
  const temp=join(dirname(destination),'.release-part-'+randomUUID());
  let handle=await open(temp,'wx',0o600);
  let bytes=0,used=0;
  const hash=createHash('sha256');
  const pending=Buffer.allocUnsafe(Math.min(bufferBytes,expectedBytes));
  async function write(chunk){
    for(let offset=0;offset<chunk.byteLength;){
      const {bytesWritten}=await handle.write(chunk,offset,chunk.byteLength-offset,null);
      if(!bytesWritten)throw Error('Incomplete file write');
      offset+=bytesWritten;
    }
  }
  async function flush(){
    if(used){await write(pending.subarray(0,used));used=0;}
  }
  try {
    for await(const chunk of stream) {
      if(!(chunk instanceof Uint8Array))throw Error('Expected binary chunk');
      bytes+=chunk.byteLength;
      if(bytes>expectedBytes)throw Error('Unexpected artifact length');
      hash.update(chunk);
      if(chunk.byteLength>=pending.length){await flush();await write(chunk);}
      else{
        if(used+chunk.byteLength>pending.length)await flush();
        pending.set(chunk,used);used+=chunk.byteLength;
      }
      try{onProgress({bytes,writtenBytes:bytes-used,total:expectedBytes,resumedFrom:0});}catch{}
    }
    const sha256=hash.digest('hex');
    if(bytes!==expectedBytes||sha256!==expectedHash)throw Error('Artifact integrity failure');
    await flush();
    await handle.sync();
    await beforeCommit();
    await handle.close();
    handle=null;
    await link(temp,destination);
    return {bytes,sha256};
  } finally {
    try {if(handle)await handle.close();}
    finally {await unlink(temp);}
  }
}
