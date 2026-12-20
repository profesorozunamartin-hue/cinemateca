import {authenticateEntry,entryEnabled} from './_entry.js';
export async function onRequest(context){
 const {request,env,next}=context,url=new URL(request.url),path=url.pathname;
 if(path==='/api/sala'&&request.method==='GET')return next();
 if(!entryEnabled(env,request.url))return next();
 // Administration has its own independent credentials; keep public art endpoints available to it.
 if(path==='/descargas/cinemate-tv.apk')return next();
 if(/^\/api\/(?:accounts|admin|poster|backdrop)(?:\/|$)/.test(path)||/^\/(?:admin|ingreso)(?:\.html|\/|$)/.test(path)||path==='/creditos.html'||path==='/creditos')return next();
 const gate=await authenticateEntry(env,request);
 if(!gate.ok){
  if(path.startsWith('/api/')||/\.(?:json|js)$/i.test(path))return new Response(JSON.stringify({ok:false,error:'Ingresá a CineMATE.'}),{status:401,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
  const dest=new URL('/ingreso.html',url.origin);dest.searchParams.set('next',path+url.search);
  return new Response(null,{status:302,headers:{Location:dest.href,'Cache-Control':'no-store'}});
 }
 const response=await next(),out=new Response(response.body,response);
 out.headers.set('Cache-Control','private, no-store');
 if(gate.cookie)out.headers.append('Set-Cookie',gate.cookie);
 return out;
}
