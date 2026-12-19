(()=>{
'use strict';
const get=id=>document.getElementById('ac'+id);
const el=(tag,t='')=>{const n=document.createElement(tag);n.textContent=t;return n};
const btn=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b};
const fmt=d=>d.split('-').reverse().join('/');
const dialog=get('Dialog'),body=get('Body'),picked=new Set();
let db,visible=[],page=0,filter='Todas',epoch=0,busy=false;
const days=r=>Math.round((Date.parse(r.until)-Date.parse(db.date))/86400000);
const state=r=>r.suspended?'Suspendidas':days(r)<0?'Vencidas':days(r)<=7?'Por vencer':'Activas';
function selectAll(){
 get('All').checked=!!visible.length&&picked.size===visible.length;
 get('All').indeterminate=picked.size>0&&picked.size<visible.length;
 get('Count').textContent=picked.size?picked.size+' seleccionadas':'Seleccionar resultados ('+visible.length+')';
 get('Apply').hidden=!picked.size;
}
function reset(){picked.clear();page=0;render()}
function render(){
 if(!db)return;
 const q=get('Search').value.trim().toLowerCase();
 visible=db.rows.filter(r=>(filter==='Todas'||state(r)===filter)&&(r.name.toLowerCase().includes(q)||r.code.toLowerCase().includes(q)));
 get('Stats').replaceChildren(...['Todas','Activas','Por vencer','Vencidas','Suspendidas'].map(s=>{
  const b=btn(s,()=>{filter=s;reset()});
  b.setAttribute('aria-pressed',s===filter);
  const count=el('strong',s==='Todas'?db.rows.length:db.rows.filter(r=>state(r)===s).length);
  count.dataset.state=s;b.prepend(count);return b;
 }));
 const rows=get('Rows');rows.replaceChildren();
 if(!visible.length)rows.append(el('p',db.rows.length?'Sin coincidencias.':'Creá tu primera cuenta o generá un lote.'));
 for(const r of visible.slice(page*25,page*25+25)){
  const row=el('div');row.className='ac-row';
  const box=el('input');box.type='checkbox';box.checked=picked.has(r.id);box.setAttribute('aria-label',r.name);
  box.onchange=()=>{if(box.checked)picked.add(r.id);else picked.delete(r.id);selectAll()};
  function cell(a,b){const d=el('div');d.append(el('strong',a),el('small',b));return d}
  const s=state(r),status=cell({'Activas':'Activa','Por vencer':'Por vencer','Vencidas':'Vencida','Suspendidas':'Suspendida'}[s],r.devices+' disp.');status.dataset.state=s;
  const delta=days(r);
  row.append(box,cell(r.name,'•••• '+r.code.slice(-4)),cell(fmt(r.until),(delta<0?'Venció':delta===0?'Vence hoy':'En '+delta+' días')+(r.auto?' · Auto':'')),status,btn('Administrar',()=>manage([r])));
  rows.append(row);
 }
 const p=get('Pages');p.replaceChildren();
 if(page)p.append(btn('‹ Anterior',()=>{page--;render()}));
 if(visible.length>25)p.append(el('span',(page+1)+' / '+Math.ceil(visible.length/25)));
 if(visible.length>25*(page+1))p.append(btn('Siguiente ›',()=>{page++;render()}));
 selectAll();
}
function clearDialog(){body.replaceChildren();get('Title').textContent='';get('Notice').textContent='';get('Form').onsubmit=null}
function close(){dialog.close();clearDialog()}
function modal(title,submit,action){
 clearDialog();get('Title').textContent=title;
 get('Confirm').textContent=submit;get('Confirm').hidden=!action;get('Cancel').textContent=action?'Cancelar':'Listo';
 get('Form').onsubmit=e=>{e.preventDefault();if(action&&!busy)action()};
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function lock(v){
 busy=v;
 for(const id of ['Confirm','Cancel','Close','New','Batch','Rules','Export','Apply','Refresh','All'])get(id).disabled=v||(!db&&id!=='Refresh');
 get('Rows').inert=v;
}
async function save(data){
 if(busy)return;
 const token=epoch;
 lock(true);get('Notice').textContent='';get('Status').textContent='Actualizando…';
 try{
  const result=await api('access',{revision:db?.revision,date:db?.date,...data});
  if(token!==epoch)return;
  db=result;close();
  if(data.op==='create'){filter='Todas';get('Search').value=''}
  reset();
  const soon=db.rows.filter(r=>state(r)==='Por vencer').length;
  get('Status').textContent=(data.op==='list'?'':'Cambios guardados. ')+soon+' por vencer en los próximos 7 días · Limpieza '+(db.cleanup?'activada':'desactivada');
  if(db.issued.length){
   const ids=new Set(db.issued),issued=db.rows.filter(r=>ids.has(r.id));
   modal('Claves guardadas ('+issued.length+')','',null);
   body.append(el('p','Guardados en el panel. Todavía no habilitan el ingreso.'),btn('Exportar lote',()=>csv(issued)));
   for(const r of issued)code(r);
  }
 }catch(e){if(token===epoch){get('Status').textContent=e.message;get('Notice').textContent=e.message}}
 finally{if(token===epoch)lock(false)}
}
function code(r){
 const div=el('div');div.className='ac-issued';
 div.append(el('strong',r.name),el('small','Hasta el '+fmt(r.until)),el('code',r.code),' ',btn('Copiar',async()=>{
  try{await navigator.clipboard.writeText(r.code);get('Notice').textContent='Código copiado.'}
  catch{get('Notice').textContent='Seleccioná el código para copiarlo.'}
 }));
 body.append(div);
}
function field(parent,label,type,value,min,max){
 const l=el('label',label+' '),n=el(typeof type==='object'?'select':'input');
 if(typeof type==='object')for(const [k,v] of Object.entries(type))n.add(new Option(v,k));
 else n.type=type;
 if(type==='checkbox')n.checked=!!value;
 else{n.value=value;n.required=true}
 if(min!=null)n.min=min;if(max!=null)n.max=max;
 l.append(n);parent.append(l);return n;
}
function period(parent,create){
 const p=field(parent,'Duración',{'7d':'7 días','15d':'15 días','1m':'1 mes','2m':'2 meses','3m':'3 meses','6m':'6 meses','12m':'1 año',date:'Fecha exacta'},'2m');
 const until=field(parent,'Válida hasta','date','',db.date);
 const auto=create&&field(parent,'Renovar automáticamente','checkbox',false);
 p.onchange=()=>{until.parentNode.hidden=until.disabled=p.value!=='date';if(auto)auto.parentNode.hidden=p.value==='date'};
 p.onchange();return ()=>({period:p.value,until:until.value,auto:!!auto.checked&&p.value!=='date'});
}
function keyOptions(parent,multiple){
 const mode=field(parent,multiple?'Claves':'Clave',{'auto':'Generar automáticamente','manual':'Escribir a mano'},'auto');
 const label=el('label',multiple?'Una clave por renglón (8 a 80 caracteres cada una)':'Clave de la cuenta (8 a 80 caracteres)');
 const entry=el(multiple?'textarea':'input');
 entry.autocomplete='off';entry.spellcheck=false;entry.setAttribute('autocapitalize','none');
 if(multiple){entry.rows=6;entry.style.width='100%'}
 else{entry.minLength=8;entry.maxLength=80}
 label.append(entry);parent.append(label);
 mode.onchange=()=>{
  label.hidden=entry.disabled=mode.value!=='manual';entry.required=!entry.disabled;
  if(!entry.disabled)entry.focus();
 };
 mode.onchange();
 return ()=>entry.disabled?{}:{codes:entry.value.replace(/\n+$/,'').split('\n')};
}
function create(batch){
 modal(batch?'Generar lote':'Nueva cuenta','Guardar',()=>save({op:'create',...keys(),name:name.value,count:batch?+count.value:1,devices:+devices.value,...duration()}));
 const name=field(body,batch?'Nombre del lote (se numerará desde 001)':'Nombre o referencia','text','');name.maxLength=batch?76:80;
 const count=batch&&field(body,'Cantidad','number',10,1,500);
 const keys=keyOptions(body,batch);
 const devices=field(body,'Dispositivos por cuenta','number',2,1,20);
 const duration=period(body,true);name.focus();
}
function manage(rows){
 const single=rows.length===1,r=rows[0];
 modal(single?'Administrar cuenta':rows.length+' cuentas','Aplicar',()=>{
  if(['delete','rotate','suspend'].includes(op.value)&&!confirm(op.selectedOptions[0].text+' · '+rows.length+' cuenta(s). ¿Confirmás?'))return;
  save({op:op.value,ids:rows.map(r=>r.id),confirm:true,...values()});
 });
 if(single){
  code(r);
  const h=el('details');h.append(el('summary','Historial de cambios'));
  for(const item of r.history)h.append(el('p',fmt(item.date)+' · '+item.detail));body.append(h);
 }
 const op=field(body,'Acción',{'':'Elegí una acción',extend:'Extender vigencia',suspend:'Suspender y detener renovación',resume:'Reactivar',auto:'Configurar renovación',devices:'Cambiar dispositivos',...(single?{rename:'Cambiar nombre'}:{}),rotate:'Reemplazar clave',delete:'Eliminar definitivamente'},'');
 const extra=el('div');body.append(extra);let values;
 op.onchange=()=>{
  extra.replaceChildren();values=()=>({});
  if(op.value==='rotate'){
   if(!single)extra.append(el('p','Orden de las claves: '+rows.map((r,i)=>(i+1)+'. '+r.name).join(' · ')));
   values=keyOptions(extra,!single);
  }else if(op.value==='extend'){
   extra.append(el('p','Se suma desde el vencimiento o desde hoy si ya venció. Una fecha exacta desactiva la renovación. Las suspendidas siguen suspendidas.'));
   values=period(extra,false);
  }else if(op.value==='auto'){
   const a=field(extra,'Al vencer',{'no':'No renovar','yes':'Repetir el último período'},single&&r.auto?'yes':'no');
   extra.append(el('p','Se actualiza al abrir o actualizar el panel.'));values=()=>({enabled:a.value==='yes'});
  }else if(op.value==='rename'){
   const n=field(extra,'Nombre','text',r.name);n.maxLength=80;values=()=>({name:n.value});
  }else if(op.value==='devices'){
   const n=field(extra,'Dispositivos','number',r.devices,1,20);values=()=>({devices:+n.value});
  }
 };
}
function csv(rows){
 if(!rows.length||!confirm('El archivo incluirá '+rows.length+' códigos privados. ¿Exportar?'))return;
 const quote=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const lines=rows.map(r=>[r.name,r.code,r.until,state(r),r.devices,r.auto?'Sí':'No'].map(quote).join(';'));
 const a=el('a');a.download='CineMATE-'+db.date+'.csv';
 a.href=URL.createObjectURL(new Blob(['\uFEFFNombre;Código;Vencimiento;Estado;Dispositivos;Renovación\r\n'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
get('Rules').onclick=()=>{
 modal('Limpieza de vencidas','Guardar',()=>{
  if(enabled.checked&&!confirm('Se eliminarán definitivamente las cuentas con más de 30 días de vencimiento, incluidas las suspendidas. ¿Continuar?'))return;
  save({op:'cleanup',enabled:enabled.checked,confirm:true});
 });
 body.append(el('p','Se ejecuta al activar, abrir o actualizar este panel. Solo afecta a las cuentas creadas acá. Se eliminarían hoy '+db.rows.filter(r=>days(r)<-30).length+' cuentas.'));
 const enabled=field(body,'Eliminar después de 30 días de vencimiento','checkbox',db.cleanup);
};
get('All').onchange=()=>{picked.clear();if(get('All').checked)visible.forEach(r=>picked.add(r.id));render()};
const selection=()=>visible.filter(r=>picked.has(r.id));
get('Export').onclick=()=>csv(picked.size?selection():visible);
get('Apply').onclick=()=>manage(selection());
get('New').onclick=()=>create(false);get('Batch').onclick=()=>create(true);
get('Search').oninput=reset;get('Refresh').onclick=()=>save({op:'list'});
get('Close').onclick=get('Cancel').onclick=close;
dialog.oncancel=e=>{if(busy)e.preventDefault();else clearDialog()};
window.cmAccess={open:get('Refresh').onclick,close(){
 epoch++;db=null;visible=[];picked.clear();filter='Todas';page=0;close();
 get('Search').value='';for(const id of ['Rows','Stats','Pages','Status'])get(id).replaceChildren();
 selectAll();lock(false);
}};
})();
