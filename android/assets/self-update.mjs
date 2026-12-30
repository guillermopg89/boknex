export function validateAndroid(m,installed){
 const version=m.version;
 if(m.project!=='boknex-android-release'||!Number.isSafeInteger(m.sequence)||m.sequence<installed.sequence||
    !/^\d+\.\d+\.\d+$/.test(version)||m.artifact.name!=='Boknex-'+version+'.apk'||
    (m.sequence===installed.sequence&&version!==installed.version))throw Error('Unexpected Android release');
 return {version,newer:m.sequence>installed.sequence};
}
