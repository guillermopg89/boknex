import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {checkProof,currentFeeds} from './secondary.mjs';
const root=new URL('../docs/catalogo/',import.meta.url);
const read=async n=>JSON.parse(await readFile(new URL(n+'.json',root),'utf8'));
const inputs=await Promise.all(['listings','downloads','sources','secondary'].map(read));
await checkProof(...inputs);
await mkdir(new URL('v2/',root),{recursive:true});
for(const [name,value] of Object.entries(currentFeeds(...inputs))){
 const data=JSON.stringify(value)+'\n';
 if(Buffer.byteLength(data)>(name==='sources'?2097152:131072))throw Error('Feed size exceeded');
 await writeFile(new URL('v2/'+name+'.json',root),data);
}
