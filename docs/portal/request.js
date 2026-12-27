import {normalizeListings,destination} from '../catalogo/listings.js';
export function requestDraft(name,author,url,description){
 const play='https://play.google.com/store/apps/details?id=',github='https://github.com/';
 const source=url.startsWith(play)?'play':'github',id=url.slice((source==='play'?play:github).length);
 const app={name,author,source,id,category:'App',description};
 normalizeListings({schema:1,revision:1,apps:[app]});
 if(destination(app)!==url||[name,author,description].some(x=>/https?:|:\/\/|@|[<>\[\]\\`]|[a-zA-Z0-9_+-]{48,}|sharingSeed|private.key|boknex:|siarelease:/i.test(x)))throw Error('Use plain public text');
 const query=new URLSearchParams({template:'listing.yml',title:'[Catalog] '+name,app:name,author,url,description});
 return {preview:[name,author,url,description].join('\n'),href:'https://github.com/guillermopg89/boknex/issues/new?'+query};
}
// Only return fixed text. Never reflect the original input in an outgoing URL.
export function pilotSummary(text){
 if(typeof text!=='string'||text.length>512)throw Error('Invalid result');
 const r=JSON.parse(text);
 if(!r||Object.keys(r).sort().join(',')!=='combinedBytes,distinctPayloads,mode,sequenceAdvanced,tool,verified'||
   r.tool!=='Boknex Reader'||!['offline-demo','sia'].includes(r.mode)||r.verified!==2||
   r.sequenceAdvanced!==true||r.distinctPayloads!==true||!Number.isSafeInteger(r.combinedBytes)||
   r.combinedBytes<2||r.combinedBytes>20*1024**3||r.mode==='offline-demo'&&r.combinedBytes!==27)throw Error('Invalid result');
 const live=r.mode==='sia';
 const feedback=live?'I verified two different signed releases in sequence using Sia.':'I ran the offline example with two generated samples. No Sia network use.';
 const query=new URLSearchParams({template:'pilot.yml',title:'[Pilot] Boknex Reader '+(live?'Sia read':'offline demo'),feedback});
 return {live,feedback,href:'https://github.com/guillermopg89/boknex/issues/new?'+query};
}
