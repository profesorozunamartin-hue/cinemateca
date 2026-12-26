import {useDevice,forgetDevice,hasDevice} from './_devices.js';
import {transaction} from './_access.js';
const error=(message,status=403)=>{throw Object.assign(new Error(message),{status})};
const normalize=value=>String(value||'').trim().toLowerCase();
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const matches=(r,v)=>v&&(r.username===v||r.email===v);
function ensureActive(r,date){
 if(r.accountDisabled)error('La cuenta no está habilitada.');
 if(r.suspended)error('Tu suscripción está suspendida.');
 if(r.until<date)error('Tu suscripción venció. Solicitá la renovación.');
}
async function checkSession(env,user,token,previous,activation,requireSubscription=false){
 if(!user?.id||!token)error('Sesión inválida.',401);
 let row;
 for(let attempt=0;attempt<5;attempt++){
  try{
   row=await transaction(env,(db,date)=>{
    let r=db.rows.find(row=>row.userId===user.id);
    if(db.retired?.includes(user.id))error('Esta suscripción fue dada de baja.');
    let write=false;
    if(activation&&!r){
     r=db.rows.find(row=>row.id===activation.id);
     if(!r||r.username!==user.username||r.pending?.salt!==activation.pending.salt)error('La cuenta cambió. Volvé a ingresar.');
     r.userId=user.id;delete r.pending;write='admin';
    }
    if(r)ensureActive(r,date);
    return {write,result:r};
   });
   break;
  }catch(e){if(e.status!==409||attempt===4)throw e}
 }
 if(!row){if(requireSubscription)error('Solicitá una suscripción activa al administrador o distribuidor.');return;}
 const connected=await useDevice(env,row,token,previous);
 return {until:row.until,devices:row.devices,auto:row.auto,connected};
}
// Signed page grants still have to reflect the current subscription and device generation.
export async function entryGrantState(env,userId,token){
 const row=await transaction(env,(db,date)=>{
  if(db.retired?.includes(userId))error('Esta suscripción fue dada de baja.');
  const r=db.rows.find(row=>row.userId===userId);
  if(!r)error('Solicitá una suscripción activa al administrador o distribuidor.');
  ensureActive(r,date);
  return {result:r};
 });
 if(!await hasDevice(env,row,token))error('Volvé a iniciar sesión.',401);
 return {id:row.id,generation:row.generation||''};
}
// Keep one hashed recovery reference per subscription. This also supports the
// currently deployed Apps Script, which may not yet return resetUserId.
async function rememberRecovery(env,b){
 if(!/^[a-f0-9]{64}$/.test(b.fresh||''))return;
 const tag=await digest('recovery:'+b.fresh);
 for(let i=0;i<5;i++){
  try{return await transaction(env,db=>{
   const row=b.action==='adminReset'?db.rows.find(r=>r.userId===b.id):db.rows.find(r=>r.userId&&matches(r,normalize(b.login)));
   if(!row)return {};
   row.recovery={tag,until:Date.now()+24*60*60000};
   return {write:true};
  })}catch(e){if(e.status!==409||i===4)throw e}
 }
}
async function invalidateDevices(env,userId,disabled,token){
 const tag=token&&/^[a-f0-9]{64}$/.test(token)?await digest('recovery:'+token):null;
 for(let i=0;i<5;i++){
  try{return await transaction(env,db=>{
   const r=userId?db.rows.find(row=>row.userId===userId):db.rows.find(row=>tag&&row.recovery?.tag===tag&&row.recovery.until>Date.now());
   if(!r)return {};
   r.generation=crypto.randomUUID();
   delete r.recovery;
   if(disabled!==undefined)r.accountDisabled=disabled;
   return {write:'admin'};
  })}catch(e){if(e.status!==409||i===4)throw e}
 }
}
export async function accountRequest(env,b,send,{requireSubscription=false}={}){
 const a=b.action;
 if(['me','logout','library','save','select','report'].includes(a)&&/^cafeba5e[a-f0-9]{56}$/.test(b.session||''))return panelSession(env,b);
 if(a==='recover'||a==='adminReset'){
  const result=await send(b);
  if(result.ok){
   try{await rememberRecovery(env,b)}catch{/* The mail service remains authoritative, even when R2 is temporarily unavailable. */}
  }
  return result;
 }
 if(a==='reset'||a==='adminState'){
  const result=await send(b);
  if(result.ok){
   const id=a==='reset'?result.resetUserId:b.id;
   try{await invalidateDevices(env,id,a==='adminState'?b.enabled!==true:undefined,a==='reset'?b.token:undefined)}
   catch{result.warning='El cambio se guardó; si quedan dispositivos anteriores, el administrador puede liberarlos desde Cuentas.'}
   delete result.resetUserId;
  }
  return result;
 }
 if(!['salt','login','register','adminCreate','me','library','save','select','logout'].includes(a))return send(b);
 if(a==='logout'){
  const me=b.session&&await send({action:'me',client:b.client,secret:b.secret,session:b.session}).catch(()=>null);
  const result=await send(b);
  if(result.ok&&me?.user?.id){
   try{
    const row=await transaction(env,db=>({result:db.rows.find(r=>r.userId===me.user.id)}));
    if(row)await forgetDevice(env,row,b.session);
   }catch{/* The upstream logout is authoritative. */}
  }
  return result;
 }
 if(['library','save','select'].includes(a)){
  if(!b.session)error('Ingresá a tu cuenta.',401);
  const me=await send({action:'me',session:b.session,secret:b.secret,client:b.client});
  if(!me.ok||!me.user)error('Volvé a iniciar sesión.',401);
  await checkSession(env,me.user,b.session,undefined,undefined,requireSubscription);
  return send(b);
 }
 if(a==='register'||a==='adminCreate'){
  const reserved=await transaction(env,db=>({result:db.rows.some(r=>r.pending&&(matches(r,normalize(b.username))||matches(r,normalize(b.email))))}));
  if(reserved)error('Ese usuario o correo ya tiene una cuenta. Iniciá sesión.',409);
 }
 let activation,result;
 if(a==='salt'||a==='login'){
  const login=normalize(b.login);
  const pending=await transaction(env,db=>({result:db.rows.find(r=>(r.pending||r.credential)&&matches(r,login))}));
  if(pending?.credential){
   if(a==='salt')return {ok:true,salt:pending.credential.salt};
   return panelLogin(env,b,pending);
  }
  if(a==='salt'){
   result=await send(b);
   if(result.ok&&pending)result.salt=pending.pending.salt;
   return result;
  }
  if(pending){
   // Keep the existing service's attempt limits even before the first login.
   const check=await send({action:'salt',login,client:b.client,secret:b.secret});
   if(!check.ok)return check;
   if(typeof b.proof!=='string'||!/^[a-f0-9]{64}$/.test(b.proof)||await digest(b.proof)!==pending.pending.verifier)
    error('Usuario o contraseña incorrectos.',401);
   await transaction(env,(db,date)=>{
    const row=db.rows.find(r=>r.id===pending.id);
    if(row?.pending?.salt!==pending.pending.salt)error('Volvé a ingresar.');
    ensureActive(row,date);return {};
   });
   activation=pending;
   // An interrupted first login can have created the Google account already.
   if(check.salt===pending.pending.salt)result=await send(b);
   else result=await send({action:'register',name:pending.name,username:pending.username,email:pending.email,
    salt:pending.pending.salt,proof:b.proof,client:b.client,secret:b.secret,fresh:b.fresh});
  }
 }
 result??=await send(b);
 if(result.ok&&result.user){
  const signingIn=a==='login'||a==='register';
  if(signingIn&&result.session!==b.fresh)error('No se pudo confirmar el ingreso.',503);
  try{
   result.user.subscription=await checkSession(env,result.user,signingIn?b.fresh:b.session,signingIn?b.session:undefined,activation,requireSubscription);
   if(signingIn&&b.session&&b.session!==b.fresh)await send({action:'logout',session:b.session,client:b.client,secret:b.secret}).catch(()=>{});
  }catch(e){
   if(signingIn)await send({action:'logout',session:b.fresh,client:b.client,secret:b.secret}).catch(()=>{});
   throw e;
  }
 }
 return result;
}

