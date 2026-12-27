import {resumeStream,isDownloadCancellationUnconfirmed} from '../web/resume-stream.mjs';
// Read-only transport. No publisher credentials, storage writes or installation.
async function connectOfficial(indexer,seed){
  const {initSia,SharedSdk}=await import('@siafoundation/sia-storage');
  await initSia();
  return SharedSdk.connect(indexer,seed);
}
export async function openSharedObject(artifact,connect=connectOfficial,signal){
 signal?.throwIfAborted();
 if(artifact.indexer!=='https://sia.storage')throw Error('Unsupported indexer in recipient prototype');
 if(!/^[a-f0-9]{64}$/.test(artifact.sharingSeed)||/^0{64}$/.test(artifact.sharingSeed))throw Error('Invalid or local-only sharing reference');
 if(typeof artifact.objectId!=='string'||!artifact.objectId||!Number.isSafeInteger(artifact.bytes)||artifact.bytes<1)throw Error('Invalid artifact reference');
 let sdk,object;
 try{sdk=await connect(artifact.indexer,Buffer.from(artifact.sharingSeed,'hex'));signal?.throwIfAborted();object=await sdk.object(artifact.objectId);signal?.throwIfAborted();}
 catch{signal?.throwIfAborted();throw Error('Sia shared object unavailable');}
 if(object.id()!==artifact.objectId||object.size()!==BigInt(artifact.bytes))throw Error('Sia object identity or size mismatch');
 return {sdk,object};
}
export function createSiaArtifactReader({connect=connectOfficial,maxRetries=1,onRetry=()=>{},delay,maxBufferedChunks,idleTimeoutMs,cancelTimeoutMs,downloadProgress}={}){
  if(downloadProgress!==undefined&&typeof downloadProgress?.begin!=='function')throw Error('Invalid download progress observer');
  if(maxBufferedChunks!==undefined&&![1,2,3,8].includes(maxBufferedChunks))throw Error("Invalid download buffer setting");
  return async (artifact,{offset:initialOffset=0,signal}={})=>{
    signal?.throwIfAborted();
    if(!Number.isSafeInteger(initialOffset)||initialOffset<0||initialOffset>=artifact.bytes)throw Error('Invalid download offset');
    const {sdk,object}=await openSharedObject(artifact,connect,signal);
    const open=relativeOffset=>{
      const offset=initialOffset+relativeOffset;
      try{
        const options=offset?{offset:BigInt(offset)}:{};
        if(maxBufferedChunks!==undefined)options.maxBufferedChunks=maxBufferedChunks;
        if(downloadProgress){
          const observe=downloadProgress.begin(offset);
          options.onShardDownloaded=event=>{try{observe(event);}catch{}};
        }
        const stream=Object.keys(options).length?sdk.download(object,options):sdk.download(object);
        return typeof stream?.getReader==='function'?stream:ReadableStream.from(stream);
      }catch{throw Error('Sia download could not start');}
    };
    return (async function*(){
      try{yield* resumeStream(open,{bytes:artifact.bytes-initialOffset,maxRetries,onRetry:r=>onRetry({...r,offset:r.offset+initialOffset,bytes:artifact.bytes}),delay,idleTimeoutMs,cancelTimeoutMs,signal});}
      catch(error){if(signal?.aborted||isDownloadCancellationUnconfirmed(error))throw error;throw Error('Sia download interrupted');}
    })();
  };
}
