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

import {rememberListing,listingFields} from '../docs/portal/projects.mjs';
test('reuse public fields only for the same project and publisher, never reuse approval',()=>{
 let raw;
 const store={getItem:()=>raw,setItem:(_,s)=>raw=s};
 const m={project:'demo-app',sequence:1,version:'1.0.0',expiresAt:new Date().toISOString()};
 rememberRelease(store,m,'owner');
 const listing={name:'Demo',author:'Example',url:'https://github.com/example/demo',description:'Test app',allowCopy:true,sharingSeed:'private'};
 assert.equal(rememberListing(store,m.project,'other',listing),false);
 assert.ok(rememberListing(store,m.project,'owner',listing));
 rememberRelease(store,{...m,sequence:2},'owner');
 assert.doesNotMatch(raw,/private|allowCopy/);
 assert.equal(listingFields(projects(store),m.project,'owner').url,listing.url);
 assert.equal(listingFields(projects(store),m.project,'other').url,'');
 assert.equal(listingFields([],m.project,'owner').title,'Demo App');
});

import {pilotSummary,pilotDraft} from '../docs/portal/projects.mjs';
test('Studio report excludes project, versions, publisher, filenames and capabilities',()=>{
 let raw;
 const store={getItem:()=>raw,setItem:(_,s)=>raw=s};
 const add=(sequence,version,bytes)=>rememberRelease(store,{version,sequence,project:'secret',expiresAt:new Date().toISOString(),artifact:{name:'hidden.zip',bytes,sha256:String(sequence).repeat(64),sharingSeed:'credential'}},'private');
 const summary=()=>pilotSummary(projects(store)[0]);
 add(1,'1.2.3',42);assert.equal(summary(),'');
 add(2,'1.2.3',43);assert.equal(summary(),'');
 add(3,'1.2.4-secret',57);
 assert.equal(summary(),'Boknex Studio · Sia · self-report · 2 versions · 100 bytes verified after upload');
 assert.doesNotMatch(raw,/hidden.zip|credential/);
 assert.equal(pilotSummary({...projects(store)[0],previous:{bytes:-1}}),'');
 assert.equal(pilotSummary(undefined),'');
 const row=projects(store)[0],url=new URL(pilotDraft(row));
 assert.deepEqual([...url.searchParams],[['template','pilot.yml'],['feedback',summary()]]);
 assert.equal(url.origin,'https://github.com');
 assert.equal(pilotDraft({...row,previous:{...row.previous,sha256:row.stats.sha256}}),'');
 assert.equal(pilotDraft({...row,previous:{...row.previous,sha256:undefined}}),'');
});

test('updates use the release candidate version and advance the sequence',()=>{
 const rows=[{project:'my-app',version:'1.2.3',sequence:4}];
 for(const v of ['2.0.0-rc.2','2.0.0-beta1','2.0.0-alpha','2.0.0']){
  assert.deepEqual(suggestRelease('My-App-v'+v+'-arm64-v8a.apk',rows,'my-app'),{project:'my-app',version:v,seq:5});
 }
});

test('two-part release numbers use the same project and update history',()=>{
 const rows=[{project:'demo-app',version:'1.1.0',sequence:3}];
 for(const name of ['Demo-App-v1.2.apk','demo-app-1.2-arm64-v8a.apk','Demo_App_1.2.tar.gz']){
  assert.deepEqual(suggestRelease(name,rows),{project:'demo-app',version:'1.2.0',seq:4});
 }
 assert.equal(suggestRelease('Demo-App-1.2.3.zip',rows).version,'1.2.3');
});
