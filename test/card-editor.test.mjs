import test from 'node:test';
import assert from 'node:assert/strict';
import * as editor from '../docs/portal/card.mjs';
function state(args){assert.equal(typeof editor.reviewCardState,'function','card review state must be available');return editor.reviewCardState(args)}
const img='/9j/AAAA';
test('text-only public card mirrors trimmed words shown before publishing',()=>{
 assert.deepEqual(state({publicMode:true,description:'  My game  ',selected:0}),{status:'ready',blocked:false,card:{description:'My game',images:[]}});
 assert.deepEqual(state({publicMode:true,description:'  ',selected:0}),{status:'empty',blocked:false,card:null});
});
test('pending or invalid screenshots cannot silently become a text-only public card',()=>{
 const base={publicMode:true,description:'Game',selected:2};
 assert.deepEqual(state(base),{status:'pending',blocked:true,card:null});
 assert.deepEqual(state({...base,failed:true}),{status:'invalid',blocked:true,card:null});
 assert.deepEqual(state({...base,prepared:{images:[img]}}),{status:'invalid',blocked:true,card:null});
});
test('ready preview contains exactly the same images and latest description',()=>{
 assert.deepEqual(state({publicMode:true,description:' New ',selected:2,prepared:{description:'Old',images:[img,img]}}),{status:'ready',blocked:false,card:{description:'New',images:[img,img]}});
});
test('private publishing ignores unfinished public card without exposing the screenshot',()=>{
 assert.deepEqual(state({publicMode:false,description:'Game',selected:2,failed:true}),{status:'hidden',blocked:false,card:null});
});
