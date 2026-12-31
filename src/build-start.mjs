import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {inspectPackage} from '../docs/portal/package-check.mjs';
import {release} from '../docs/android/release.mjs';
import {portablePackage} from '../docs/portal/portable.mjs';
import {channelParts} from '../docs/portal/sia-channel.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const portal=p=>read('docs/portal/'+p);
const sha=b=>createHash('sha256').update(b).digest('hex');
const sources=[
 [read('docs/android/index.html').match(/#sia=([^"]+\/boknex-android-release)"/)[1],release],
 [read('android/assets/client.mjs').match(/const portableChannel='([^']+)'/)[1],portablePackage]
];
const channels=[];
for(const [path,pkg] of sources){
 const {manifest:m,fingerprint}=await inspectPackage(pkg);
 const [,pin,project]=channelParts(path);
 if(pin!==fingerprint||m.project!==project)throw Error('Channel mismatch');
 // The Portable ZIP includes this launcher. Pin the prior signed baseline to avoid a circular build.
 const baseline=project==='boknex-portable'?{min:20,signature:'d7362a4b46271659b0542d24ff120525bfc93d717f75bb0f48e2a8e38e71a4b7175ec4a4535e74531390f9ba93045c8e7f26eb0c544d9c9111c1a28ad76d9304'}:{min:m.sequence,signature:pkg.envelope.signature};
 channels.push({path,...baseline});
}
const sdk=portal('sdk.mjs');
const vendored={};
for(const [file,pin] of JSON.parse(sdk.match(/const pins=([^;]+);/)[1])){
 const b=fs.readFileSync('docs/portal/vendor/'+file);
 if(sha(b)!==pin)throw Error('Wrong dependency '+file);
 vendored[file]=b.toString('base64');
}
const inline=s=>s.replace(/^import .*$/gm,'').replace(/^export /gm,'');
const modules=[
 inline(portal('manifest-schema.mjs')),inline(portal('package-check.mjs')),
 'const embedded='+JSON.stringify(vendored)+';',
 inline(sdk.replace(/async function checked[^]*?async function initialize/, `async function checked([path]){
 const bytes=Uint8Array.from(atob(embedded[path]),c=>c.charCodeAt(0));
 return path.endsWith('.wasm')?bytes.buffer:new TextDecoder().decode(bytes);
}
async function initialize`)),
 inline(portal('sia-channel.mjs').split('async function ownerKey')[0]),
 'const channels='+JSON.stringify(channels)+';',
 read('src/start-client.js')
].join('\n');
if(/<\/script/i.test(modules))throw Error('Invalid script');
const license=read('docs/licenses.txt').replaceAll('&','&amp;').replaceAll('<','&lt;');
const html=read('src/start-template.html').replace('LICENSE_TEXT',()=>license).replace('START_SCRIPT',()=>modules);
const dest=process.argv[2]||'docs/Boknex-Start.html';
fs.writeFileSync(dest,html);
console.log(dest,Buffer.byteLength(html),sha(html));
