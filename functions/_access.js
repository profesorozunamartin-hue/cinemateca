// Private administration only. No user sign-in or catalog policy lives here.
const path='private/cinemate/access-v1.enc';
const encoder=new TextEncoder();
const day=86400000;
const today=()=>new Date(Date.now()-3*3600000).toISOString().slice(0,10);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const dateOf=dt=>dt.toISOString().slice(0,10);
const plus=(date,n)=>dateOf(new Date(Date.parse(date)+n*day));
const validDate=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&dateOf(new Date(d))===d;
function check(value,min,max){
 if(!Number.isInteger(value)||value<min||value>max)fail('Revisá los valores ingresados.');
 return value;
}
function text(s){
 if(typeof s!=='string'||!s.trim()||s.length>80||/[\x00-\x1f]/.test(s))fail('Ingresá un nombre de hasta 80 caracteres.');
 return s.trim();
}
// Expiry is inclusive in Argentina. Keep the original billing day in short months.
function end(start,period,anchor){
 if(period==='7d'||period==='15d')return plus(start,Number(period.slice(0,-1)));
 if(!['1m','2m','3m','6m','12m'].includes(period))fail('Duración inválida.');
 const d=new Date(start),m=d.getUTCMonth()+Number(period.slice(0,-1));
 d.setUTCMonth(m+1,0);
 d.setUTCDate(Math.min(anchor,d.getUTCDate()));
 return dateOf(d);
}
function randomCode(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>chars[v%32]).join('').match(/.{4}/g).join('-');
}
function log(row,date,detail){
 row.history.unshift({date,detail});row.history.length=Math.min(40,row.history.length);
}
function lifetime(row,input,start,create=false){
 if(input.period==='date'){
  if(!validDate(input.until)||input.until<start||(!create&&input.until<=row.until))fail('Elegí una fecha de vencimiento posterior.');
  row.until=input.until;row.anchor=Number(input.until.slice(-2));row.period=null;row.auto=false;
 }else{
  if(!row.anchor||row.period!==input.period||start!==row.until)row.anchor=Number(start.slice(-2));
  row.until=end(start,input.period,row.anchor);row.period=input.period;
 }
}
function reconcile(db,date){
 let changed=false;
 db.rows=db.rows.filter(r=>{
  if(!r.suspended&&r.auto&&r.period&&r.until<date){
   do{r.until=end(r.until,r.period,r.anchor)}while(r.until<date);
   log(r,date,'Renovación automática hasta '+r.until);changed=true;
  }
  if(db.cleanup&&plus(r.until,30)<date){changed=true;return false}
  return true;
 });
 return changed;
}
function assignCodes(db,input,count){
 const used=new Set(db.rows.map(r=>r.code));
 const manual=input.codes!==undefined;
 if(manual&&(!Array.isArray(input.codes)||input.codes.length!==count))
  fail('Ingresá una clave por cuenta. Se necesitan '+count+'.');
 return Array.from({length:count},(_,i)=>{
  let code;
  if(manual){
   code=input.codes[i];
   if(typeof code!=='string'||code.length<8||code.length>80||code.trim()!==code||/[\x00-\x1f\x7f]/.test(code))
    fail('Clave '+(i+1)+': usá entre 8 y 80 caracteres, sin espacios al principio ni al final.');
   if(used.has(code))fail('La clave '+(i+1)+' está repetida o ya está en uso.');
  }else{
   do{code=randomCode()}while(used.has(code));
  }
  used.add(code);return code;
 });
}
function apply(db,input,date){
 const {op}=input;
 if(op==='create'){
  const count=check(input.count,1,500),name=text(input.name);
  const codes=assignCodes(db,input,count);
  const added=[];
  for(let i=1;i<=count;i++){
   const code=codes[i-1];
   const r={id:crypto.randomUUID(),name:text(count===1?name:name+' '+String(i).padStart(3,'0')),code,created:date,devices:check(input.devices,1,20),auto:input.auto===true,suspended:false,history:[]};
   lifetime(r,input,date,true);log(r,date,'Alta hasta '+r.until);added.push(r);
  }
  db.rows=added.concat(db.rows);return added.map(r=>r.id);
 }
 if(op==='cleanup'){
  if(typeof input.enabled!=='boolean'||input.confirm!==true)fail('Confirmá el cambio.');
  db.cleanup=input.enabled;reconcile(db,date);return [];
 }
 if(!Array.isArray(input.ids)||!input.ids.length)fail('Seleccioná al menos una cuenta.');
 const ids=new Set(input.ids),rows=db.rows.filter(r=>ids.has(r.id));
 if(rows.length!==ids.size||input.ids.length!==ids.size)fail('Actualizá la lista e intentá de nuevo.',409);
 if(op==='delete'){
  if(input.confirm!==true)fail('Confirmá la eliminación.');
  db.rows=db.rows.filter(r=>!ids.has(r.id));return [];
 }
 const replacements=op==='rotate'?new Map(input.ids.map((id,i)=>[id,i])):null;
 const codes=replacements?assignCodes(db,input,rows.length):null;
 for(const r of rows){
  let detail;
  switch(op){
   case 'rename':if(rows.length!==1)fail('Elegí una cuenta.');r.name=text(input.name);detail='Nombre actualizado';break;
   case 'extend':lifetime(r,input,r.until<date?date:r.until);detail='Extensión hasta '+r.until;break;
   case 'devices':r.devices=check(input.devices,1,20);detail='Dispositivos permitidos: '+r.devices;break;
   case 'auto':
    if(typeof input.enabled!=='boolean')fail('Opción inválida.');
    if(input.enabled&&(!r.period||r.until<date||r.suspended))fail('Para renovar automáticamente, primero extendé o reactivá las cuentas con una duración periódica.');
    r.auto=input.enabled;detail=r.auto?'Renovación automática activada':'No renovar';break;
   case 'suspend':r.suspended=true;r.auto=false;detail='Suspendida, sin renovación automática';break;
   case 'resume':if(r.until<date)fail('Extendé las cuentas vencidas antes de reactivarlas.');r.suspended=false;detail='Reactivada';break;
   case 'rotate':r.code=codes[replacements.get(r.id)];detail='Código reemplazado';break;
   default:fail('Acción desconocida.');
  }
  log(r,date,detail);
 }
 return op==='rotate'?input.ids:[];
}
async function encryption(secret){
 const source=await crypto.subtle.importKey('raw',encoder.encode(secret),'HKDF',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode(path),info:encoder.encode('private-panel')},source,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function accessPanel(env,input,reply){
 try{
  const bucket=env.RETRO_BUCKET;
  if(!bucket||!env.CINEMATE_ACCOUNTS_SECRET)return reply({ok:false,error:'Falta configurar el almacenamiento privado de accesos.'},503);
  const key=await encryption(env.CINEMATE_ACCOUNTS_SECRET);
  const stored=await bucket.get(path);
  let db={rows:[],cleanup:false,revision:'new'};
  if(stored){
   const bytes=new Uint8Array(await stored.arrayBuffer());
   const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
   db=JSON.parse(new TextDecoder().decode(decoded));
  }
  const date=today(),changed=reconcile(db,date);
  const write=input.op!=='list';
  if(write&&(input.revision!==db.revision||input.date!==date||changed))fail('Los datos cambiaron. Actualizá el panel antes de continuar.',409);
  const issued=write?apply(db,input,date):[];
  if(write||changed){
   db.revision=crypto.randomUUID();
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const payload=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(db)));
   const bytes=new Uint8Array(12+payload.byteLength);bytes.set(iv);bytes.set(new Uint8Array(payload),12);
   const condition=new Headers(stored?{'If-Match':stored.httpEtag}:{'If-None-Match':'*'});
   const saved=await bucket.put(path,bytes,{onlyIf:condition,httpMetadata:{cacheControl:'no-store',contentType:'application/octet-stream'}});
   if(!saved)fail('Otra persona actualizó el panel. Volvé a cargar la lista.',409);
  }
  return reply({ok:true,...db,date,issued});
 }catch(e){
  if(e.status===400||e.status===409)return reply({ok:false,error:e.message},e.status);
  return reply({ok:false,error:'No se pudo leer o guardar el registro. Actualizá antes de volver a intentar.'},503);
 }
}
