import test from 'node:test';
import assert from 'node:assert/strict';
import {projects,checkUpdate,rememberRelease,nextVersion} from '../docs/portal/projects.mjs';
test('project history omits credentials and rejects publisher changes and rollback',()=>{
 let raw;
 const store={getItem:()=>raw,setItem:(_,s)=>raw=s};
 const m={project:'one',sequence:1,version:'1.0.0',expiresAt:new Date().toISOString(),artifact:{sharingSeed:'credential'}};
 rememberRelease(store,m,'publisher');
 assert.ok(!raw.includes('credential'));
 const [p]=projects(store);
 assert.throws(()=>checkUpdate(p,m,'publisher'));
 assert.throws(()=>rememberRelease(store,{...m,sequence:2},'another'));
 rememberRelease(store,{...m,sequence:2,version:nextVersion(m.version)},'publisher');
 assert.equal(projects(store)[0].version,'1.0.1');
 assert.equal(projects(store).length,1);
});