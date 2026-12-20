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
async function invalidateDevices(env,userId,disabled){
 for(let i=0;i<5;i++){
  try{return await transaction(env,db=>{
   const r=db.rows.find(row=>row.userId===userId);
   if(!r)return {};
   r.generation=crypto.randomUUID();
   if(disabled!==undefined)r.accountDisabled=disabled;
   return {write:'admin'};
  })}catch(e){if(e.status!==409||i===4)throw e}
 }
}
export async function accountRequest(env,b,send,{requireSubscription=false}={}){
 const a=b.action;
 if(a==='reset'||a==='adminState'){
  const result=await send(b);
  if(result.ok){
   const id=a==='reset'?result.resetUserId:b.id;
   if(id){
    try{await invalidateDevices(env,id,a==='adminState'?b.enabled!==true:undefined)}
    catch{result.warning='El cambio se guardó; si quedan dispositivos anteriores, el administrador puede liberarlos desde Cuentas.'}
   }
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
  const pending=await transaction(env,db=>({result:db.rows.find(r=>r.pending&&matches(r,login))}));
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
