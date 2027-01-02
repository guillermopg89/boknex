// Publisher-provided captures of the actual TriNab 0.1.94 APK web UI.
// Presentation only: does not grant catalog admission or download authorization.
const screens=[['home','Home','Inicio'],['answer','How to play','Cómo jugar'],['training','Choose area','Elegir zona']];
export const galleryAssets=['en','es'].flatMap(lang=>screens.map(([screen])=>'trinab-'+lang+'-'+screen+'.png'));
const target='73f3d036aefb86a13640b69f8cb1b901245a5a4b531cac570aecd5f32f6c1e9d';
export function previewImages(release,language,now=Date.now()){
 if(release?.project!=='trinab-android-beta'||release.sequence!==95||release.version!=='0.1.94'||release.artifact?.sha256!==target||!Number.isFinite(Date.parse(release.expiresAt))||Date.parse(release.expiresAt)<=now)return [];
 const lang=language==='es'?'es':'en';
 return screens.map(([screen,en,es])=>({src:'trinab-'+lang+'-'+screen+'.png',label:lang==='es'?es:en}));
}
const css=`
#apps .previewGallery{padding:10px 14px 5px;min-width:0}
#apps .previewGallery h3{margin:0 0 9px;color:#e3f0f3;font-size:14px;font-weight:650}
#apps .galleryStrip{display:flex;gap:10px;overflow-x:auto;max-width:100%;padding:0 1px 5px;scroll-snap-type:x proximity;scrollbar-width:thin;scrollbar-color:#46615e transparent;touch-action:pan-x pan-y}
#apps button.galleryThumb{display:block;flex:0 0 46%;max-width:156px;min-width:112px;width:auto;padding:0;margin:0;background:#101923;color:#abc4cd;border:1px solid #2e444e;border-radius:12px;overflow:hidden;text-align:left;scroll-snap-align:start}
#apps .galleryThumb img{display:block;width:100%;height:auto;aspect-ratio:360/740;object-fit:contain;background:#101923}
#apps .galleryThumb span{display:block;padding:7px 8px;color:#d4e5e9;font:600 11px/1.3 system-ui;text-align:center;min-height:28px}
#apps article .previewGallery .galleryCredit{margin:6px 0!important;padding:0!important;background:transparent!important;border:none!important}
#apps article .previewGallery .galleryCredit>summary{display:flex!important;align-items:center;min-height:32px!important;padding:6px 0!important;background:none!important;font-size:12px;color:#a8bec7;cursor:pointer}
#apps article .previewGallery .galleryCredit>summary:after{content:none!important}
#apps .galleryCredit p{font-size:11px;line-height:1.55;padding:0!important;overflow-wrap:anywhere}
#apps .galleryDialog{position:fixed;inset:0;margin:auto;padding:12px;border:1px solid #38534e;border-radius:16px;background:#101923;color:#e3eff4;width:min(410px,calc(100vw - 24px));max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:auto;z-index:20}
#apps .galleryDialog::backdrop{background:#000c}
#apps .galleryDialog img{display:block;width:auto;max-width:100%;max-height:calc(100vh - 112px);margin:auto;object-fit:contain;border-radius:10px}
#apps .galleryDialog header{display:flex;align-items:center;justify-content:space-between;margin:0 0 6px;gap:6px}
#apps .galleryDialog button{width:auto;margin:0;padding:8px 12px;min-height:44px;background:#263f3e;color:#a3edcf}
#apps .galleryDialog strong{font:650 14px system-ui}
#apps .galleryThumb:focus-visible,#apps .galleryStrip:focus-visible{outline:2px solid #a3edcf;outline-offset:2px}
`;
const photos=[['Kevin Rae','https://www.geograph.org.uk/photo/156671'],['Andy Stephenson','https://www.geograph.org.uk/photo/28'],['jarzyn','https://www.geograph.org.uk/photo/289063'],['CC BY-SA 2.0','https://creativecommons.org/licenses/by-sa/2.0/']];
const screenshotNotices="flag-icons\nThe MIT License (MIT)\n\nCopyright (c) 2013 Panayiotis Lipiridis\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of\nthis software and associated documentation files (the \"Software\"), to deal in\nthe Software without restriction, including without limitation the rights to\nuse, copy, modify, merge, publish, distribute, sublicense, and/or sell copies\nof the Software, and to permit persons to whom the Software is furnished to do\nso, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n\n\nTabler Icons\nMIT License\n\nCopyright (c) 2020-2026 Paweł Kuna\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n";
export function renderGallery(detail,release,es){
 const images=previewImages(release,es?'es':'en');if(!images.length)return null;
 const doc=detail.ownerDocument,t=(en,sp)=>es?sp:en,el=(tag,cls,txt)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 if(!doc.getElementById('boknex-gallery-style')){const style=el('style');style.id='boknex-gallery-style';style.textContent=css;doc.head.append(style)}
 const gallery=el('section','previewGallery'),label=t('Screenshots · v0.1.94','Capturas · v0.1.94');
 gallery.append(el('h3','',label));
 const strip=el('div','galleryStrip');strip.tabIndex=0;strip.setAttribute('role','region');strip.setAttribute('aria-label',label);
 const dialog=el('dialog','galleryDialog'),head=el('header'),title=el('strong'),close=el('button','','×'),full=el('img');
 close.type='button';close.setAttribute('aria-label',t('Close screenshot','Cerrar captura'));head.append(title,close);dialog.append(head,full);
 let opener;function finish(){if(dialog.open&&typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');opener?.focus({preventScroll:true})}
 close.onclick=finish;dialog.addEventListener('click',e=>{if(e.target===dialog)finish()});dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));
 for(const pic of images){
  const button=el('button','galleryThumb'),img=el('img');
  button.type='button';button.setAttribute('aria-label',t('View ','Ver ')+pic.label);img.width=360;img.height=740;img.loading='lazy';img.decoding='async';img.alt=pic.label;img.src='./'+pic.src;
  button.append(img,el('span','',pic.label));strip.append(button);
  button.onclick=()=>{opener=button;title.textContent=pic.label;dialog.setAttribute('aria-label',pic.label);full.alt=pic.label;full.src='./'+pic.src;if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');close.focus()};
 }
 gallery.append(strip,dialog);
 const credits=el('details','galleryCredit');credits.append(el('summary','',t('Image credits','Créditos de las imágenes')));
 const attribution=el('p','',''),native=!!doc.defaultView?.PrivateStage;
 attribution.append(t('Tutorial photos (resized in TriNab): ','Fotos del tutorial (redimensionadas en TriNab): '));
 for(const [i,[name,url]] of photos.entries()){if(i)attribution.append(' · ');if(native)attribution.append(name+' ('+url+')');else{const a=el('a','',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';attribution.append(a)}}
 attribution.append(t('. Flags: flag-icons (MIT); icons: Tabler (MIT).','. Banderas: flag-icons (MIT); iconos: Tabler (MIT).'));
 credits.append(attribution);const notices=el('details','galleryCredit');notices.append(el('summary','',t('MIT notices','Avisos MIT')));const notice=el('p','',screenshotNotices);notice.style.whiteSpace='pre-wrap';notices.append(notice);credits.append(notices);gallery.append(credits);detail.append(gallery);return gallery;
}
