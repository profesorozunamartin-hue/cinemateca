import {onRequestPost as accountRequest} from './accounts.js';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const error=(status,message)=>new Response(JSON.stringify({error:message}),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
export async function onRequestGet({request,env}){
 try{
  if(!env.RETRO_BUCKET||!env.RETRO_OWNER_USERNAME)return error(503,'Colección privada pendiente de configuración.');
  const url=new URL(request.url);
  const req=new Request(new URL('/api/accounts',url),{method:'POST',headers:{'Content-Type':'application/json','Origin':url.origin,'Cookie':request.headers.get('Cookie')||'','CF-Connecting-IP':request.headers.get('CF-Connecting-IP')||'unknown'},body:JSON.stringify({action:'me'})});
  const result=await accountRequest({request:req,env});
  const account=await result.json();
  if(!account.ok||!account.user||String(account.user.username).toLowerCase()!==String(env.RETRO_OWNER_USERNAME).trim().toLowerCase())return error(403,'Iniciá sesión con la cuenta autorizada para la colección privada.');
  const key=url.searchParams.get('rom');
  if(key===null){
   const object=await env.RETRO_BUCKET.get('catalog/games.json');
   if(!object)return error(404,'El catálogo todavía no está disponible.');
   const data=await object.json();
   const games=(data.games||[]).filter(g=>typeof g.key==='string'&&/^roms\/(nes\/[a-f0-9]{64}\.nes|snes\/[a-f0-9]{64}\.(?:sfc|smc))$/.test(g.key)).map(g=>({id:g.id,title:g.title,core:g.core,system:g.core==='nes'?'Nintendo NES':'Super Nintendo',genre:'Retro',url:'/api/retro?rom='+encodeURIComponent(g.key)}));
   return new Response(JSON.stringify({games}),{headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
  }
  if(!/^roms\/(nes\/[a-f0-9]{64}\.nes|snes\/[a-f0-9]{64}\.(?:sfc|smc))$/.test(key))return error(400,'Juego inválido.');
  const object=await env.RETRO_BUCKET.get(key);
  if(!object)return error(404,'Juego no encontrado.');
  return new Response(object.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Length':String(object.size)}});
 }catch{return error(502,'No se pudo consultar la colección privada.')}
}
