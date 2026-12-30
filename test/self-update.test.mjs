import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAndroid} from '../android/assets/self-update.mjs';
const m={project:'boknex-android-release',version:'1.0.20',sequence:21,artifact:{name:'Boknex-1.0.20.apk'}};
test('self update only offers a newer channel sequence',()=>{
 assert.equal(validateAndroid(m,{sequence:20,version:'1.0.19'}).newer,true);
 assert.equal(validateAndroid(m,m).newer,false);
});
test('reject stale, wrong target, renamed or inconsistent self updates',()=>{
 for(const patch of [{sequence:20},{project:'other'},{artifact:{name:'Boknex.zip'}},{version:'1.0.21',artifact:{name:'Boknex-1.0.21.apk'}}]){
  assert.throws(()=>validateAndroid({...m,...patch},m));
 }
});
