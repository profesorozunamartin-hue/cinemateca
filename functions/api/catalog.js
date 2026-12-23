import { mergeOkFilms } from '../_data/ok-films-20261223.js';
import {mergeEditorialFilms} from '../_data/editorial-films.js';
import { applyReferencePhotos } from '../_data/actor-references.js';
import {readCorrections,applyCorrections} from '../_catalog-corrections.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
const FRESH_TTL=60,RETAIN_TTL=900;
const BASE_VERSION='3';
export const catalogCacheKey=url=>new Request(new URL('/__cm-catalog-base-v3',url).href,{method:'GET'});
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
function ageOf(response){const stamp=Number(response.headers.get('X-CineMATE-Cached-At'));return stamp>0?Math.max(0,Math.floor((Date.now()-stamp)/1000)):RETAIN_TTL}
// Editorial collection: films released through 1999; explicit classic tags are kept at any date.
// Classification is additive and covers both administrative and repository-managed films.
function classifyClassicFilms(movies){
 return movies.map(m=>{
  const year=String(m.year??'').trim();
  const tags=String(m.genre||'').split(/[,;|·/]+/).map(t=>t.trim()).filter(Boolean);
  const isClassic=t=>/^(cine )?clasic[oa]s?$/.test(t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim());
  const hasClassic=tags.some(isClassic);
  const historical=/^\d{4}$/.test(year)&&Number(year)>=1888&&Number(year)<=1999;
  if(!historical&&!hasClassic)return m;
  if(hasClassic&&tags.filter(isClassic).length===1&&tags.includes('Cine clásico'))return m;
  return {...m,genre:[...tags.filter(t=>!isClassic(t)),'Cine clásico'].join(', ')};
 });
}

// Cache the final public representation separately from the raw source snapshot.
// Preserve country-specific snapshot identifiers.
// Admin invalidation of the raw snapshot automatically makes old prepared keys unreachable.
const PREPARED_TTL=30;
export function prepareBase(movies){return classifyClassicFilms(applyReferencePhotos(mergeOkFilms(mergeEditorialFilms(movies))))}
function publicHeaders(response,stored,state,prepared){
 const headers=new Headers(response.headers);
 headers.delete('Content-Length');
 headers.delete('X-CineMATE-Base-Version');
 headers.set('Cache-Control','private, max-age='+Math.max(0,Math.min(15,FRESH_TTL-ageOf(stored))));
 headers.set('X-CineMATE-Cache',state);
 headers.set('X-CineMATE-Prepared',prepared);
 return headers;
}
async function publicResponse(stored,state,context){
 const stamp=stored.headers.get('X-CineMATE-Cached-At');
 const country=/^[A-Z]{2}$/.test(context.request.cf?.country||'')?context.request.cf.country:'AR';
 let cache,key;
 try{
  if(stamp&&Number(stamp)>0){
   cache=caches.default;
   key=new Request(new URL('/__cm-prepared-catalog-v5/'+stamp+'/'+country,context.request.url).href);
   const hit=await cache.match(key);
   if(hit&&hit.ok)return new Response(hit.body,{status:hit.status,headers:publicHeaders(hit,stored,state,'HIT')});
  }
 }catch{}
 const data=await stored.json();
 const merged=stored.headers.get('X-CineMATE-Base-Version')===BASE_VERSION?data.movies:applyCorrections(prepareBase(data.movies),(await readCorrections(context.env)).db);
 // Keep the editorial record private until the TokyVideo source is replaced.
 const visible=merged.filter(m=>!(m.id==='366d68d0-f05a-439e-b14a-698282cc7229'&&m.provider==='tokyvideo'));

 const headers=publicHeaders(stored,stored,state,'MISS');
 headers.set('X-CineMATE-YouTube-Audit','disabled');
 headers.set('X-CineMATE-YouTube-Hidden','0');
 if(stamp&&Number(stamp)>0)headers.set('X-CineMATE-Catalog-Version',[stamp,country,'not-needed',0].join('.'));
 const response=new Response(JSON.stringify({...data,movies:visible}),{status:200,headers});
 if(cache&&key){
  try{
   const copy=response.clone();
   copy.headers.set('Cache-Control','public, max-age='+PREPARED_TTL);
   context.waitUntil(cache.put(key,copy).catch(()=>{}));
  }catch{}
 }
 return response;
}
// The TV feed has a separate cache. Resolve source replacements before applying the existing TV exclusions.
export async function tvFilms(allowed,env){
 const result=await upstream(env,allowed);
 if(!Array.isArray(result))throw Error('TV catalog unavailable');
 return result;
}
async function upstream(env,tvFilter){
 const started=Date.now();
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  let r,data;
  try{r=await fetch(ENDPOINT,{redirect:'follow',headers:{Accept:'application/json'},signal:controller.signal});if(r.ok)data=await r.json()}finally{clearTimeout(timer)}
  if(!r.ok)return reply({error:'Apps Script respondió HTTP '+r.status},502);
  if(!Array.isArray(data?.movies))return reply({error:'Apps Script no devolvió un catálogo válido'},502);
  const movies=applyCorrections(prepareBase(data.movies),(await readCorrections(env)).db);
  if(tvFilter)return movies.filter(tvFilter);
  // Normalize and enrich once, when the source snapshot is refreshed, not on each read.
  const response=reply({movies});
  response.headers.set('X-CineMATE-Base-Version',BASE_VERSION);
  response.headers.set('X-CineMATE-Cached-At',String(Date.now()));
  response.headers.set('Server-Timing','apps-script;dur='+(Date.now()-started));
  return response;
 }catch{return reply({error:'No se pudo obtener el catálogo de Apps Script'},502)}
}
async function store(cache,key,response){
 if(!cache||!response.ok)return;
 const stored=response.clone();stored.headers.set('Cache-Control','public, max-age='+RETAIN_TTL);
 try{await cache.put(key,stored)}catch{}
}
async function revalidate(cache,key,env){
 try{
  const current=await cache.match(key);
  if(!current||ageOf(current)<FRESH_TTL)return;
  const stamp=current.headers.get('X-CineMATE-Cached-At');
  const response=await upstream(env);if(!response.ok)return;
  // Avoid restoring an entry invalidated by an administrative save/delete.
  const latest=await cache.match(key);
  if(latest&&latest.headers.get('X-CineMATE-Cached-At')===stamp)await store(cache,key,response);
 }catch{}
}
export async function onRequestGet(context){
 const {request,env}=context;
 const key=catalogCacheKey(request.url);
 let cache;
 try{
  cache=caches.default;const hit=await cache.match(key);
  if(hit&&ageOf(hit)<RETAIN_TTL){
   if(ageOf(hit)<FRESH_TTL)return publicResponse(hit,'HIT',context);
   context.waitUntil(revalidate(cache,key,env));
   return publicResponse(hit,'STALE',context);
  }
 }catch{}
 const response=await upstream(env);if(!response.ok)return response;
 if(cache)context.waitUntil(store(cache,key,response));
 return publicResponse(response,'MISS',context);
}
