import {MAX_DESKTOP_ARTIFACT_BYTES} from './transfer-limits.mjs';
import {createPublicKey} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat,statfs} from 'node:fs/promises';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyManifest} from './manifest.mjs';
import {stageArtifact} from './stage-artifact.mjs';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {createSiaArtifactReader} from './sia-recipient.mjs';

export async function readRelease(args,{connect,clock=Date.now}={}) {
  const [mode,metadata,keyFile,project,floor,limit,destination,source]=args;
  if (!((mode==='local' && args.length===8)||(mode==='sia' && args.length===7)) ||
      ![floor,limit].every(x=>/^[1-9][0-9]*$/.test(x)&&Number.isSafeInteger(Number(x)))) {
    throw Error('Expected local|sia manifest public.pem project minSequence maxBytes output [localInput]');
  }
  const envelope=decodePrivateJson((await readPrivateRegularFile(metadata,65536)).bytes);
  const pem=(await readPrivateRegularFile(keyFile,4096)).bytes.toString('utf8').trim();
  if(!/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END PUBLIC KEY-----$/.test(pem)) throw Error('Expected SPKI public key');
  const key=createPublicKey(pem);
  const check=()=>verifyManifest(envelope,key,{project,minSequence:Number(floor),now:clock()});
  const {artifact,sequence,version}=check();
  if(artifact.bytes>Math.min(Number(limit),MAX_DESKTOP_ARTIFACT_BYTES)) throw Error('Payload exceeds limit');
  try {await lstat(destination);throw Error('Destination exists');}
  catch(e){if(e.code!=='ENOENT')throw e;}
  const space=await statfs(dirname(destination),{bigint:true});
  if(space.bavail*space.bsize<BigInt(artifact.bytes)+16777216n)throw Error('Insufficient space');
  if(mode==='local'){
    const info=await lstat(source);
    if(!info.isFile()||info.size!==artifact.bytes)throw Error('Invalid local input');
  }
  const stream=mode==='local'?createReadStream(source):await createSiaArtifactReader({connect})(artifact);
  const result=await stageArtifact(stream,destination,artifact.bytes,artifact.sha256,{beforeCommit:check});
  return {project,version,sequence,...result};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(await readRelease(process.argv.slice(2))));}
  catch{console.error('Boknex could not verify or export the release. Check parameters, trust, storage and connectivity.');process.exitCode=1;}
}
