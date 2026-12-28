const key='boknex-local-activity-1';
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function activity(store){
 const empty={verified:0,received:0,reused:0};
 try{
  const {verified,received,reused}=JSON.parse(store.getItem(key));
  if([verified,received,reused].every(count))return {verified,received,reused};
 }catch{}
 return empty;
}
export function record(store,size,reused){
 if(!count(size)||!size||!count(reused)||reused>size)return;
 const a=activity(store);
 a.verified++;a.received+=size-reused;a.reused+=reused;
 if(Object.values(a).every(count))try{store.setItem(key,JSON.stringify(a))}catch{}
}
export function reset(store){store.removeItem(key)}
