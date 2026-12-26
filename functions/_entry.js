/* Entry is active on preview hosts; production requires explicit deployment configuration. */
import {accountUpstream} from './_account-service.js';
import {accountRequest,entryGrantState} from './_subscriptions.js';
const encoder=new TextEncoder(),decoder=new TextDecoder(),day=86400000;
export const REAL='__Host-cinemate_session',SHARED='__Host-cm_preview_shared',GRANT='__Host-cm_preview_grant';
const SALT='fca2340b8ccf91e8dd341195068f52d589368984d0985ba4000091fe86a7e918';
export const previewHost=url=>/^[a-z0-9-]+\.cinemateca\.pages\.dev$/i.test(new URL(url).hostname);
export const entryEnabled=(env,url)=>previewHost(url)||(new URL(url).hostname==='cinemateca.pages.dev'&&env.CINEMATE_ENTRY_ENABLED==='1');
const sharedEnabled=(env,url)=>entryEnabled(env,url)&&(previewHost(url)||env.CINEMATE_SHARED_ACCESS_ENABLED==='1');
export const cookie=(request,name)=>(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
export const setCookie=(name,value,maxAge)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax'+(maxAge===undefined?'':'; Max-Age='+maxAge);
export const clearCookie=name=>setCookie(name,'',0);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const fromHex=value=>Uint8Array.from(value.match(/../g)||[],v=>parseInt(v,16));
const hash=async value=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))));
const signingSecret=(env,url)=>previewHost(url)?env.CM_PREVIEW_SECRET||env.CINEMATE_ACCOUNTS_SECRET:env.CINEMATE_ENTRY_SECRET||env.CINEMATE_ACCOUNTS_SECRET;
const hmacKey=(env,url)=>crypto.subtle.importKey('raw',encoder.encode(signingSecret(env,url)),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const validSecret=(env,url)=>typeof signingSecret(env,url)==='string'&&signingSecret(env,url).length>=32;
async function sign(env,request,payload){
 if(!validSecret(env,request.url))throw Error('El acceso todavía no está configurado.');
 const data=hex(encoder.encode(JSON.stringify({...payload,host:new URL(request.url).hostname})));
 const signature=hex(new Uint8Array(await crypto.subtle.sign('HMAC',await hmacKey(env,request.url),encoder.encode('cinemate-preview-v1:'+data))));
 return data+'.'+signature;
}
async function read(env,request,name,kind){
 if(!entryEnabled(env,request.url)||!validSecret(env,request.url))return null;
 const token=cookie(request,name),[data,sig,...other]=token.split('.');
 if(other.length||!data||data.length>1024||data.length%2||!/^[a-f0-9]+$/.test(data)||!/^[a-f0-9]{64}$/.test(sig||''))return null;
 try{
  if(!await crypto.subtle.verify('HMAC',await hmacKey(env,request.url),fromHex(sig),encoder.encode('cinemate-preview-v1:'+data)))return null;
  const p=JSON.parse(decoder.decode(fromHex(data)));
  if(p.kind!==kind||p.host!==new URL(request.url).hostname||!Number.isFinite(p.exp)||p.exp<=Date.now())return null;
  return p;
 }catch{return null}
}
const sharedUser=s=>({id:'preview-'+s.id,name:'Acceso',username:'acceso',previewShared:true});
export async function sharedSession(env,request){
 if(!sharedEnabled(env,request.url))return null;
 const p=await read(env,request,SHARED,'shared');
 return p&&/^[a-f0-9]{64}$/.test(p.id||'')?p:null;
}
// Issue the same short-lived page grant after a successful TV account check.
export async function tvGrant(env,request,userId,session){
 if(!validSecret(env,request.url))return;
 const state=await entryGrantState(env,userId,session);
 const fingerprint=await hash(session);
 const token=await sign(env,request,{kind:'account',fingerprint,userId,subscriptionId:state.id,generation:state.generation,exp:Date.now()+2*60000});
 return setCookie(GRANT,token,120);
}
export async function authenticateEntry(env,request){
 if(await sharedSession(env,request))return {ok:true};
 const session=cookie(request,REAL);
 if(!/^[a-f0-9]{64}$/.test(session)||!validSecret(env,request.url)||!env.CINEMATE_ACCOUNTS_SECRET||!env.CINEMATE_ACCOUNTS_URL)return {ok:false};
 const fingerprint=await hash(session),grant=await read(env,request,GRANT,'account');
 try{
  if(grant?.fingerprint===fingerprint&&grant.userId){
   const state=await entryGrantState(env,grant.userId,session);
   if(state.id===grant.subscriptionId&&state.generation===grant.generation)return {ok:true};
  }
  const endpoint=new URL(env.CINEMATE_ACCOUNTS_URL);
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint.pathname))return {ok:false};
  const client=hex(new Uint8Array(await crypto.subtle.sign('HMAC',await hmacKey(env,request.url),encoder.encode(request.headers.get('CF-Connecting-IP')||'unknown'))));
  const b={action:'me',profileOnly:true,client,secret:env.CINEMATE_ACCOUNTS_SECRET,session};
  const result=await accountRequest(env,b,payload=>accountUpstream(env,endpoint,payload,request),{requireSubscription:true});
  if(!result?.ok||!result.user)return {ok:false};
  return {ok:true,cookie:await tvGrant(env,request,result.user.id,session)};
 }catch(e){return e.status===503?{ok:false,busy:true}:{ok:false}}
}
const failure=(message,status)=>({data:{ok:false,error:message},status});
const success=(data={},cookies=[])=>({data:{ok:true,...data},status:200,cookies});
const sharedLibraryPath=s=>'private/cinemate/preview-entry/'+s.id+'.json';
async function sharedLibrary(env,s,change){
 if(!env.RETRO_BUCKET){if(change)throw Error('No hay almacenamiento de prueba configurado.');return []}
 const key=sharedLibraryPath(s);
 for(let i=0;i<4;i++){
  const stored=await env.RETRO_BUCKET.get(key);
  const rows=stored?JSON.parse(await stored.text()):[];
  if(!change)return rows;
  change(rows);
  const onlyIf=new Headers(stored?{'If-Match':stored.httpEtag}:{'If-None-Match':'*'});
  if(await env.RETRO_BUCKET.put(key,JSON.stringify(rows),{onlyIf,httpMetadata:{cacheControl:'no-store',contentType:'application/json'}}))return rows;
 }
 throw Error('No se pudieron guardar los cambios de prueba.');
}
export async function previewAccount(env,request,input){
 if(!entryEnabled(env,request.url))return null;
 const action=input.action,login=String(input.login||'').trim().toLowerCase();
 if(action==='register')return failure('Las cuentas las entrega el administrador o distribuidor.',403);
 if(action==='health'&&previewHost(request.url)&&validSecret(env,request.url)&&!env.CINEMATE_ACCOUNTS_URL)return success({ready:true,sharedOnly:true});
 if(sharedEnabled(env,request.url)&&(action==='salt'||action==='login')&&login==='acceso'){
  if(!validSecret(env,request.url))return failure('El acceso todavía no está configurado.',503);
  const VERIFIER=env.CM_SHARED_VERIFIER;
  if(typeof VERIFIER!=='string'||!/^[a-f0-9]{64}$/.test(VERIFIER))return failure('No se pudo completar el ingreso. Volvé a intentar.',503);
  if(action==='salt')return success({salt:SALT,previewShared:true});
  if(typeof input.proof!=='string'||!/^[a-f0-9]{64}$/.test(input.proof)||await hash(input.proof)!==VERIFIER)return failure('Usuario o contraseña incorrectos.',401);
  const id=hex(crypto.getRandomValues(new Uint8Array(32))),exp=Date.now()+30*day,p={kind:'shared',id,exp};
  const token=await sign(env,request,p);
  return success({user:sharedUser(p)},[setCookie(SHARED,token,input.remember===true?2592000:undefined),clearCookie(REAL),clearCookie(GRANT)]);
 }
 const s=await sharedSession(env,request);
 if(!s)return null;
 if(action==='me'||action==='library')return success({...(action==='me'?{user:sharedUser(s)}:{}),library:await sharedLibrary(env,s)});
 if(action==='logout')return success({},[clearCookie(SHARED),clearCookie(GRANT),clearCookie(REAL)]);
 if(action==='save'||action==='select'){
  const id=String(input.id||'');if(!/^[a-zA-Z0-9_-]{1,120}$/.test(id))return failure('Película inválida.',400);
  try{const library=await sharedLibrary(env,s,rows=>{let row=rows.find(x=>x.id===id);if(!row){if(rows.length>=3000)throw Error('Límite de la biblioteca de prueba.');row={id,saved:false,selected:0,count:0};rows.push(row)}if(action==='save')row.saved=input.saved===true;else{if(Date.now()-row.selected>60000)row.count++;row.selected=Date.now()}});return success({library})}catch(e){return failure(e.message,503)}
 }
 if(action==='report')return failure('Los avisos de esta cuenta de prueba no se envían a producción.',403);
 return null;
}
