import { sign, verify, createPublicKey } from 'node:crypto';
import { normalizeManifest, exactKeys } from './manifest-schema.mjs';
export { normalizeManifest };
const bytes=m=>Buffer.from(JSON.stringify(normalizeManifest(m)),'utf8');
export function signManifest(m, privateKey) {
  if(privateKey.asymmetricKeyType!=='ed25519') throw Error('Ed25519 required');
  return {manifest:normalizeManifest(m),signature:sign(null,bytes(m),privateKey).toString('hex')};
}
export function verifyManifest(envelope, trustedKey, {project,minSequence=1,now=Date.now(),allowedIndexers=['https://sia.storage']}={}) {
  exactKeys(envelope,['manifest','signature']);
  const m=normalizeManifest(envelope.manifest);
  const key=trustedKey?.type==='public'?trustedKey:createPublicKey(trustedKey);
  if(key.asymmetricKeyType!=='ed25519'||typeof envelope.signature!=='string'||!/^[a-f0-9]{128}$/.test(envelope.signature)||!verify(null,bytes(m),key,Buffer.from(envelope.signature,'hex'))) throw Error('Invalid signature');
  if(typeof project!=='string'||m.project!==project) throw Error('Wrong project');
  if(!Number.isSafeInteger(minSequence)||minSequence<1||m.sequence<minSequence) throw Error('Rollback rejected');
  if(!Number.isFinite(now)||Date.parse(m.expiresAt)<=now) throw Error('Expired release');
  if(!Array.isArray(allowedIndexers)||!allowedIndexers.includes(m.artifact.indexer)) throw Error('Untrusted indexer');
  return m;
}
