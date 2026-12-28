import {inspect} from './inspect.mjs';
// Call only with the verified result of inspectRequest.
export async function compareRelease(checked,file,progress=()=>{},active=()=>true){
 const manifest=checked.entry?.envelope.manifest;
 const release=manifest??checked.publicJSON.data;
 const expected=manifest?.artifact??release;
 const expires=Date.parse(release.expiresAt);
 const check=()=>{
  if(!active())throw Error('cancelled');
  if(!(expires>Date.now()))throw Error('expired');
 };
 check();
 if(file.name!==expected.name&&manifest)return 'name';
 if(file.size!==expected.bytes)return 'size';
 const digest=await inspect(file,n=>progress(Math.floor(100*n/file.size)),check);
 check();
 return digest===expected.sha256?'match':'content';
}
