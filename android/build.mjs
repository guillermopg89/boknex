import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
const src='android',jdk=process.env.JAVA_HOME,sdk=process.env.ANDROID_SDK_ROOT;
const tools=join(sdk,'build-tools','36.1.0'),platform=join(sdk,'platforms','android-36','android.jar');
const run=(exe,...args)=>execFileSync(exe,args,{encoding:'utf8',windowsHide:true});
const bin=n=>join(jdk,'bin',n+'.exe'),tool=n=>join(tools,n+'.exe');

const out=resolve(process.argv[2]||'android/out');
fs.mkdirSync(out);
const f=p=>join(out,p);
for(const dir of ['classes','dex','payload/assets'])fs.mkdirSync(f(dir),{recursive:true});
for(const n of ['index.html','built-on-sia.png','client.mjs','store.mjs','download.mjs','pending.mjs','manifest.mjs','listings.mjs','language.mjs','sia.mjs'])fs.copyFileSync(join(src,'assets',n),f('payload/assets/'+n));
for(const name of ['blocks','reader-route','activity','transfer','sdk','sia-index']){
 const path=name==='sdk'?'docs/portal/':'docs/catalogo/';
 const body=fs.readFileSync(path+name+'.mjs','utf8').replaceAll('../portal/sdk.mjs','./sdk.mjs').replaceAll('./download.js','./download.mjs').replaceAll('./listings.js','./listings.mjs').replaceAll('./manifest.js','./manifest.mjs');
 fs.writeFileSync(f('payload/assets/'+name+'.mjs'),body);
}
run(bin('javac'),'--release','8','-encoding','UTF-8','-classpath',platform,'-d',f('classes'),src+'/Main.java',src+'/VerifiedExport.java');
run(bin('jar'),'cf',f('classes.jar'),'-C',f('classes'),'.');
run(bin('java'),'-cp',join(tools,'lib','d8.jar'),'com.android.tools.r8.D8','--min-api','28','--lib',platform,'--output',f('dex'),f('classes.jar'));
run(tool('aapt2'),'compile','--dir',src+'/res','-o',f('res.zip'));
run(tool('aapt2'),'link','-I',platform,'--manifest',src+'/AndroidManifest.xml','-o',f('base.apk'),f('res.zip'));
run(bin('jar'),'uf',f('base.apk'),'-C',f('dex'),'classes.dex','-C',f('payload'),'assets');
run(tool('zipalign'),'-f','4',f('base.apk'),f('aligned.apk'));
console.log('Unsigned APK',f('aligned.apk'));
