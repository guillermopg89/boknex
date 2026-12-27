import {createPublicKey,generateKeyPairSync,createHash} from 'node:crypto';
import {mkdtemp,rm,statfs} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {signManifest,verifyManifest} from './manifest.mjs';
import {readPrivateRegularFile,decodePrivateJson} from './private-regular-file.mjs';
import {createSiaArtifactReader} from './sia-recipient.mjs';
import {stageArtifact} from './stage-artifact.mjs';
import {MAX_DESKTOP_ARTIFACT_BYTES} from './transfer-limits.mjs';

export async function inspectPair({manifests,key,project,minSequence,limit,workspace,mode='sia',local,connect,clock=Date.now}){
 if(!['sia','demo'].includes(mode)||manifests.length!==2||!Number.isSafeInteger(limit)||limit<1||limit>MAX_DESKTOP_ARTIFACT_BYTES||key.type!=='public')throw Error('Invalid settings');
 const snapshots=structuredClone(manifests);
 const check=()=>snapshots.map(envelope=>verifyManifest(envelope,key,{project,minSequence,now:clock()}));
 const [a,b]=check();
 if(a.sequence>=b.sequence||a.version===b.version||a.artifact.sha256===b.artifact.sha256)throw Error('Expected two distinct releases in sequence order');
 const bytes=a.artifact.bytes+b.artifact.bytes;
 if(bytes>limit)throw Error('Combined payload exceeds limit');
 if(mode==='sia'&&[a,b].some(m=>m.artifact.objectId==='local-only'||/^0{64}$/.test(m.artifact.sharingSeed)))throw Error('Missing Sia reference');
 const dir=await mkdtemp(join(workspace,'boknex-pair-'));
 try{
  const space=await statfs(dir,{bigint:true});
  if(space.bavail*space.bsize<BigInt(bytes)+16777216n)throw Error('Insufficient space');
  const read=createSiaArtifactReader({connect,maxRetries:1});
  for(const [index,m] of [a,b].entries()){
   check();
   const x=m.artifact;
   const stream=mode==='demo'?[local[index]]:await read(x,{signal:AbortSignal.timeout(300000)});
   await stageArtifact(stream,join(dir,String(index)),x.bytes,x.sha256,{beforeCommit:check});
  }
  check();
  // Local self-report. Do not output user-controlled labels, keys, paths or access data.
  return {tool:'Boknex Reader',mode:mode==='demo'?'offline-demo':connect?'test-adapter':'sia',verified:2,combinedBytes:bytes,sequenceAdvanced:true,distinctPayloads:true};
 }finally{await rm(dir,{recursive:true,force:true})}
}
export async function demo(){
 const {privateKey,publicKey}=generateKeyPairSync('ed25519'),local=[Buffer.from('first release'),Buffer.from('second release')];
 const manifests=local.map((buf,i)=>signManifest({schema:1,project:'sample',version:'1.0.'+i,sequence:i+1,expiresAt:new Date(Date.now()+60000).toISOString(),artifact:{name:'demo.bin',bytes:buf.length,sha256:createHash('sha256').update(buf).digest('hex'),indexer:'https://sia.storage',objectId:'local-only',sharingSeed:'0'.repeat(64)}},privateKey));
 return inspectPair({mode:'demo',local,manifests,key:publicKey,project:'sample',minSequence:1,limit:1024,workspace:tmpdir()});
}
async function main(args){
 if(args.length===1&&args[0]==='demo')return demo();
 const [mode,pem,project,floor,cap,workspace,first,second]=args;
 if(mode!=='--read-sia'||args.length!==8||![floor,cap].every(s=>/^[1-9][0-9]*$/.test(s)))throw Error('Invalid arguments');
 const text=(await readPrivateRegularFile(pem,4096)).bytes.toString('utf8').trim();
 if(!/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END PUBLIC KEY-----$/.test(text))throw Error('Public key required');
 const manifests=await Promise.all([first,second].map(async p=>decodePrivateJson((await readPrivateRegularFile(p,65536)).bytes)));
 return inspectPair({manifests,key:createPublicKey(text),project,minSequence:Number(floor),limit:Number(cap),workspace});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main(process.argv.slice(2)).then(r=>console.log(JSON.stringify(r))).catch(()=>{console.error('Pilot failed. Check the trusted public key, project, sequence, payload limit, file permissions, expiry and connectivity. See PILOT.md.');process.exitCode=1});
