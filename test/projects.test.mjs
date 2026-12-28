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
import {suggestRelease} from '../docs/portal/projects.mjs';
test('file suggestions respect the chosen project and prior releases',()=>{
 const rows=[{project:'demo-app',version:'1.2.3',sequence:8}];
 assert.deepEqual(suggestRelease('Demo_App-v2.3.4.tar.gz',rows),{project:'demo-app',version:'2.3.4',seq:9});
 assert.deepEqual(suggestRelease('demo-app.zip',rows),{project:'demo-app',version:'1.2.4',seq:9});
 assert.deepEqual(suggestRelease('other-2.0.0.apk',rows,'demo-app'),{project:'demo-app',version:'1.2.4',seq:9});
 assert.deepEqual(suggestRelease('Example.apk',rows),{project:'example',version:'1.0.0',seq:1});
});
