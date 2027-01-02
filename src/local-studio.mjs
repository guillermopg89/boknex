import {execFile} from 'node:child_process';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
const docs=fileURLToPath(new URL('../docs/',import.meta.url));
export function localStudio(){
 return createServer(async(req,res)=>{
  const deny=()=>{res.writeHead(404);res.end()};
  if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+req.socket.localPort)return deny();
  let path=req.url.split('?')[0];
  if(path==='/')path='/boknex/portal/publish.html';
  if(['/boknex/portal/','/boknex/catalogo/','/boknex/android/'].includes(path))path+='index.html';
  const lib=path.match(/^\/boknex\/portal\/vendor\/((?:dist|wasm)\/[a-zA-Z0-9_-]+\.(?:js|wasm))$/);
  const asset=path.match(/^\/boknex\/((?:portal|catalogo|android)\/(?:hash\/)?[a-zA-Z0-9_-]+\.(?:html|mjs|js)|android\/Boknex-[0-9.]+[.]apk|catalogo\/trinab[.]png|catalogo\/trinab-(?:en|es)-(?:home|answer|training)[.]png|built-on-sia.png|licenses.txt)$/);
  if(!lib&&!asset)return deny();
  try{
   let bytes=await readFile(lib?join(docs,'portal/vendor',lib[1]):join(docs,asset[1]));
   const mime={apk:'application/vnd.android.package-archive',js:'text/javascript',mjs:'text/javascript',html:'text/html',wasm:'application/wasm',png:'image/png',txt:'text/plain'};
   res.writeHead(200,{'Content-Type':mime[path.split('.').pop()],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin'});
   res.end(bytes);
  }catch{deny()}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const server=localStudio();
 server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'Port 4176 is busy. Close the other instance and try again.':'Could not start Studio.');
  process.exitCode=1;
 });
 server.listen(4176,'127.0.0.1',()=>{
  const base='http://127.0.0.1:4176/boknex/';
  console.log(base+'catalogo/',base+'portal/publish.html');
  if(process.platform==='win32'&&process.argv.includes('--open')){
   execFile('rundll32.exe',['url.dll,FileProtocolHandler',base+(process.argv.includes('--publish')?'portal/publish.html':'catalogo/')],error=>{if(error)console.error('Open the catalog URL above.')});
  }
 });
}
