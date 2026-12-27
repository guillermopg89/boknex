const pins=[
  [
    "dist/index.js",
    "24c19b46f869ec3475d81ca4b77048f7475a3f587c5b549009c31ac41b9a8cf3"
  ],
  [
    "dist/chunk-KE73LO5C.js",
    "48b6a99081568d2ab6b24a64b0be7049cb08eb94ad70a699dcf6e477e95e30f6"
  ],
  [
    "wasm/sia_storage_wasm.js",
    "a64997ec3c4c8ba7698363f0394370433621e4b6c752463dc07ef1ada9219fb3"
  ],
  [
    "wasm/sia_storage_wasm_bg.wasm",
    "9ca3190e50791fa697b1a9acd9c83244388c6a0d1ebf8e4454b9a35d28694f8e"
  ]
];

// Fetch only on request. Verify every byte before importing any code.
async function checked([path,digest]){
 const r=await fetch('https://cdn.jsdelivr.net/npm/@siafoundation/sia-storage@0.2.0/'+path,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',integrity:'sha256-'+btoa(String.fromCharCode(...digest.match(/../g).map(s=>parseInt(s,16)))),signal:AbortSignal.timeout(35000)});
 if(!r.ok)throw Error('SDK unavailable');
 return path.endsWith('.wasm')?r.arrayBuffer():r.text();
}
async function initialize(){
 const [entry,chunk,wrapper,binary]=await Promise.all(pins.map(checked));
 const urls=[];
 function moduleURL(source){
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  urls.push(url);return url;
 }
 try{
  const glue=moduleURL(wrapper);
  await (await import(glue)).default({module_or_path:binary});
  const sdk=await import(moduleURL(entry.replaceAll('../wasm/sia_storage_wasm.js',glue).replaceAll('./chunk-KE73LO5C.js',moduleURL(chunk))));
  await sdk.initSia();
  return sdk;
 }finally{urls.forEach(url=>URL.revokeObjectURL(url))}
}
let pending;
export function loadSia(){return pending??=initialize().catch(e=>{pending=null;throw e})}
