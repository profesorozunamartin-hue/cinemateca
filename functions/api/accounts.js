import {isDistributor,distributorCredential} from '../_distributor.js';
const ACTIONS=new Set(['health','salt','register','verify','login','recover','reset','report','me','logout','library','save','select','adminList','adminCreate','adminReport','adminState','adminReset']);
const COOKIE='__Host-cinemate_session';
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
function respond(data,status=200,cookie=''){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 if(cookie)headers['Set-Cookie']=cookie;
 return new Response(JSON.stringify(data),{status,headers});
}
function connectionError(status){
 if(status===401||status===403)return 'Google rechazó el acceso (HTTP '+status+'). Revisá que la implementación permita acceso a Cualquier persona.';
 if(status===404)return 'Google no encontró la aplicación web (HTTP 404). Revisá la URL /exec.';
 if(status===405)return 'Google rechazó el método de conexión (HTTP 405).';
 return 'Apps Script respondió HTTP '+status+'.';
}
async function upstream(endpoint,body){
 let url=endpoint;
 // Apps Script executes the POST and redirects its ContentService result to a temporary GET URL.
 let r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),redirect:'manual'});
 for(let i=0;i<4&&[301,302,303,307,308].includes(r.status);i++){
  const location=r.headers.get('Location');if(!location)throw Error('Google devolvió una redirección sin destino.');
  url=new URL(location,url);
  if(url.protocol!=='https:'||url.username||url.password)throw Error('Redirección de Google no válida.');
  if(url.hostname==='accounts.google.com')throw Error('Google solicita iniciar sesión. La aplicación web debe permitir acceso a Cualquier persona.');
  if(url.hostname!=='script.googleusercontent.com')throw Error('Google devolvió una redirección inesperada: '+url.hostname+'.');
  if(r.status===307||r.status===308)throw Error('Google devolvió una redirección POST no admitida (HTTP '+r.status+').');
  // Never send the credential-bearing POST body to a redirect target.
  r=await fetch(url,{method:'GET',headers:{Accept:'application/json'},redirect:'manual'});
 }
 if(!r.ok)throw Error(connectionError(r.status));
 const raw=await r.text();let j;
 try{j=JSON.parse(raw)}catch{throw Error('Google no devolvió JSON. Revisá el acceso público y la versión de la aplicación web.')}
 if(!j||typeof j.ok!=='boolean')throw Error('La aplicación web no devolvió una respuesta válida. Revisá la versión de CineMATE Cuentas.');
 if(j.ok===false&&j.error==='No autorizado')throw Error('Las claves PROXY_SECRET y CINEMATE_ACCOUNTS_SECRET no coinciden.');
 return j;
}
export async function onRequestPost({request,env}){
 try{
 const origin=new URL(request.url).origin;
 if(request.headers.get('Origin')!==origin)return respond({ok:false,error:'Origen no permitido'},403);
 if(!env.CINEMATE_ACCOUNTS_URL||!env.CINEMATE_ACCOUNTS_SECRET)return respond({ok:false,error:'Cuentas todavía no habilitadas.'},503);
 const endpoint=new URL(env.CINEMATE_ACCOUNTS_URL);
 if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint.pathname))return respond({ok:false,error:'Configuración pendiente'},503);
 if(Number(request.headers.get('content-length')||0)>12000)return respond({ok:false,error:'Solicitud demasiado grande'},413);
 const raw=await request.text();if(raw.length>12000)return respond({ok:false,error:'Solicitud demasiado grande'},413);
 const input=JSON.parse(raw);
 if(!input||!ACTIONS.has(input.action))return respond({ok:false,error:'Acción inválida'},400);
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
 const body={...input,client,fresh,secret:env.CINEMATE_ACCOUNTS_SECRET,session};
 let result;try{result=await upstream(endpoint,body)}catch(e){return respond({ok:false,error:e.message||'No se pudo conectar con Google.'},502)}let cookie='';
 if(result.ok&&['login','register'].includes(input.action)&&result.session===fresh)cookie=COOKIE+'='+fresh+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000';
 if(input.action==='logout'&&result.ok)cookie=COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
 delete result.key;delete result.session;
 return respond(result,result.ok?200:400,cookie);
 }catch{return respond({ok:false,error:'No se pudo conectar con el servicio de cuentas.'},502)}
}
export async function onRequestGet({request,env}){
 if(new URL(request.url).searchParams.get('diagnostico')!=='1')return respond({ok:false,error:'Método no permitido'},405);
 try{
  if(!env.CINEMATE_ACCOUNTS_URL||!env.CINEMATE_ACCOUNTS_SECRET)return respond({ok:false,error:'Faltan las variables de cuentas en Cloudflare.'},503);
  const endpoint=new URL(env.CINEMATE_ACCOUNTS_URL);
  if(endpoint.origin!=='https://script.google.com'||!/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(endpoint.pathname))return respond({ok:false,error:'URL de Apps Script inválida.'},503);
  const j=await upstream(endpoint,{action:'health',client:'diagnostico',secret:env.CINEMATE_ACCOUNTS_SECRET});
  return j.ok&&j.ready?respond({ok:true,message:'Conexión con Apps Script y clave del proxy correctas.'}):respond({ok:false,error:j.error||'El servicio no está listo.'},502);
 }catch(e){return respond({ok:false,error:e.message||'Conexión fallida'},502)}
}
