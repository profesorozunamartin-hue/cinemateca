import {mergeEditorialFilms} from '../_data/editorial-films.js';
import { applyReferencePhotos } from '../_data/actor-references.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
const FRESH_TTL=60,RETAIN_TTL=900;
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
async function publicResponse(stored,state){const data=await stored.json();const response=new Response(JSON.stringify({...data,movies:classifyClassicFilms(applyReferencePhotos(mergeEditorialFilms(data.movies)))}),stored);response.headers.delete('Content-Length');response.headers.set('Cache-Control','private, max-age='+Math.max(0,Math.min(15,FRESH_TTL-ageOf(stored))));response.headers.set('X-CineMATE-Cache',state);return response}
async function upstream(){
 const started=Date.now();
 try{
  const r=await fetch(ENDPOINT,{redirect:'follow',headers:{Accept:'application/json'}});
  if(!r.ok)return reply({error:'Apps Script respondió HTTP '+r.status},502);
  const data=await r.json();if(!Array.isArray(data.movies))return reply({error:'Apps Script no devolvió un catálogo válido'},502);
  const response=reply({movies:applyReferencePhotos(data.movies)});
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
async function revalidate(cache,key){
 try{
  const current=await cache.match(key);
  if(!current||ageOf(current)<FRESH_TTL)return;
  const stamp=current.headers.get('X-CineMATE-Cached-At');
  const response=await upstream();if(!response.ok)return;
  // Avoid restoring an entry invalidated by an administrative save/delete.
  const latest=await cache.match(key);
  if(latest&&latest.headers.get('X-CineMATE-Cached-At')===stamp)await store(cache,key,response);
 }catch{}
}
export async function onRequestGet(context){
 const {request}=context;
 const key=new Request(new URL('/api/catalog',request.url).href,{method:'GET'});
 let cache;
 try{
  cache=caches.default;const hit=await cache.match(key);
  if(hit&&ageOf(hit)<RETAIN_TTL){
   if(ageOf(hit)<FRESH_TTL)return publicResponse(hit,'HIT');
   context.waitUntil(revalidate(cache,key));
   return publicResponse(hit,'STALE');
  }
 }catch{}
 const response=await upstream();if(!response.ok)return response;
 if(cache)context.waitUntil(store(cache,key,response));
 return publicResponse(response,'MISS');
}
