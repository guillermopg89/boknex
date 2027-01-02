export const betaPackage={"schema":1,"envelope":{"manifest":{"schema":1,"project":"trinab-android-beta","version":"0.1.94","sequence":95,"expiresAt":"2027-02-01T12:00:00.000Z","artifact":{"name":"TriNab-0.1.94.apk","bytes":5631501,"sha256":"73f3d036aefb86a13640b69f8cb1b901245a5a4b531cac570aecd5f32f6c1e9d","indexer":"https://sia.storage","objectId":"ee9f6efe736ac3bff0765208358c77c33a09275e625a810d3129b19cb7d5c3df","sharingSeed":"0f7b3e83ad4ac73fcb8a43c1de9cc39b4158192f25f48e99190507d8977c5ec0"}},"signature":"9c1683dc61c3321c907a3a58bf22627045ec30c83e5157565b3da1084b4a7665c684da76212b6622af37376e7f41e61f3df4586ba2ce2f2ae1a2210c058cb702"},"publicPem":"-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAlSI2xIxwTOkKUqDse/3EZeJZWBCTF1+YR+YSCmeGyfU=\n-----END PUBLIC KEY-----\n"};
export const beta={id:'com.guillermo.trinab',name:'TriNab',category:'Android',source:'sia',author:'GPG Digital',description:'Geography game · Juego de geografía · photos fotos mapas maps'};
export function withBeta(apps,now=Date.now()){
 if(now>=Date.parse(betaPackage.envelope.manifest.expiresAt)||apps.some(a=>a.id.toLowerCase()===beta.id))return apps;
 return [...apps,beta];
}

// Verified against the Android signing certificate of the exact 0.1.94 APK.
export const betaSignerSha256='518bf3f8413e3aed06554a79022e0bf721e33597ce16edcc2f079a2bb3c3b256';
export function betaUpdateAvailable(bridge,now=Date.now()){
 const m=betaPackage.envelope.manifest;if(now>=Date.parse(m.expiresAt))return false;
 try{return bridge?.localUpdateEligible?.(beta.id,m.sequence,betaSignerSha256)===true}catch{return false}
}