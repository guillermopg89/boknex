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
