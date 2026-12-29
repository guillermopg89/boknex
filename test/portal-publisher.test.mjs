import test from 'node:test';
import assert from 'node:assert/strict';
import {createPublicKey,verify} from 'node:crypto';
import {createVault,unlock} from '../docs/portal/vault.mjs';
import {publishArtifact,finishPublisher,beginPublisher} from '../docs/portal/publisher.mjs';
const password='example passphrase',sdk={generateRecoveryPhrase:()=> 'test only'};
const vault=await createVault(sdk,password);
const {signer}=await unlock(vault,password);
test('publisher backup requires correct password and rejects tampering',async()=>{
 await assert.rejects(unlock(vault,password+'!'));
 const b=new Uint8Array(await vault.arrayBuffer());b[b.length-1]^=1;
 await assert.rejects(unlock(new Blob([b]),password));
 assert.equal(signer.privateKey.extractable,false);
 assert.equal((await unlock(vault,password)).signer.publicPem,signer.publicPem);
});
test('refuse wrong approval origin and wrong identity before registration',async()=>{
 await assert.rejects(beginPublisher({origin:'https://example.com',load:async()=>({Builder:class{requestConnection(){}responseUrl(){return 'https://other.invalid/'}}})}),/origin/);
 await assert.rejects(finishPublisher({sdk:{validateRecoveryPhrase(){}},builder:{waitForApproval(){},reconnecting:()=>true,matchesExistingAppKey:()=>false}},'example'),/does not match/);
});
function mock({quota=41943040,corrupt=false}={}){
 const events=[];
 const file=new File(['abc'],'app.zip');
 const obj={size:()=>3,id:()=>'sample'};
 const lib={PinnedObject:class{},SharedSdk:{connect:async()=>({object:()=>obj,download(){events.push('read');return new Blob([corrupt?'bad':'abc']).stream()}})}};
 const account={account:async()=>({ready:true,remainingStorage:quota}),upload:async(_,s)=>{events.push('upload');assert.equal(await new Response(s).text(),'abc');return obj},pinObject(){events.push('pin')},createSharingKey:()=>({seed:()=>'a'.repeat(64)}),shareObject(){events.push('share')},revokeSharingKey(){events.push('revoke')}};
 const metadata={schema:1,project:'sample',version:'1.0.0',sequence:1,expiresAt:new Date(Date.now()+86400000).toISOString()};
 return {events,run:(includeListing=false)=>publishArtifact({includeListing,lib,account,file,metadata,signer,profile:'one-slab',load:async()=>lib})};
}
test('insufficient quota blocks writes',async()=>{
 const m=mock({quota:41943039});await assert.rejects(m.run(),/quota/);assert.deepEqual(m.events,[]);
});
test('bad remote bytes revoke the share',async()=>{
 const m=mock({corrupt:true});await assert.rejects(m.run(),/integrity/);assert.equal(m.events.at(-1),'revoke');
});
test('sign only after successful readback',async()=>{
 const m=mock();const {envelope,publicPem}=await m.run();
 assert.deepEqual(m.events,['upload','pin','share','read']);
 assert.ok(verify(null,Buffer.from(JSON.stringify(envelope.manifest)),createPublicKey(publicPem),Buffer.from(envelope.signature,'hex')));
});

test('catalog storage is checked before any write, including slab rounding',async()=>{
 const low=mock({quota:83886079});
 await assert.rejects(low.run(true),{code:'CAPACITY',available:41943040n});
 assert.deepEqual(low.events,[]);
 await mock({quota:83886080}).run(true);
});
