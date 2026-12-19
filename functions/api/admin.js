import {isDistributor,manageDistributor,distributorCredential} from '../_distributor.js';
import {accessPanel} from '../_access.js';
import { applyReferencePhotos } from '../_data/actor-references.js';
import { BANK } from '../_data/film-bank.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
function reply(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export async function onRequestPost({request,env}){
 try{
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({ok:false,error:'Origen no permitido'},403);
 const len=Number(request.headers.get('content-length')||0);if(len>1400000)return reply({ok:false,error:'Solicitud demasiado grande'},413);
 const raw=await request.text();if(raw.length>1400000)return reply({ok:false,error:'Solicitud demasiado grande'},413);
 const data=JSON.parse(raw);if(typeof data.key!=='string'||data.key.length>100)return reply({ok:false,error:'Clave incorrecta'},401);
 if(isDistributor(data.key)){
  const owner=await distributorCredential(env,data.key);
  if(!['list','access'].includes(data.action)||!owner)
   return reply({ok:false,error:'Clave inválida o acción no permitida.'},403);
  if(data.action==='list')return reply({ok:true,role:'distributor'});
  return accessPanel(env,data,reply,owner);
 }
 if(!['distributor','access','list','discover','save','delete','tmdbPreview','actorPhoto'].includes(data.action))return reply({ok:false,error:'Acción inválida'},400);
 const forward=async payload=>{
  const r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'follow'});
  if(!r.ok)throw Error('Apps Script no disponible');
  return r.json();
 };
 if(data.action==='access'||data.action==='distributor'){
  if(!data.key.trim())return reply({ok:false,error:'Iniciá sesión en Administración.'},401);
  // Verify the same administrator credential on every request. Never relay
  // access records or requested changes to the catalog's Apps Script.
  const auth=await forward({action:'list',key:data.key});
  if(auth?.ok!==true||!Array.isArray(auth.movies))return reply({ok:false,error:'La sesión administrativa no es válida.'},403);
  if(data.action==='distributor')return manageDistributor(env,data,reply);
  return accessPanel(env,data,reply);
 }
 let result=await forward(data);
 if(result.ok&&data.action==='list'){
  // Only an authenticated list can initialize the existing script. The token
  // stays between Cloudflare and Apps Script and never appears in the response.
  const token=String(env.TMDB_READ_TOKEN||env.TMDB_ACCESS_TOKEN||'').trim();
  if(token&&result.tmdbAutomation&&(!result.tmdbAutomation.configured||!result.tmdbAutomation.seeded)){
   try{
    const configured=await forward({action:'tmdbBootstrap',key:data.key,token,bank:BANK});
    if(configured.ok)result=configured;
   }catch{/* Preserve admin access even when initialization needs attention. */}
  }
  result.movies=applyReferencePhotos(result.movies);
  const persisted=new Map((Array.isArray(result.pending)?result.pending:[]).map(m=>[m.bankId,m]));
  result.pending=[...BANK.map(m=>persisted.get(m.bankId)||m),...[...persisted.values()].filter(m=>!BANK.some(b=>b.bankId===m.bankId))];
  result.tmdbAutomation=result.tmdbAutomation||{configured:false,active:false,upgradeRequired:true};
 }
 if(result.ok&&['save','delete','actorPhoto'].includes(data.action)){
  try{await caches.default.delete(new Request(new URL('/api/catalog',request.url).href,{method:'GET'}))}catch{}
 }
 return reply(result,result.ok?200:400);
 }catch{return reply({ok:false,error:'No se pudo conectar con Apps Script. Revisá la implementación.'},502)}
}
export function onRequestGet(){return reply({ok:false,error:'Método no permitido'},405)}