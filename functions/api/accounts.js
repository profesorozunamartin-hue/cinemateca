import {guard,burst} from '../_traffic.js';
import {accountUpstream,upstream} from '../_account-service.js';
import {accountRequest} from '../_subscriptions.js';
import {isDistributor,distributorCredential} from '../_distributor.js';
import {tvGrant,previewAccount,entryEnabled,clearCookie,SHARED,GRANT} from '../_entry.js';
const ACTIONS=new Set(['health','salt','register','verify','login','recover','reset','report','me','logout','library','save','select','adminList','adminCreate','adminReport','adminState','adminReset']);
const COOKIE='__Host-cinemate_session';
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
function respond(data,status=200,cookie=''){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 const response=new Response(JSON.stringify(data),{status,headers});
 for(const value of (Array.isArray(cookie)?cookie:[cookie]))if(value)response.headers.append('Set-Cookie',value);
 return response;
}
export async function onRequestPost({request,env}){
 try{
 const origin=new URL(request.url).origin;
 if(request.headers.get('Origin')!==origin)return respond({ok:false,error:'Origen no permitido'},403);
 if(Number(request.headers.get('content-length')||0)>12000)return respond({ok:false,error:'Solicitud demasiado grande'},413);
 const raw=await request.text();if(raw.length>12000)return respond({ok:false,error:'Solicitud demasiado grande'},413);
 const input=JSON.parse(raw);
 if(!input||!ACTIONS.has(input.action))return respond({ok:false,error:'Acción inválida'},400);
 if(input.action==='login'&&String(input.login||'').trim().toLowerCase()==='acceso'&&entryEnabled(env,request.url)){
  return await guard(request,'shared',()=>processAccount(request,env,input));
 }
 if(['register','recover','reset','verify','adminReset','adminCreate'].includes(input.action))return respond({ok:false,error:'Contactá al administrador de CineMATE para gestionar tu acceso.'},403);
 if(input.action==='login')return guard(request,'panel-login',()=>processAccount(request,env,input));
 if(input.action.startsWith('admin'))return await guard(request,'admin',()=>processAccount(request,env,input));
 return await processAccount(request,env,input);
 }catch{return respond({ok:false,error:'Solicitud inválida'},400)}
}
async function processAccount(request,env,input){
 try{
 const preview=await previewAccount(env,request,input);if(preview)return respond(preview.data,preview.status,preview.cookies||[]);
 if(entryEnabled(env,request.url)&&input.action==='adminCreate'&&String(input.username||'').trim().toLowerCase()==='acceso')return respond({ok:false,error:'El usuario acceso está reservado.'},400);
 if(!env.CINEMATE_ACCOUNTS_URL||!env.CINEMATE_ACCOUNTS_SECRET)return respond({ok:false,error:'Cuentas todavía no habilitadas.'},503);
 const endpoint=new URL(env.CINEMATE_ACCOUNTS_URL);
 if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint.pathname))return respond({ok:false,error:'Configuración pendiente'},503);
 if(input.action==='health')return respond({ok:true,ready:true});
 if(isDistributor(input.key)){
  if(!['adminList','adminCreate','adminReport','adminState','adminReset'].includes(input.action))
   return respond({ok:false,error:'Acción no permitida.'},403);
  const credential=await distributorCredential(env,input.key);
  if(!credential)return respond({ok:false,error:'Clave de distribuidor inválida.'},403);
  input.key=credential;
 }
 const session=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
 if(input.action==='me'&&!session)return respond({ok:true,user:null,library:[]});
 // Do not forward an IP address or accept a client-supplied session or token.
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.CINEMATE_ACCOUNTS_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const client=hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(request.headers.get('CF-Connecting-IP')||'unknown'))));
 const fresh=hex(crypto.getRandomValues(new Uint8Array(32)));
 const tvProfile=input.profileOnly===true&&input.action==='me';
 const body={...input,profileOnly:tvProfile,client,fresh,secret:env.CINEMATE_ACCOUNTS_SECRET,session};
 let result;
 try{result=await accountRequest(env,body,payload=>accountUpstream(env,endpoint,payload,request),{requireSubscription:entryEnabled(env,request.url)})}
 catch(e){return respond({ok:false,error:e.status?e.message:'No se pudo verificar la cuenta. Volvé a intentar.'},e.status||503)}let cookie='';
 if(result.ok&&input.action==='login'&&result.panelSession){
  cookie=COOKIE+'='+result.panelSession+'; Path=/; Secure; HttpOnly; SameSite=Lax'+(input.remember===false?'':'; Max-Age=2592000');
  delete result.panelSession;
 }else if(result.ok&&['login','register'].includes(input.action)&&result.session===fresh)cookie=COOKIE+'='+fresh+'; Path=/; Secure; HttpOnly; SameSite=Lax'+(input.remember===false?'':'; Max-Age=2592000');
 if(input.action==='logout'&&result.ok)cookie=COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
 delete result.key;delete result.session;
 const cookies=cookie?[cookie]:[];if(entryEnabled(env,request.url)&&cookie&&['login','logout'].includes(input.action))cookies.push(clearCookie(SHARED),clearCookie(GRANT));
 if(tvProfile&&result.ok&&result.user?.id&&entryEnabled(env,request.url)){
  try{
   const grant=await tvGrant(env,request,result.user.id,session);
   if(grant)cookies.push(grant);
  }catch(e){return respond({ok:false,error:e.status?e.message:'No se pudo verificar la cuenta.'},e.status||503)}
 }
 return respond(result,result.ok?200:400,cookies);
 }catch{return respond({ok:false,error:'No se pudo conectar con el servicio de cuentas.'},502)}
}
export async function onRequestGet({request,env}){
 const blocked=burst(request,'diagnostic',30);if(blocked)return blocked;
 if(new URL(request.url).searchParams.get('diagnostico')!=='1')return respond({ok:false,error:'Método no permitido'},405);
 try{
  if(!env.CINEMATE_ACCOUNTS_URL||!env.CINEMATE_ACCOUNTS_SECRET)return respond({ok:false,error:'Faltan las variables de cuentas en Cloudflare.'},503);
  const endpoint=new URL(env.CINEMATE_ACCOUNTS_URL);
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint.pathname))return respond({ok:false,error:'URL de Apps Script inválida.'},503);
  const j=await upstream(endpoint,{action:'health',client:'diagnostico',secret:env.CINEMATE_ACCOUNTS_SECRET});
  return j.ok&&j.ready?respond({ok:true,message:'Conexión con Apps Script y clave del proxy correctas.'}):respond({ok:false,error:j.error||'El servicio no está listo.'},502);
 }catch(e){return respond({ok:false,error:e.message||'Conexión fallida'},502)}
}
