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