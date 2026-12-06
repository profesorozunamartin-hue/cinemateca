import { BANK } from '../_data/film-bank.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
function reply(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export async function onRequestPost({request}){
 try{
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({ok:false,error:'Origen no permitido'},403);
 const len=Number(request.headers.get('content-length')||0);if(len>1400000)return reply({ok:false,error:'Solicitud demasiado grande'},413);
 const raw=await request.text();if(raw.length>1400000)return reply({ok:false,error:'Solicitud demasiado grande'},413);
 const data=JSON.parse(raw);if(typeof data.key!=='string'||data.key.length>100)return reply({ok:false,error:'Clave incorrecta'},401);
 const r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:raw,redirect:'follow'});
 if(!r.ok)return reply({ok:false,error:'Apps Script no disponible'},502);
 const result=await r.json();
 if(result.ok&&data.action==='list')result.pending=BANK;
 if(result.ok&&['save','delete'].includes(data.action)){
  try{await caches.default.delete(new Request(new URL('/api/catalog',request.url).href,{method:'GET'}))}catch{}
 }
 return reply(result,result.ok?200:400);
 }catch{return reply({ok:false,error:'No se pudo conectar con Apps Script. Revisá la implementación.'},502)}
}
export function onRequestGet(){return reply({ok:false,error:'Método no permitido'},405)}