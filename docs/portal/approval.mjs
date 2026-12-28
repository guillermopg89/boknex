// An explicit visit to the approval link arms one return check.
export function onApprovalReturn(link,button,page,events){
 let pending=false;
 link.addEventListener('click',()=>{pending=true});
 button.addEventListener('click',()=>{pending=false});
 function resume(){
  if(!pending||page.visibilityState!=='visible'||button.disabled||!link.href)return;
  pending=false;
  button.click();
 }
 events.addEventListener('focus',resume);
 page.addEventListener('visibilitychange',resume);
}
