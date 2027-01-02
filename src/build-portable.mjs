import fs from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {release} from '../docs/android/release.mjs';
import {portableCatalogEntry} from './portable-entries.mjs';
import {inspectPackage} from '../docs/portal/receive.mjs';

const {manifest:m}=await inspectPackage(release);
const apk='docs/android/'+m.artifact.name;
const digest=b=>createHash('sha256').update(b).digest('hex');
if(m.project!=='boknex-android-release'||m.artifact.name!=='Boknex-'+m.version+'.apk'||digest(fs.readFileSync(apk))!==m.artifact.sha256)throw Error('Wrong Android release');
const portableVersion='1.0.35';
const output=resolve(process.argv[2]||'Boknex-Portable-'+portableVersion+'.zip');
if(fs.existsSync(output))throw Error('Archive already exists');
const tmp=fs.mkdtempSync(join(tmpdir(),'boknex-'));
try{
 const paths=execFileSync('git',['ls-files','-z','docs/Boknex-Start.html','docs/portal','docs/catalogo','docs/android','docs/licenses.txt','docs/built-on-sia.png','src/local-studio.mjs','src/boknex.mjs','PUBLISH.md','RECOVERY.md','LICENSE'],{encoding:'utf8'}).split('\0').filter(Boolean);
 for(const p of paths){
  if(p.startsWith('docs/catalogo/')&&!portableCatalogEntry(p))continue;
  if(p.endsWith('.apk')&&p!==apk||p==='docs/portal/portable.mjs')continue;
  if(!fs.lstatSync(p).isFile())throw Error('Unexpected input');
  let bytes=fs.readFileSync(p);
  // Match the canonical LF source bytes on Windows without touching signed assets.
  if(['LICENSE','PUBLISH.md','RECOVERY.md','src/local-studio.mjs','src/boknex.mjs'].includes(p))bytes=Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'));
  if(p==='docs/android/index.html')bytes=bytes.toString().replace(/<details><summary data-es="Versiones anteriores">[^]*?<\/details>/,'');
  if(p==='docs/catalogo/index.html')bytes=bytes.toString().replace(/<a [^>]+href="[^"]+\?portable">[^<]*<\/a>/,'');
  if(p==='docs/portal/receive-ui.mjs')bytes=bytes.toString().replace(/decodePackage\(portable\?[^)]+\)/,'decodePackage(code)');
  fs.mkdirSync(dirname(join(tmp,p)),{recursive:true});
  fs.writeFileSync(join(tmp,p),bytes);
 }
 if(digest(fs.readFileSync(join(tmp,apk)))!==m.artifact.sha256)throw Error('Missing APK');
 fs.writeFileSync(join(tmp,'START.txt'),[
  'Boknex Portable '+portableVersion,'Share docs/Boknex-Start.html for direct Sia downloads in Chrome. Internet required.','','Windows with Node.js 24: double-click Start Boknex.cmd.',
  'Other systems: run node src/local-studio.mjs in the extracted folder.',
  'Open http://127.0.0.1:4176/boknex/catalogo/ or http://127.0.0.1:4176/boknex/portal/publish.html.',
  'Keep the terminal open. Stop with Ctrl+C. Internet is required for new files from Sia.',
  'Paste a Boknex link into the catalog search box and select Open. Use Publish.cmd to publish.',
  'Android: '+apk+' (SHA-256 '+m.artifact.sha256+')','',
  'Windows con Node.js 24: abre Start Boknex.cmd en la carpeta extraída.',
  'Otros sistemas: ejecuta node src/local-studio.mjs y abre una de las direcciones anteriores.',
  'Pega el enlace de Boknex en el buscador y pulsa Abrir. Para publicar, abre Publish.cmd.',
 'Mantén la terminal abierta. Para salir pulsa Ctrl+C. Necesitas conexión para descargar archivos nuevos de Sia.'
 ].join('\r\n'));
 fs.writeFileSync(join(tmp,'Start Boknex.cmd'),['@echo off','cd /d "%~dp0"','where node >nul 2>nul || (echo Node.js 24 required. See START.txt & pause & exit /b 1)','node src/local-studio.mjs --open','if errorlevel 1 pause',''].join('\r\n'));
 fs.writeFileSync(join(tmp,'Publish.cmd'),fs.readFileSync(join(tmp,'Start Boknex.cmd'),'utf8').replace('--open','--open --publish'));
 const jar=process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin','jar'):'jar';
 execFileSync(jar,['--create','--file',output,'--no-manifest','--date=2026-01-01T00:00:00Z','-C',tmp,'.']);
 const zip=fs.readFileSync(output);
 console.log(portableVersion,zip.length,digest(zip));
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
