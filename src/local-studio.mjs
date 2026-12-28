import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const docs=fileURLToPath(new URL('../docs/',import.meta.url));
export function localStudio(){
 const sdk=dirname(dirname(createRequire(import.meta.url).resolve('@siafoundation/sia-storage')));
 return createServer(async(req,res)=>{
  const deny=()=>{res.writeHead(404);res.end()};
  if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+req.socket.localPort)return deny();
  let path=req.url.split('?')[0];
  if(['/','/boknex/portal/'].includes(path))path='/boknex/portal/publish.html';
  if(path==='/boknex/catalogo/')path+='index.html';
  const lib=path.match(/^\/sdk\/((?:dist|wasm)\/[a-zA-Z0-9_-]+\.(?:js|wasm))$/);
  const asset=path.match(/^\/boknex\/((?:portal|catalogo)\/(?:hash\/)?[a-zA-Z0-9_-]+\.(?:html|mjs|js)|built-on-sia.png|licenses.txt)$/);
  if(!lib&&!asset)return deny();
  try{
   let bytes=await readFile(lib?join(sdk,lib[1]):join(docs,asset[1]));
   if(path.endsWith('.html'))bytes=Buffer.from(bytes.toString().replace('connect-src https:',"connect-src 'self' https:"));
   if(path.endsWith('/portal/sdk.mjs'))bytes=Buffer.from(bytes.toString().replace('https://cdn.jsdelivr.net/npm/@siafoundation/sia-storage@0.2.0/','/sdk/'));
   const mime={js:'text/javascript',mjs:'text/javascript',html:'text/html',wasm:'application/wasm',png:'image/png',txt:'text/plain'};
   res.writeHead(200,{'Content-Type':mime[path.split('.').pop()],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin'});
   res.end(bytes);
  }catch{deny()}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{localStudio().listen(4176,'127.0.0.1',()=>console.log('http://127.0.0.1:4176/boknex/portal/publish.html'))}
 catch{console.error('Install @siafoundation/sia-storage@0.2.0 first.');process.exitCode=1}
}
