const prefix='boknex-reports:';
const tag='Boknex-v1';
export function receipt(pin,m,reused){
 return [tag,pin,m.project,m.version,m.sequence,m.artifact.bytes,reused,crypto.randomUUID()].join(' ');
}
export function collect(store,pin,row,code){
 const key=prefix+pin+':'+row.project;
 const records=JSON.parse(store.getItem(key)||'[]');
 if(code!==undefined){
  const [type,owner,project,version,n,b,r,id,...extra]=code.trim().split(' ');
  const known=[row.stats,row.previous].find(x=>x&&String(x.sequence)===n&&x.version===version&&String(x.bytes)===b);
  if(extra.length||type!==tag||owner!==pin||project!==row.project||!known||! /^(0|[1-9]\d{0,10})$/.test(r)||Number(r)>known.bytes||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id||''))throw Error('Invalid report');
  if(records.some(x=>x.id===id))throw Error('Duplicate');
  if(records.length>=2000)throw Error('Full');
  records.push({id,version,bytes:known.bytes,saved:Number(r)});
  store.setItem(key,JSON.stringify(records));
 }
 const groups=new Map();
 for(const x of records){
  const a=groups.get(x.version)||{version:x.version,count:0,received:0,saved:0};
  a.count++;a.received+=x.bytes-x.saved;a.saved+=x.saved;
  groups.set(x.version,a);
 }
 return [...groups.values()];
}
export function reportPanel(details,store,pin,row,t){
 const label=document.createElement('p'),input=document.createElement('input'),add=document.createElement('button'),summary=document.createElement('p');
 label.textContent=t('Voluntary reports · self-reported','Informes voluntarios · sin verificar');
 input.placeholder=t('Paste a report','Pega un informe');
 input.setAttribute('aria-label',input.placeholder);input.maxLength=400;input.autocomplete='off';
 add.type='button';add.textContent=t('Add report','Añadir informe');
 summary.setAttribute('role','status');summary.style.whiteSpace='pre-line';
 function show(code){
  try{
   summary.textContent=collect(store,pin,row,code).map(x=>'v'+x.version+' · '+x.count+t(' reports · ',' informes · ')+(x.received/1048576).toFixed(2)+t(' MiB received · ',' MiB recibidos · ')+(x.saved/1048576).toFixed(2)+t(' MiB reused',' MiB reutilizados')).join('\n');
   input.value='';
  }catch(e){summary.textContent=e.message==='Duplicate'?t('Already counted','Ya contabilizado'):t('Check the report and version','Revisa el informe y la versión')}
 }
 add.onclick=()=>show(input.value);show();
 details.append(label,input,add,summary);
}
