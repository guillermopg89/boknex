import {buildBinaryDelta,binaryDeltaLimit} from './binary-delta.mjs';
import {sha} from '../catalogo/download.js';

// This is a local payload estimate, not a signed release or storage quote.
export async function compareVersions(base,target){
 if([base,target].some(f=>!(f instanceof Blob)||f.size<1||f.size>binaryDeltaLimit))throw Error('Invalid delta input');
 const fullBytes=target.size;
 const patch=await buildBinaryDelta(base,target,{profile:'dense'});
 if(patch)return {mode:'delta',fullBytes,transferBytes:patch.blob.size,savedBytes:fullBytes-patch.blob.size};
 if(base.size===fullBytes){
  const [a,b]=await Promise.all([base,target].map(async f=>sha(new Uint8Array(await f.arrayBuffer()))));
  if(a===b)return {mode:'identical',fullBytes,transferBytes:null,savedBytes:null};
 }
 return {mode:'full',fullBytes,transferBytes:fullBytes,savedBytes:0};
}
