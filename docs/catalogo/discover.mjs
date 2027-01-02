const topics=new Map([
 ['com.guillermo.trinab',['Geography · Beta','Geografía · Beta','game juego viajes travel lugares locations']],
 ['com.caderazo.app',['Handball','Balonmano','games juego juegos sport deportes simulation simulador']],
 ['guillermopg89/bobak-pro-releases',['IPTV player','Reproductor IPTV','tv video streaming multimedia player reproductor archive archivo']]
]);
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-_./]+/g,' ').replace(/\s+/g,' ').trim();
export const topic=(a,es)=>topics.get(a.id)?.[es?1:0]||'';
function oneEdit(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false;
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(i===a.length)return b.length===i+1;
 if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function discover(rows,query,translate,android,demoId,releaseFor=()=>null){
 const q=fold(query),words=q.split(' ');
 if(!q)return {items:rows};
 const matches=[];
 for(const a of rows){
  const name=fold(a.name),author=fold(a.author);
  const release=releaseFor(a);
  const fields=fold([name,author,a.id,release?.version,release?.version?'v'+release.version:'',a.category,translate(a.category),a.description,translate(a.description),
   android(a)?'android':'desktop ordenador',a.source==='play'?'google play':'',
   a.id===demoId?'sample download ejemplo de descarga demo':'',...(topics.get(a.id)||[])].join(' '));
  if(!words.every(w=>fields.includes(w)))continue;
  const rank=name===q?0:name.startsWith(q)?1:name.includes(q)?2:author.includes(q)?3:4;
  matches.push({a,rank});
 }
 matches.sort((a,b)=>a.rank-b.rank);
 const items=matches.map(r=>r.a);
 if(!items.length&&q.length<=64){
  const near=rows.filter(a=>a.id!==demoId&&oneEdit(q,fold(a.name)));
  if(near.length===1)return {items,suggestion:near[0].name};
 }
 return {items};
}
