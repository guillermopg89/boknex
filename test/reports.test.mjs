import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregate,draft,published} from '../docs/catalogo/reports.mjs';
const a={verified:2,received:100,reused:100};
const body=new URL(draft({...a,name:'private',token:'secret'})).searchParams.get('body');
const row={user:{id:123,type:'User'},title:'[Usage] Boknex',labels:[{name:'usage-reviewed'}],body,updated_at:'2026-12-01T10:00:00Z'};
test('only totals enter a draft, staff, tests, duplicates and malformed submissions are excluded',()=>{
 assert.equal(body,'Boknex-usage-v1 web 2 100 100');
 for(const change of [{author_association:'OWNER'},{pull_request:{}},{labels:[]},{labels:[...row.labels,{name:'internal-test'}]},{body:body+' extra'},{user:{type:'Bot',id:1}}])
  assert.equal(aggregate([{...row,...change}]).reports,0);
 assert.deepEqual(aggregate([row,row,{...row,updated_at:'2026-11-01T10:00:00Z',body:'Boknex-usage-v1 web 1 5 0'}]),{reports:1,...a});
});
test('fetch all pages without double counting',async()=>{
 let pages=0;
 assert.deepEqual(await published(async()=>Buffer.from(JSON.stringify(++pages===1?Array(50).fill(row):[row]))),{reports:1,...a});
 assert.equal(pages,2);
});