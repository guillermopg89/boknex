// A single transfer status outside replaceable app cards. It stores no file or publisher data.
export function transferStatus(render){
 let counter=0,current=null;const draw=()=>render(current?{...current}:null);
 draw();
 return {begin(label,text){current={id:++counter,label,text,percent:null,active:true,kind:'active'};draw();return current.id},
 update(id,text,label){if(!current?.active||current.id!==id)return;const m=String(text).match(/(?:^|\s)(\d{1,3})%/);current={...current,label:label??current.label,text:String(text),percent:m?Math.min(100,Number(m[1])):null};draw()},
 finish(id,text,kind='success'){if(!current?.active||current.id!==id)return;current={...current,text:String(text),percent:null,active:false,kind};draw()},
 clear(){if(current?.active)return;current=null;draw()}};
}
export function mountTransferStatus(panel,es=false){
 panel.setAttribute('aria-label',es?'Estado de descarga':'Download status');
 const label=panel.querySelector('[data-transfer-label]'),text=panel.querySelector('[data-transfer-text]'),meter=panel.querySelector('progress');
 meter.setAttribute('aria-label',es?'Progreso de descarga':'Download progress');
 return transferStatus(s=>{panel.hidden=!s;if(!s)return;label.textContent=s.label;text.textContent=s.text;panel.dataset.kind=s.kind;meter.hidden=!s.active;if(s.percent===null)meter.removeAttribute('value');else meter.value=s.percent;});
}