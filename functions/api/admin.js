import {studio,live,mergeRows} from '../_studio.js';
import {guard} from '../_traffic.js';
import {isDistributor,manageDistributor,distributorCredential} from '../_distributor.js';
import {accessPanel} from '../_access.js';
import { applyReferencePhotos } from '../_data/actor-references.js';
import { BANK } from '../_data/film-bank.js';
import {prepareBase,catalogCacheKey} from './catalog.js';
import {readCorrections,applyCorrections,saveCorrection,normalizeSource} from '../_catalog-corrections.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
function reply(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
// Use the same editorial merge as web and TV. Drafts/expired native rows remain editable separately.
export function adminBase(rows){return prepareBase(rows.filter(m=>m.published===true&&(!m.expiresAt||Date.parse(m.expiresAt)>Date.now())));}
function manager(rows,db){
 const native=new Map(rows.map(m=>[String(m.id),m])),edited=new Set((db?.records||[]).map(r=>r.id));
 // Existing Apps Script films keep their existing save path. Only repository additions,
 // effective source replacements and already-corrected records use the overlay.
 return m=>{const raw=native.get(String(m.id));return !raw||edited.has(String(m.id))||m.provider!==raw.provider||m.url!==raw.url};
}
export function adminMovies(rows,db){
 const base=adminBase(rows),ids=new Set(base.map(m=>String(m.id))),managed=manager(rows,db);
 const merged=applyCorrections(base,db,{admin:true}).map(m=>({...m,catalogManaged:managed(m)}));
 return [...merged,...applyReferencePhotos(rows.filter(m=>!ids.has(String(m.id))))];
}
async function invalidate(request){
 try{await caches.default.delete(catalogCacheKey(request.url));await caches.default.delete(new Request(new URL('/api/catalog',request.url).href))}catch{}
 try{const cache=await caches.open('cm-tv-only-v2');await Promise.all(['cards/peliculas','data/api/catalog'].map(path=>cache.delete(new URL('/__tv_v2/'+path,request.url).href)))}catch{}
}
export async function onRequestPost(context){
 const {request}=context;
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({ok:false,error:'Origen no permitido'},403);
 return guard(request,'admin',()=>adminRequest(context));
}
// Short-lived proof for read-only panel requests. Bound to this origin and
// the submitted credential. No catalog, password or user records are cached.
async function readProof(env,request,key,token){
 const secret=env.CINEMATE_ACCOUNTS_SECRET;
 if(!secret)return null;
 try{
  const enc=new TextEncoder(),now=Date.now(),ttl=600000;
  const signing=token===undefined;
  if(!signing&&(typeof token!=='string'||!/^\d{13}\.[A-Za-z0-9+/]{43}=$/.test(token)))return false;
  const expires=signing?now+ttl:Number(token.slice(0,13));
  if(expires<=now||expires>now+ttl)return false;
  const material=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const payload=enc.encode(JSON.stringify(['cinemate-admin-read-v1',new URL(request.url).origin,expires,key]));
  if(!signing)return await crypto.subtle.verify('HMAC',material,Uint8Array.from(atob(token.slice(14)),c=>c.charCodeAt(0)),payload);
  const mac=await crypto.subtle.sign('HMAC',material,payload);
  return expires+'.'+btoa(String.fromCharCode(...new Uint8Array(mac)));
 }catch{return null}
}
async function adminRequest({request,env}){
 try{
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
 if(!['studio','distributor','access','list','discover','save','delete','tmdbPreview','actorPhoto'].includes(data.action))return reply({ok:false,error:'Acción inválida'},400);
 const forward=async payload=>{
  const r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'follow'});
  if(!r.ok)throw Error('Apps Script no disponible');
  return r.json();
 };
 if(data.action==='list'&&data.sessionOnly===true){
  if(!data.key.trim())return reply({ok:false,error:'Clave incorrecta'},401);
  const auth=await forward({action:'list',key:data.key});
  if(auth?.ok!==true||!Array.isArray(auth.movies))return reply({ok:false,error:auth?.error||'No se pudo validar la sesión.'},403);
  const response=reply({ok:true,role:'admin'});
  const proof=await readProof(env,request,data.key);
  if(proof)response.headers.set('X-Admin-Read',proof);
  return response;
 }
 if(data.action==='studio'||data.action==='access'||data.action==='distributor'){
  if(!data.key.trim())return reply({ok:false,error:'Iniciá sesión en Administración.'},401);
  const reading=data.op==='list'&&['studio','access'].includes(data.action);
  const verified=reading&&await readProof(env,request,data.key,request.headers.get('X-Admin-Read'));
  let renewed;
  if(!verified){
   const auth=await forward({action:'list',key:data.key});
   if(auth?.ok!==true||!Array.isArray(auth.movies))return reply({ok:false,error:'La sesión administrativa no es válida.'},403);
   if(reading)renewed=await readProof(env,request,data.key);
  }
  function finish(response){
   if(renewed&&response.ok)response.headers.set('X-Admin-Read',renewed);
   return response;
  }
  if(data.action==='studio'){
   const result=await studio(env,request,data,reply);
   if(data.section==='peliculas'&&['save','restore'].includes(data.op))await invalidate(request);
   return finish(result);
  }
  if(data.action==='distributor')return manageDistributor(env,data,reply);
  return finish(await accessPanel(env,data,reply));
 }
 let result;
 if(data.action==='save'||data.action==='delete'){
  const auth=await forward({action:'list',key:data.key});
  if(auth?.ok!==true||!Array.isArray(auth.movies))return reply({ok:false,error:'La sesión administrativa no es válida.'},403);
  const base=adminBase(auth.movies),{db}=await readCorrections(env),id=String(data.action==='save'?data.movie?.id||'':data.id||'');
  const current=base.find(m=>String(m.id)===id);
  if(current&&manager(auth.movies,db)(current)){
   let input=data.movie;
   if(data.action==='save'&&typeof input?.url==='string'&&!normalizeSource(input.url)&&/^https:\/\/(?:www\.)?tokyvideo\.com\/(?:[a-z]{2}\/)?video\//i.test(input.url)){
    const resolved=await forward({action:'discover',key:data.key,url:input.url});
    if(!resolved.ok)return reply(resolved,400);input={...input,url:resolved.movie.url};
   }
   result=await saveCorrection(env,{id,revision:data.revision,input,posterData:data.action==='save'?data.posterData:undefined,base,otherRows:auth.movies,del:data.action==='delete'});
  }else{
   // Keep the existing Apps Script flow for new films and native drafts.
   const source=data.action==='save'&&normalizeSource(data.movie?.url);
   if(source&&adminMovies(auth.movies,db).some(m=>String(m.id)!==id&&normalizeSource(m.url)?.url===source.url))return reply({ok:false,error:'Este enlace ya está en el catálogo. Editá la ficha existente.'},400);
   result=await forward(data);
  }
 }else result=await forward(data);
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
  const raw=result.movies,{db,available}=await readCorrections(env);
  result.actorMovies=applyReferencePhotos(raw).map(({id,title,year,published,expiresAt,cast})=>({id,title,year,published,expiresAt,cast}));
  result.movies=adminMovies(raw,db);
  const edits=await live(env,'peliculas');
  if(data.clientEdits===true)result.movieEdits=edits;
  else if(edits.length)result.movies=mergeRows(result.movies,edits,'peliculas',false);
  result.catalogEditsAvailable=available;
  const persisted=new Map((Array.isArray(result.pending)?result.pending:[]).map(m=>[m.bankId,m]));
  const bankIds=new Set(BANK.map(b=>b.bankId));
  result.pending=[...BANK.map(m=>persisted.get(m.bankId)||m),...[...persisted.values()].filter(m=>!bankIds.has(m.bankId))];
  result.tmdbAutomation=result.tmdbAutomation||{configured:false,active:false,upgradeRequired:true};
 }
 if(result.ok&&['save','delete','actorPhoto'].includes(data.action)){
  await invalidate(request);
 }
 return reply(result,result.ok?200:400);
 }catch(error){return reply({ok:false,error:error?.status?error.message:'No se pudo actualizar el catálogo. Revisá la conexión.'},error?.status||502)}
}
export function onRequestGet(){return reply({ok:false,error:'Método no permitido'},405)}