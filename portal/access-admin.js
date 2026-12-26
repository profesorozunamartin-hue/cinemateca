(()=>{
'use strict';
const get=id=>document.getElementById('ac'+id);
const el=(tag,t='')=>{const n=document.createElement(tag);n.textContent=t;return n};
const btn=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b};
const fmt=d=>d.split('-').reverse().join('/');
const dialog=get('Dialog'),body=get('Body'),picked=new Set();
let db,visible=[],page=0,filter='Todas',epoch=0,busy=false;
const days=r=>Math.round((Date.parse(r.until)-Date.parse(db.date))/86400000);
const state=r=>r.suspended||r.accountDisabled?'Suspendidas':days(r)<0?'Vencidas':days(r)<=7?'Por vencer':'Activas';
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
 visible=db.rows.filter(r=>(filter==='Todas'||state(r)===filter)&&(r.name.toLowerCase().includes(q)||[r.username,r.email,r.code].some(v=>v?.toLowerCase().includes(q))));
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
  const s=state(r),status=cell({'Activas':'Activa','Por vencer':'Por vencer','Vencidas':'Vencida','Suspendidas':'Suspendida'}[s],r.devices+' disp.');status.dataset.state=s;if(r.accountDisabled)status.title='Cuenta desactivada desde Comunidad';
  const delta=days(r);
  row.append(box,cell(r.name,r.username?(r.username+(r.pending?' · Sin primer ingreso':'')):'Sin vincular'),cell(fmt(r.until),(delta<0?'Venció':delta===0?'Vence hoy':'En '+delta+' días')+(r.auto?' · Auto':'')),status,btn('Administrar',()=>manage([r])));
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
 get('Form').onsubmit=e=>{e.preventDefault();if(action&&!busy)try{action()}catch(err){get('Notice').textContent=err.message}};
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
  const items=data.items||[];
  delete data.items;
  if(items.length)data.identities=await prepare(items,token);
  if(token!==epoch)return;
  const result=await api('access',{revision:db?.revision,date:db?.date,...data});
  if(token!==epoch)return;
  if(!result.users)result.users=db?.users||[];
  db=result;close();
  if(data.op==='create'){filter='Todas';get('Search').value=''}
  reset();
  const soon=db.rows.filter(r=>state(r)==='Por vencer').length;
  get('Status').textContent=(data.op==='list'?'':'Cambios guardados. ')+soon+' por vencer en los próximos 7 días · Limpieza '+(db.cleanup?'activada':'desactivada');
  if(result.warning)get('Status').textContent=result.warning;
  if(db.issued.length){
   const issued=db.issued.map((id,i)=>({...db.rows.find(r=>r.id===id),password:items[i]?.password}));
   modal('Suscripciones guardadas ('+issued.length+')','',null);
   if(issued.some(r=>r.password))body.append(el('p','Copiá las contraseñas ahora. Solo se muestran esta vez.'),btn('Exportar credenciales',()=>csv(issued)));
   for(const r of issued)code(r);
  }
 }catch(e){if(token===epoch){get('Status').textContent=e.message;get('Notice').textContent=e.message}}
 finally{if(token===epoch)lock(false)}
}
function code(r){
 const div=el('div');div.className='ac-issued';
 div.append(el('strong',r.name),el('small','Hasta el '+fmt(r.until)),el('p',r.username?'Usuario: '+r.username:'Acceso anterior sin vincular'));
 if(r.password||r.code){
  const value=r.password?'Usuario: '+r.username+'\nContraseña: '+r.password:'Código anterior: '+r.code;
  div.append(el('code',value),' ',btn('Copiar',async()=>{
   try{await navigator.clipboard.writeText(value);get('Notice').textContent='Datos copiados.'}
   catch{get('Notice').textContent='Seleccioná el texto para copiarlo.'}
  }));
 }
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
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const encode=s=>new TextEncoder().encode(s);
async function prepare(items,token){
 const out=[];
 for(const item of items){
  if(token!==epoch)throw Error('Sesión cerrada.');
  if(item.userId){out.push(item);continue}
  const {password,...identity}=item;
  if(!/^[0-9]{5}$/.test(password)&&(password.length<10||password.length>128))throw Error('Ingresá 5 dígitos o una contraseña de 10 a 128 caracteres.');
  get('Notice').textContent='Preparando cuenta '+(out.length+1)+' de '+items.length+'…';
  const salt=crypto.getRandomValues(new Uint8Array(32));
  const key=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits']);
  const proof=hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,256)));
  const verifier=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(proof))));
  out.push({...identity,salt:hex(salt),verifier});
 }
 return out;
}
function lines(parent,title){
 const label=el('label',title),area=el('textarea');area.required=true;area.rows=5;area.style.width='100%';
 area.autocomplete='off';area.spellcheck=false;area.setAttribute('autocapitalize','none');
 label.append(area);parent.append(label);return area;
}
function passwords(parent,multiple){
 const mode=field(parent,'Contraseña',{auto:'Generar automáticamente',manual:'Escribir a mano'},'auto');
 const entry=multiple?lines(parent,'Una contraseña por renglón (5 dígitos o de 10 a 128 caracteres)'):field(parent,'Contraseña (5 dígitos o de 10 a 128 caracteres)','text','');
 entry.autocomplete='off';entry.spellcheck=false;entry.setAttribute('autocapitalize','none');
 if(!multiple){entry.minLength=5;entry.maxLength=128}
 mode.onchange=()=>{entry.parentElement.hidden=entry.disabled=mode.value==='auto';if(!entry.disabled)entry.focus()};
 mode.onchange();
 return count=>entry.disabled?Array.from({length:count},()=>random(10)):entry.value.replace(/\n+$/,'').split('\n');
}
function identity(parent,batch,selected){
 const existing=(db.users||[]).filter(u=>!db.rows.some(r=>r.userId===u.id));
 const type=!batch&&field(parent,'Cuenta',{new:'Crear usuario',existing:'Usar cuenta existente'},selected?'existing':'new');
 const list=el('div'),fresh=el('div');parent.append(list,fresh);
 const user=field(list,'Usuario registrado',{'':'Elegí una cuenta'},'');
 for(const u of existing)user.add(new Option(u.username+' · '+u.state,u.id));
 if(selected)user.value=selected;
 list.append(el('p','Conserva su contraseña y sus películas guardadas.'));
 const username=batch?lines(fresh,'Usuarios, uno por renglón (o escribí un prefijo para numerarlos desde 001)'):field(fresh,'Usuario','text','');
 if(!batch)username.pattern='[A-Za-z0-9_.]{3,32}';
 username.autocomplete='off';username.setAttribute('autocapitalize','none');
 fresh.append(el('small','Usá entre 3 y 32 letras sin tilde, números, puntos o guiones bajos. El plazo empieza al guardar.'));
 const keys=passwords(fresh,batch);
 function sync(){
  const known=!!type&&type.value==='existing';
  list.hidden=user.disabled=!known;fresh.hidden=known;
  for(const n of fresh.querySelectorAll('input,textarea,select'))n.disabled=known;
  if(!known)fresh.querySelector('select').onchange();
 }
 if(type)type.onchange=sync;sync();
 return count=>{
  if(type&&type.value==='existing')return [{userId:user.value}];
  const names=username.value.trim().split(/\r?\n/).map(v=>v.trim().toLowerCase()),pw=keys(count);
  if(batch&&names.length===1&&count>1){
   const prefix=names[0];names.splice(0,1,...Array.from({length:count},(_,i)=>prefix+String(i+1).padStart(3,'0')));
  }
  if(names.length!==count||pw.length!==count)throw Error('Revisá la cantidad de usuarios y contraseñas.');
  if(new Set(names).size!==count||names.some(n=>!/^[a-z0-9_.]{3,32}$/.test(n)||n==='acceso'))throw Error('Revisá los usuarios repetidos, reservados o inválidos.');
  return pw.map((password,i)=>({username:names[i],password}));
 };
}
function create(batch,selected){
 const existing=db.users?.find(u=>u.id===selected);
 const linked=selected&&db.rows.find(r=>r.userId===selected);
 if(linked)return manage([linked]);
 modal(batch?'Generar lote':'Nueva suscripción','Guardar',()=>{
  const size=batch?+count.value:1;
  const items=credentials(size);save({op:'create',items,name:name.value.trim()||items[0].username||'Cuenta',count:size,devices:+devices.value,...duration()});
 });
 const name=field(body,batch?'Referencia del lote':'Referencia interna','text',existing?.name||'');name.maxLength=batch?76:80;name.required=false;name.placeholder='Opcional';
 const count=batch&&field(body,'Cantidad','number',10,1,500);
 const credentials=identity(body,batch,selected);
 if(!batch)body.append(el('small','Para mantener la contraseña de un cliente registrado, elegí Usar cuenta existente.'));
 const devices=field(body,'Dispositivos por cuenta','number',2,1,20);
 const duration=period(body,true);name.focus();
}
function manage(rows){
 const single=rows.length===1,r=rows[0];
 modal(single?'Administrar cuenta':rows.length+' cuentas','Aplicar',()=>{
  if(['delete','rotate','suspend','release'].includes(op.value)&&!confirm(op.selectedOptions[0].text+' · '+rows.length+' cuenta(s). ¿Confirmás?'))return;
  save({op:op.value,ids:rows.map(r=>r.id),confirm:true,...values()});
 });
 if(single){
  code(r);
  const h=el('details');h.append(el('summary','Historial de cambios'));
  for(const item of r.history)h.append(el('p',fmt(item.date)+' · '+item.detail));body.append(h);
 }
 const op=field(body,'Acción',{'':'Elegí una acción',extend:'Extender vigencia',suspend:'Suspender y detener renovación',resume:'Reactivar',auto:'Configurar renovación',devices:'Cambiar dispositivos',...(single?{rename:'Cambiar nombre'}:{}),...(single&&!r.username?{link:'Vincular usuario'}:{}),...(rows.every(x=>x.pending||x.managed)?{rotate:'Reemplazar contraseña'}:{}),release:'Cerrar todas las sesiones',delete:'Dar de baja la suscripción'},'');
 const extra=el('div');body.append(extra);let values;
 op.onchange=()=>{
  extra.replaceChildren();values=()=>({});
  if(op.value==='rotate'){
   if(!single)extra.append(el('p','Orden de las claves: '+rows.map((r,i)=>(i+1)+'. '+r.name).join(' · ')));
   const keys=passwords(extra,!single);
   values=()=>{const pw=keys(rows.length);if(pw.length!==rows.length)throw Error('Ingresá una contraseña por cuenta.');return {items:pw.map(password=>({password}))}};
  }else if(op.value==='link'){
   const credentials=identity(extra,false);values=()=>({items:credentials(1)});
  }else if(op.value==='extend'){
   extra.append(el('p','Se suma desde el vencimiento o desde hoy si ya venció. Una fecha exacta desactiva la renovación. Las suspendidas siguen suspendidas.'));
   values=period(extra,false);
  }else if(op.value==='auto'){
   const a=field(extra,'Al vencer',{'no':'No renovar','yes':'Repetir el último período'},single&&r.auto?'yes':'no');
   extra.append(el('p','Se actualiza al abrir o actualizar el panel.'));values=()=>({enabled:a.value==='yes'});
  }else if(op.value==='rename'){
   const n=field(extra,'Nombre','text',r.name);n.maxLength=80;values=()=>({name:n.value});
  }else if(op.value==='devices'){
   extra.append(el('p','Al reducir el límite se cerrarán las sesiones anteriores.'));const n=field(extra,'Dispositivos','number',r.devices,1,20);values=()=>({devices:+n.value});
  }
 };
}
function csv(rows){
 if(!rows.length||!confirm('¿Exportar '+rows.length+' cuentas con sus datos privados?'))return;
 const quote=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const lines=rows.map(r=>[r.name,r.username||"",r.email||"",r.password||r.code||"",r.until,state(r),r.devices,r.auto?'Sí':'No'].map(quote).join(';'));
 const a=el('a');a.download='CineMATE-'+db.date+'.csv';
 a.href=URL.createObjectURL(new Blob(['\uFEFFNombre;Usuario;Correo;Contraseña inicial o código anterior;Vencimiento;Estado;Dispositivos;Renovación\r\n'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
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
window.cmAccess={async account(id){
 if(busy)return;
 if(!distributorMode)await setAdminView('access');
 else await save({op:'list'});
 if(db&&!busy)create(false,id);
},open:get('Refresh').onclick,close(){
 epoch++;db=null;visible=[];picked.clear();filter='Todas';page=0;close();
 get('Search').value='';for(const id of ['Rows','Stats','Pages','Status'])get(id).replaceChildren();
 selectAll();lock(false);
}};
})();
