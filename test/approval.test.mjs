import test from 'node:test';
import assert from 'node:assert/strict';
import {onApprovalReturn} from '../docs/portal/approval.mjs';
test('space check requires link activation, fires once on return and respects manual retry',()=>{
 const link=new EventTarget(),button=new EventTarget(),page=new EventTarget(),events=new EventTarget();
 link.href='https://sia.storage/';page.visibilityState='visible';
 let n=0;button.click=()=>{n++;button.dispatchEvent(new Event('click'))};
 onApprovalReturn(link,button,page,events);
 const focus=()=>events.dispatchEvent(new Event('focus')),arm=()=>link.dispatchEvent(new Event('click'));
 focus();assert.equal(n,0);
 arm();page.visibilityState='hidden';focus();assert.equal(n,0);
 page.visibilityState='visible';page.dispatchEvent(new Event('visibilitychange'));focus();assert.equal(n,1);
 arm();button.click();focus();assert.equal(n,2);
 arm();button.disabled=true;focus();assert.equal(n,2);
});
