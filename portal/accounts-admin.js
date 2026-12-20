/* Independent administration module. Uses the existing administrator login. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
const panel=el('section');panel.className='panel';panel.hidden=true;
const heading=el('div');heading.className='head';heading.append(el('h2','Comunidad CineMATE'));
const message=el('p');message.setAttribute('role','status');message.className='muted';
const body=el('div');body.hidden=true;
let busy=false,data=null,tab='reports',epoch=0;
async function api(action,args={}){
 if(!key)throw Error('Ingresá a Administración.');
 const r=await fetch('/api/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,...args}),cache:'no-store'});
 let j;try{j=await r.json()}catch{throw Error('El servicio no respondió correctamente. Volvé a intentar.')}if(!r.ok||!j.ok)throw Error(j.error||'No se pudo completar.');return j;
}
async function run(fn){
 if(busy)return;busy=true;const e=epoch;message.textContent='Procesando…';try{await fn(e);if(e===epoch)message.textContent=''}catch(err){if(e===epoch)message.textContent=err.message}finally{busy=false}
}
function cell(row,value){const c=el('td',String(value??''));c.style.padding='8px';row.append(c);return c}
function table(headers){const t=el('table');t.style.width='100%';t.style.borderCollapse='collapse';const row=el('tr');for(const h of headers){const c=el('th',h);c.scope='col';c.style.textAlign='left';c.style.padding='8px';row.append(c)}const head=el('thead');head.append(row);const tbody=el('tbody');t.append(head,tbody);const wrap=el('div');wrap.style.overflowX='auto';wrap.append(t);body.append(wrap);return tbody}
function date(v){return Number(v)>0?new Date(Number(v)).toLocaleString('es-AR'):'—'}
async function load(e){const next=await api('adminList');if(e!==epoch)return;data=next;body.hidden=false;render()}
function refresh(){run(load)}
function render(){
 if(!data)return;body.replaceChildren();
 const tabs=el('div');tabs.className='actions';for(const [id,label] of [['reports','Incidencias'],['users','Usuarios'],['stats','Estadísticas']]){const b=button(label,()=>{tab=id;render()});b.setAttribute('aria-pressed',String(tab===id));if(tab===id)b.className='primary';tabs.append(b)}body.append(tabs);
 if(tab==='reports'){
  const rows=data.reports||[];const pending=rows.filter(r=>r.state==='pendiente').length;body.append(el('p',pending+' incidencias pendientes · '+rows.length+' en total.'));
  const tbody=table(['Película','Motivo','Comentario','Fecha','Avisos','Estado','Acción']);
  const labels={reproduccion:'No se reproduce',audio:'Audio',imagen:'Imagen',titulo:'Título incorrecto',otro:'Otro'};
  for(const r of [...rows].sort((a,b)=>Number(b.state==='pendiente')-Number(a.state==='pendiente')||b.date-a.date)){const row=el('tr'),c=cell(row,r.title);try{const u=new URL(r.url);if(u.protocol==='https:'){const a=el('a','Abrir enlace');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';c.append(el('br'),a)}}catch{}cell(row,labels[r.reason]||r.reason);cell(row,r.note||'—');cell(row,date(r.date));cell(row,r.count);cell(row,r.state);cell(row,'').append(button(r.state==='pendiente'?'Resolver':'Reabrir',()=>run(async e=>{await api('adminReport',{id:r.id,resolved:r.state==='pendiente'});await load(e)})));tbody.append(row)}
 }else if(tab==='users'){
  const f=el('form');f.className='fields';for(const [name,title,type] of [['name','Nombre','text'],['username','Usuario','text'],['email','Correo electrónico','email']]){const label=el('label',title),input=el('input');input.name=name;input.type=type;input.required=true;input.maxLength=name==='name'?80:name==='username'?32:254;if(name==='username')input.pattern='[A-Za-z0-9_.]{3,32}';label.append(input);f.append(label)}
  const b=el('button','Crear cuenta e invitar');b.className='primary';b.type='submit';f.append(b);f.onsubmit=e=>{e.preventDefault();const args=Object.fromEntries(new FormData(f));run(async e=>{await api('adminCreate',args);await load(e)})};body.append(button('Crear cuenta con suscripción',()=>window.cmAccess.account()),el('h3','Invitar por correo'),el('p','Se enviará un enlace privado para que la persona establezca su contraseña. Vinculá una suscripción desde Cuentas para habilitar su ingreso.'),f);
  const tbody=table(['Nombre','Usuario','Correo','Estado','Registro','Último acceso','Acciones']);
  for(const u of data.users||[]){const r=el('tr');for(const v of [u.name,u.username,u.email,u.state,date(u.created),date(u.last)])cell(r,v);const c=cell(r,'');c.append(button('Suscripción',()=>window.cmAccess.account(u.id)));if(u.state!=='desactivado')c.append(button(['pendiente','invitado'].includes(u.state)?'Reenviar invitación':'Enviar recuperación',()=>run(async e=>{await api('adminReset',{id:u.id});await load(e)})));c.append(button(u.state==='desactivado'?'Activar':'Desactivar',()=>{if(confirm('¿Cambiar el estado de esta cuenta?'))run(async e=>{await api('adminState',{id:u.id,enabled:u.state==='desactivado'});await load(e)})}));tbody.append(r)}
 }else{
  const s=data.stats||{},stats=el('div');stats.className='fields';for(const [title,v] of [['Registrados',s.registered],['Activos hoy',s.active1],['Activos 7 días',s.active7],['Activos 30 días',s.active30],['Usuarios que regresaron',((s.returnRate||0)*100).toFixed(1)+' %']]){const c=el('div');c.append(el('strong',title),el('p',String(v??0)));stats.append(c)}body.append(stats,el('p','Actividad de cuentas registradas. Las selecciones no equivalen a reproducciones completas.'));
  const byId=new Map((typeof movies==='undefined'?[]:movies).map(m=>[String(m.id),m]));const tbody=table(['Película','Selecciones','Guardadas']);const genres=new Map();
  for(const m of s.films||[]){const row=el('tr'),film=byId.get(String(m.id));cell(row,film?.title||m.id);cell(row,m.selections);cell(row,m.saved);tbody.append(row);for(const g of String(film?.genre||'').split(/[,;|·]+/).map(x=>x.trim()).filter(Boolean))genres.set(g,(genres.get(g)||0)+m.selections)}
  body.append(el('h3','Géneros más seleccionados'));const gt=table(['Género','Selecciones']);for(const [g,n] of [...genres].sort((a,b)=>b[1]-a[1])){const r=el('tr');cell(r,g);cell(r,n);gt.append(r)}
 }
}
heading.append(button('Abrir / actualizar',refresh));panel.append(heading,message,body);$('workspace').prepend(panel);
const sync=async()=>{panel.hidden=true;const e=++epoch;if($('workspace').hidden){data=null;body.hidden=true;body.replaceChildren();message.textContent='';return}try{const h=await api('health');if(e===epoch&&!$('workspace').hidden&&h.ready)panel.hidden=false}catch{/* El administrador de películas permanece operativo. */}};
new MutationObserver(sync).observe($('workspace'),{attributes:true,attributeFilter:['hidden']});sync();
})();
