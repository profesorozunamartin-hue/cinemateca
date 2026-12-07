const ACTIONS=new Set(['health','salt','register','verify','login','recover','reset','report','me','logout','library','save','select','adminList','adminCreate','adminReport','adminState','adminReset']);
const COOKIE='__Host-cinemate_session';
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
function respond(data,status=200,cookie=''){
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
 if(cookie)headers['Set-Cookie']=cookie;
 return new Response(JSON.stringify(data),{status,headers});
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
 const session=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
 if(input.action==='me'&&!session)return respond({ok:true,user:null,library:[]});
 // Do not forward an IP address or accept a client-supplied session or token.
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.CINEMATE_ACCOUNTS_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const client=hex(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(request.headers.get('CF-Connecting-IP')||'unknown'))));
 const fresh=hex(crypto.getRandomValues(new Uint8Array(32)));
 const body={...input,client,fresh,secret:env.CINEMATE_ACCOUNTS_SECRET,session};
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'follow'});
 if(!r.ok)return respond({ok:false,error:'Servicio no disponible'},502);
 const result=await r.json();let cookie='';
 if(result.ok&&input.action==='login'&&result.session===fresh)cookie=COOKIE+'='+fresh+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000';
 if(input.action==='logout'&&result.ok)cookie=COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
 delete result.session;
 return respond(result,result.ok?200:400,cookie);
 }catch{return respond({ok:false,error:'No se pudo conectar con el servicio de cuentas.'},502)}
}
export function onRequestGet(){return respond({ok:false,error:'Método no permitido'},405)}
