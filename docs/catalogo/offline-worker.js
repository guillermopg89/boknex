const version='boknex-shell-v7';
const paths=['trinab.png','gallery.mjs','trinab-en-home.png','trinab-en-answer.png','trinab-en-training.png','trinab-es-home.png','trinab-es-answer.png','trinab-es-training.png','beta.mjs','release-info.mjs','discover.mjs','download-progress.mjs','following.mjs','index.html','reader-sia.html','reader-sia.mjs','store.js','offline.mjs','sources.mjs','reader-route.mjs','blocks.mjs','transfer.mjs','activity.mjs','reports.mjs','download.js','pending.js','language.js','listings.js','manifest.js','sia-index.mjs','../portal/sdk.mjs','../built-on-sia.png','../licenses.txt'];
const urls=new Set(paths.map(p=>new URL(p,self.location.href).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const bin=await caches.open(version);
 await bin.addAll([...urls].map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),caches.delete('boknex-shell-v1'),caches.delete('boknex-shell-v2'),caches.delete('boknex-shell-v3'),caches.delete('boknex-shell-v4'),caches.delete('boknex-shell-v5'),caches.delete('boknex-shell-v6')])));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 if(url.href.split('?')[0]===self.registration.scope)url.pathname+='index.html';
 url.search='';
 if(!urls.has(url.href))return;
 event.respondWith((async()=>{
  try{
   const response=await fetch(event.request,{signal:AbortSignal.timeout(6000)});
   if(response.ok)return response;
  }catch{}
  return await (await caches.open(version)).match(url.href)||Response.error();
 })());
});
