export function savedSequence(store,project){
 try{
  const value=Number(store.getItem('saved-release:'+project));
  return Number.isSafeInteger(value)&&value>0?value:0;
 }catch{return 0}
}
export function pendingUpdates(apps,releases,store,now=Date.now()){
 const ids=[];
 for(const app of apps){
  const item=releases.get(app.id);
  if(!item||!(item.deadline>now))continue;
  const {project,sequence}=item.manifest;
  const previous=savedSequence(store,project);
  if(previous&&previous<sequence)ids.push(app.id);
 }
 return ids;
}

export function watchCatalog({page,events,clock=Date.now,busy,refresh,repeat=setInterval,clear=clearInterval}){
 let last=clock(),queued=false,running=false,offline=false;
 function check(trigger){
  const now=clock(),delta=now-last;
  if(trigger==='offline'){offline=true;return}
  if(trigger==='online'&&offline){offline=false;queued=true}
  if(delta<0||delta>=(trigger==='resume'?60000:900000))queued=true;
  if(!queued||page.hidden||offline||running||busy())return;
  queued=false;last=now;running=true;
  return Promise.resolve().then(refresh).finally(()=>{running=false});
 }
 const resume=()=>check('resume'),online=()=>check('online'),lost=()=>check('offline');
 const timer=repeat(()=>check('interval'),30000);
 page.addEventListener('visibilitychange',resume);
 events.addEventListener('pageshow',resume);
 events.addEventListener('online',online);
 events.addEventListener('offline',lost);
 return ()=>{clear(timer);page.removeEventListener('visibilitychange',resume);events.removeEventListener('pageshow',resume);events.removeEventListener('online',online);events.removeEventListener('offline',lost)};
}
