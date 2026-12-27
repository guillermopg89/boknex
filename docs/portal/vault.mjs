import {importSigner} from './publisher.mjs';
const utf=new TextEncoder(),random=n=>crypto.getRandomValues(new Uint8Array(n));
async function key(password,salt){
 if(password.length<12)throw Error('Password too short');
 const base=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function createVault(sdk,password){
 const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const bytes=new Uint8Array(await crypto.subtle.exportKey('pkcs8',pair.privateKey));
 const pem='-----BEGIN PRIVATE KEY-----\n'+btoa(String.fromCharCode(...bytes))+'\n-----END PRIVATE KEY-----';
 const salt=random(16),iv=random(12);
 const data=utf.encode(JSON.stringify({phrase:sdk.generateRecoveryPhrase(),pem}));
 try{
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),data);
  return new Blob(['BKN1',salt,iv,ciphertext]);
 }finally{bytes.fill(0);data.fill(0)}
}
export async function unlock(file,password){
 if(!file||file.size<64||file.size>4096||await file.slice(0,4).text()!=='BKN1')throw Error('Invalid vault');
 const b=new Uint8Array(await file.arrayBuffer());
 const clear=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(20,32)},await key(password,b.slice(4,20)),b.slice(32)));
 try{
  const {phrase,pem}=JSON.parse(new TextDecoder().decode(clear));
  return {phrase,signer:await importSigner(pem)};
 }finally{clear.fill(0)}
}