// Panel accounts never register with the email service. A routing prefix
// selects the row, while membership requires a live hashed device token.
const route=row=>row.id.replaceAll('-','').slice(0,16);
const panelUser=(r,connected)=>({id:r.userId,name:r.username,username:r.username,subscription:{until:r.until,devices:r.devices,auto:r.auto,connected}});
async function panelLogin(env,b,row){
 const valid=typeof b.proof==='string'&&/^[a-f0-9]{64}$/.test(b.proof)&&await digest(b.proof)===row.credential.verifier;
 const current=await transaction(env,(db,date)=>{
  const r=db.rows.find(x=>x.id===row.id);
  if(!r?.credential||r.generation!==row.generation)error('Volvé a ingresar.',409);
  const now=Date.now();
  if(r.failures?.until>now&&r.failures.n>=6)error('Demasiados intentos. Esperá 15 minutos.',429);
  if(!valid){
   if(!r.failures||r.failures.until<=now)r.failures={n:0,until:now+900000};
   r.failures.n++;
   return {write:true};
  }
  ensureActive(r,date);
  const write=!!r.failures;delete r.failures;
  return {result:r,write};
 });
 if(!current)error('Usuario o contraseña incorrectos.',401);
 const token='cafeba5e'+route(current)+b.fresh.slice(-40);
 const count=await useDevice(env,current,token,b.session||'');
 return {ok:true,panelSession:token,user:panelUser(current,count)};
}
async function panelSession(env,b){
 const r=await transaction(env,(db,date)=>{
  const row=db.rows.find(x=>x.credential&&route(x)===b.session.slice(8,24));
  if(row&&b.action!=='logout')ensureActive(row,date);
  return {result:row};
 });
 if(b.action==='logout'){
  if(r)await forgetDevice(env,r,b.session);
  return {ok:true};
 }
 if(!r||!await hasDevice(env,r,b.session))error('Volvé a iniciar sesión.',401);
 if(b.action==='report')error('Comunicá el problema al administrador de CineMATE.');
 const connected=await useDevice(env,r,b.session);
 const user=panelUser(r,connected);
 if(b.profileOnly)return {ok:true,user};
 const key='private/cinemate/library/'+r.id+'.json';
 for(let i=0;i<4;i++){
  const source=await env.RETRO_BUCKET.get(key);
  const library=source?await source.json():[];
  if(b.action==='me'||b.action==='library')return {ok:true,user,library};
  if(typeof b.id!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(b.id))error('Película inválida.',400);
  let item=library.find(m=>m.id===b.id);
  if(!item){
   if(library.length>=3000)error('Biblioteca completa.');
   library.push(item={id:b.id,count:0,selected:0,saved:false});
  }
  if(b.action==='save')item.saved=b.saved===true;
  else {if(Date.now()-item.selected>60000)item.count++;item.selected=Date.now()}
  const onlyIf=new Headers(source?{'If-Match':source.httpEtag}:{'If-None-Match':'*'});
  if(await env.RETRO_BUCKET.put(key,JSON.stringify(library),{onlyIf,httpMetadata:{cacheControl:'no-store'}}))return {ok:true,library};
 }
 error('Actualizá la biblioteca.',409);
}
