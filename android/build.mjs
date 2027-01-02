import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {galleryAssets} from '../docs/catalogo/gallery.mjs';
const src='android',jdk=process.env.JAVA_HOME,sdk=process.env.ANDROID_SDK_ROOT;
const tools=join(sdk,'build-tools',fs.existsSync(join(sdk,'build-tools','36.1.0','lib','d8.jar'))?'36.1.0':'35.0.1'),platform=join(sdk,'platforms','android-36','android.jar');
const run=(exe,...args)=>execFileSync(exe,args,{encoding:'utf8',windowsHide:true});
const bin=n=>join(jdk,'bin',n+'.exe'),tool=n=>join(tools,n+'.exe');

const out=resolve(process.argv[2]||'android/out');
fs.mkdirSync(out);
const f=p=>join(out,p);
for(const dir of ['classes','dex','payload/assets'])fs.mkdirSync(f(dir),{recursive:true});
const xml=fs.readFileSync(src+'/AndroidManifest.xml','utf8');
const installed={sequence:Number(xml.match(/versionCode="(\d+)"/)[1]),version:xml.match(/versionName="([^"]+)"/)[1]};
const channel=fs.readFileSync('docs/android/index.html','utf8').match(/#sia=([^"]+\/boknex-android-release)"/)[1];
fs.writeFileSync(f('payload/assets/build-info.mjs'),'export const installed='+JSON.stringify(installed)+',androidChannel='+JSON.stringify(channel)+';');
for(const n of ['self-update.mjs','index.html','built-on-sia.png','client.mjs','store.mjs','download.mjs','pending.mjs','manifest.mjs','listings.mjs','language.mjs','sia.mjs'])fs.copyFileSync(join(src,'assets',n),f('payload/assets/'+n));
const pins=JSON.parse(fs.readFileSync('docs/portal/sdk.mjs','utf8').match(/const pins=([^;]+);/)[1]);
for(const [path,digest] of pins){
 if(!/^(dist|wasm)\/[a-zA-Z0-9_-]+\.(js|wasm)$/.test(path))throw Error('Invalid SDK path');
 const body=fs.readFileSync('docs/portal/vendor/'+path);
 if(createHash('sha256').update(body).digest('hex')!==digest)throw Error('Unverified SDK');
 fs.mkdirSync(f('payload/assets/vendor/'+path.split('/')[0]),{recursive:true});
 fs.writeFileSync(f('payload/assets/vendor/'+path),body);
}
fs.copyFileSync('docs/licenses.txt',f('payload/assets/licenses.txt'));
for(const name of ['release-info.mjs','trinab.png','gallery.mjs',...galleryAssets])fs.copyFileSync('docs/catalogo/'+name,f('payload/assets/'+name));
for(const name of ['beta','discover','blocks','reader-route','activity','download-progress','transfer','sdk','sia-index','following','offline','sia-channel','package-check','native-delta','binary-offer-verify','extra']){
 const path=['sdk','sia-channel','package-check','native-delta','binary-offer-verify','extra'].includes(name)?'docs/portal/':'docs/catalogo/';
 const body=fs.readFileSync(path+name+'.mjs','utf8').replaceAll('../portal/','./').replaceAll('./manifest-schema.mjs','./manifest.mjs').replaceAll('./download.js','./download.mjs').replaceAll('./listings.js','./listings.mjs').replaceAll('./manifest.js','./manifest.mjs');
 fs.writeFileSync(f('payload/assets/'+name+'.mjs'),body);
}
run(bin('javac'),'--release','8','-encoding','UTF-8','-classpath',platform,'-d',f('classes'),src+'/Main.java',src+'/InstallerProvider.java',src+'/VerifiedExport.java',src+'/SavedApps.java',src+'/NativeDelta.java');
run(bin('jar'),'cf',f('classes.jar'),'-C',f('classes'),'.');
run(bin('java'),'-cp',join(tools,'lib','d8.jar'),'com.android.tools.r8.D8','--min-api','28','--lib',platform,'--output',f('dex'),f('classes.jar'));
run(tool('aapt2'),'compile','--dir',src+'/res','-o',f('res.zip'));
run(tool('aapt2'),'link','-I',platform,'--manifest',src+'/AndroidManifest.xml','-o',f('base.apk'),f('res.zip'));
run(bin('jar'),'uf',f('base.apk'),'-C',f('dex'),'classes.dex','-C',f('payload'),'assets');
run(tool('zipalign'),'-f','4',f('base.apk'),f('aligned.apk'));
console.log('Unsigned APK',f('aligned.apk'));
