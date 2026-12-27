const hex64 = /^[a-f0-9]{64}$/;
export const RELEASE_PLATFORMS=Object.freeze(['any','windows','android','linux','macos','web']);
export const RELEASE_ARCHITECTURES=Object.freeze(['any','x86','x64','arm','arm64']);
export const MAX_RELEASE_NOTES_BYTES=1024;
// Tracks have distinct signed project identities, storage feeds and rollback state.
// This avoids filtering an authenticated stable history to silently accept older releases.
export function releaseTrackProject(base,track='stable'){
 if(typeof base!=='string'||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(base)||base.endsWith('--beta')||!['stable','beta'].includes(track))throw Error('Invalid release track');
 const project=track==='beta'?base+'--beta':base;
 if(project.length>63)throw Error('Release track identifier too long');
 return project;
}
export function releaseTrack(project){return typeof project==='string'&&project.endsWith('--beta')?'beta':'stable';}
export function normalizeReleaseDetails(raw){
  exactKeys(raw,['notes','platform','architecture']);
  if(typeof raw.notes!=='string'||new TextEncoder().encode(raw.notes).length>MAX_RELEASE_NOTES_BYTES||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(raw.notes)||!RELEASE_PLATFORMS.includes(raw.platform)||!RELEASE_ARCHITECTURES.includes(raw.architecture)||(raw.platform==='any'&&raw.architecture!=='any'))throw Error('Invalid release details');
  return {notes:raw.notes,platform:raw.platform,architecture:raw.architecture};
}
// Automated clients must explicitly configure a matching target. No fallback to older releases.
export function checkReleaseTarget(manifest,{platform='any',architecture='any'}={}){
  if(!RELEASE_PLATFORMS.includes(platform)||!RELEASE_ARCHITECTURES.includes(architecture)||(platform==='any'&&architecture!=='any'))throw Error('Invalid update target');
  const d=manifest.details;
  if(d&&((d.platform!=='any'&&d.platform!==platform)||(d.architecture!=='any'&&d.architecture!==architecture)))throw Error('Incompatible release target');
}
export function exactKeys(o, keys) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw Error('Invalid manifest fields');
  const actual = Object.keys(o);
  if (actual.length !== keys.length || !keys.every(key=>actual.includes(key))) throw Error('Invalid manifest fields');
}
export function normalizeManifest(m) {
  exactKeys(m,['schema','project','version','sequence','expiresAt','artifact',...(m?.schema===2?['details']:[])]);
  if(![1,2].includes(m.schema) || typeof m.project!=='string' || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(m.project) || typeof m.version!=='string' || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(m.version) || m.version.length>64 || !Number.isSafeInteger(m.sequence) || m.sequence<1) throw Error('Invalid release identity');
  if(typeof m.expiresAt!=='string'|| !Number.isFinite(Date.parse(m.expiresAt)) || new Date(m.expiresAt).toISOString()!==m.expiresAt) throw Error('Invalid expiry');
  const a=m.artifact;
  exactKeys(a,['name','bytes','sha256','indexer','objectId','sharingSeed']);
  if(typeof a.name!=='string'|| !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(a.name) || a.name.endsWith('.') || /^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(?:\.|$)/i.test(a.name) || !Number.isSafeInteger(a.bytes)||a.bytes<1|| typeof a.sha256!=='string'|| !hex64.test(a.sha256)||typeof a.sharingSeed!=='string'|| !hex64.test(a.sharingSeed)|| typeof a.objectId!=='string'|| !/^[a-zA-Z0-9:_-]{1,256}$/.test(a.objectId)) throw Error('Invalid artifact');
  if(typeof a.indexer!=='string') throw Error('Invalid indexer');
  const u=new URL(a.indexer);
  if(u.protocol!=='https:'||u.origin!==a.indexer||u.username||u.password) throw Error('Invalid indexer');
  return {schema:m.schema,project:m.project,version:m.version,sequence:m.sequence,expiresAt:m.expiresAt,artifact:{name:a.name,bytes:a.bytes,sha256:a.sha256,indexer:a.indexer,objectId:a.objectId,sharingSeed:a.sharingSeed},...(m.schema===2?{details:normalizeReleaseDetails(m.details)}:{})};
}
