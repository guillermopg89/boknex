import {basename} from 'node:path';
import {lstat,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {inspectPackage} from '../docs/portal/package-check.mjs';

// The recovery smoke test deliberately restricts DNS to Sia's indexer and host domain.
export function allowedSiaHost(host){
 return typeof host==='string'&&/^(?:sia[.]storage|[a-z0-9-]+(?:[.][a-z0-9-]+)*[.]sia[.](?:storage|host))$/i.test(host);
}

// 'trustedPackage' must come from the trusted local checkout, never from an unverified download.
export async function checkArtifact(file,trustedPackage,now=Date.now()){
 const {manifest:m}=await inspectPackage(trustedPackage,now);
 const a=m.artifact, stats=await lstat(file);
 if(!stats.isFile()||basename(file)!==a.name)throw Error('Unexpected artifact file');
 if(a.bytes>32*1024*1024||stats.size!==a.bytes)throw Error('Unexpected artifact size');
 const sha256=createHash('sha256').update(await readFile(file)).digest('hex');
 if(sha256!==a.sha256)throw Error('Unexpected artifact digest');
 return {project:m.project,version:m.version,sequence:m.sequence,name:a.name,bytes:a.bytes,sha256,expiresAt:m.expiresAt};
}
