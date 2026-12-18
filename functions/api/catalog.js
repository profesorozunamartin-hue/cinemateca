import {mergeEditorialFilms} from '../_data/editorial-films.js';
import { applyReferencePhotos } from '../_data/actor-references.js';
const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
const FRESH_TTL=60,RETAIN_TTL=900;
const BASE_VERSION='1';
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

 // YouTube playback eligibility: only remove films when the official API confirms a restriction.
 // Set YOUTUBE_API_KEY as an encrypted Cloudflare Pages runtime secret, never in client code.
const YT_AUDIT_FRESH=6*60*60*1000,YT_AUDIT_RETAIN=7*24*60*60;
const ytId=m=>{
 if(m?.provider!=='youtube')return '';
 try{const u=new URL(m.url);const id=u.hostname==='youtu.be'?u.pathname.slice(1):['www.youtube.com','youtube.com'].includes(u.hostname)?(u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})\/?$/)?.[1]):null;
 return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:''}catch{return ''}
};
function ytBlocked(item,country){
 if(!item||item.blocked)return true;
 const region=item.region;
 return Boolean(region&&(Array.isArray(region.allowed)&&!region.allowed.includes(country)||Array.isArray(region.blocked)&&region.blocked.includes(country)));
}
async function fetchYouTubeAudit(ids,apiKey){
 const groups=[];for(let i=0;i<ids.length;i+=50)groups.push(ids.slice(i,i+50));
 const checks={};
 // Limit concurrency and stop rather than treating API failures as deleted films.
 for(let i=0;i<groups.length;i+=4){
  const results=await Promise.all(groups.slice(i,i+4).map(async group=>{
   const url=new URL('https://www.googleapis.com/youtube/v3/videos');
   url.search=new URLSearchParams({part:'status,contentDetails,snippet',id:group.join(','),fields:'items(id,status(embeddable,privacyStatus,uploadStatus),contentDetails(contentRating(ytRating),regionRestriction),snippet(defaultAudioLanguage))',key:apiKey}).toString();
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3500);
   try{
    const response=await fetch(url,{signal:controller.signal,headers:{Accept:'application/json'}});
    if(!response.ok)throw new Error('YouTube audit unavailable');
    const data=await response.json();
    if(!Array.isArray(data.items))throw new Error('Invalid YouTube audit');
    const items=new Map(data.items.map(v=>[v.id,v]));
    return group.map(id=>{
     const item=items.get(id);
     if(!item)return [id,{blocked:true}];
     const status=item.status||{},details=item.contentDetails||{};
     if(typeof status.embeddable!=='boolean'||!status.privacyStatus)throw new Error('Incomplete YouTube audit');
     return [id,{blocked:status.embeddable===false||status.privacyStatus==='private'||['deleted','failed','rejected'].includes(status.uploadStatus)||details.contentRating?.ytRating==='ytAgeRestricted',region:details.regionRestriction||null,defaultAudioLanguage:item.snippet?.defaultAudioLanguage||null}];
    });
   }finally{clearTimeout(timer)}
  }));
  for(const result of results)for(const [id,check] of result)checks[id]=check;
 }
 return {checkedAt:Date.now(),checks};
}
async function filterYouTubeMovies(movies,context){
 const ids=[...new Set(movies.map(ytId).filter(Boolean))].sort();
 if(!ids.length)return {movies,status:'not-needed',hidden:0};
 const apiKey=String(context.env?.YOUTUBE_API_KEY||'').trim();
 const country=/^[A-Z]{2}$/.test(context.request.cf?.country||'')?context.request.cf.country:'AR';
 // A complete cached check is keyed by catalog video IDs, not by a visitor's data.
 let cache,key,saved;
 try{
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ids.join(',')));
  const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  key=new Request(new URL('/__cm-youtube-audit-v2/'+hash,context.request.url).href);
  cache=caches.default;
  const hit=await cache.match(key);
  if(hit){const data=await hit.json();if(data&&Number.isFinite(data.checkedAt)&&ids.every(id=>Object.hasOwn(data.checks||{},id)))saved=data}
 }catch{}
 const apply=(audit,status)=>{
  if(!audit)return {movies,status,hidden:0};
  const filtered=movies.filter(m=>{const id=ytId(m);return !id||!ytBlocked(audit.checks[id],country)});
  return {movies:filtered.map(m=>{const language=audit.checks[ytId(m)]?.defaultAudioLanguage;return language?{...m,defaultAudioLanguage:language}:m}),status,hidden:movies.length-filtered.length,checkedAt:audit.checkedAt};
 };
 if(saved&&Date.now()-saved.checkedAt<YT_AUDIT_FRESH)return apply(saved,'verified');
 if(!apiKey)return apply(saved,saved?'stale':'unconfigured');
 // Large catalogs advance in bounded batches across visits. Unknown IDs stay visible.
 if(ids.length>2000){
  if(!cache||!key)return apply(saved,saved?'stale':'capacity-limit');
  const cursorKey=new Request(key.url+'-progress');
  const advance=async()=>{
   const previous=await cache.match(cursorKey);
   const progress=previous?await previous.json():null;
   const start=Number.isInteger(progress?.next)&&progress.next>0&&progress.next<ids.length?progress.next:0;
   const end=Math.min(start+1800,ids.length);
   const part=await fetchYouTubeAudit(ids.slice(start,end),apiKey);
   const checks={...(start?progress.checks:{}),...part.checks};
   const complete=end===ids.length&&ids.every(id=>Object.hasOwn(checks,id));
   const result={checkedAt:part.checkedAt,checks,next:end};
   await cache.put(complete?key:cursorKey,new Response(JSON.stringify(result),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+YT_AUDIT_RETAIN}}));
   if(complete)await cache.delete(cursorKey);
   return {result,complete};
  };
  const job=advance().catch(()=>null);
  context.waitUntil(job);
  if(saved)return apply(saved,'stale');
  let timer;
  try{
   const step=await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500)})]);
   if(!step)return apply(null,'pending');
   if(step.complete)return apply(step.result,'verified');
   const moviesChecked=movies.filter(m=>{const id=ytId(m);return !id||!step.result.checks[id]||!ytBlocked(step.result.checks[id],country)});
   return {movies:moviesChecked,status:'pending',hidden:movies.length-moviesChecked.length};
  }finally{clearTimeout(timer)}
 }
 const refresh=async()=>{
  const audit=await fetchYouTubeAudit(ids,apiKey);
  if(cache&&key)try{await cache.put(key,new Response(JSON.stringify(audit),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+YT_AUDIT_RETAIN}}))}catch{}
  return audit;
 };
 if(saved){context.waitUntil(refresh().catch(()=>{}));return apply(saved,'stale')}
 // Give the first visitor a verified catalog when the audit completes promptly.
 // On a slow or failed API keep serving the catalog and let the same job finish.
 const job=refresh().catch(()=>null);
 context.waitUntil(job);
 let timer;
 try{
  const first=await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2500)})]);
  return first?apply(first,'verified'):apply(null,'pending');
 }finally{clearTimeout(timer)}
}

// Cache the final public representation separately from the raw source snapshot.
// Key by snapshot and viewer country because YouTube availability is regional.
// Admin invalidation of the raw snapshot automatically makes old prepared keys unreachable.
const PREPARED_TTL=30;
function prepareBase(movies){return classifyClassicFilms(applyReferencePhotos(mergeEditorialFilms(movies)))}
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
 const configured=String(context.env?.YOUTUBE_API_KEY||'').trim()?'configured':'unconfigured';
 let cache,key;
 try{
  if(stamp&&Number(stamp)>0){
   cache=caches.default;
   key=new Request(new URL('/__cm-prepared-catalog-v2/'+stamp+'/'+country+'/'+configured,context.request.url).href);
   const hit=await cache.match(key);
   if(hit&&hit.ok)return new Response(hit.body,{status:hit.status,headers:publicHeaders(hit,stored,state,'HIT')});
  }
 }catch{}
 const data=await stored.json();
 const merged=stored.headers.get('X-CineMATE-Base-Version')===BASE_VERSION?data.movies:prepareBase(data.movies);
 // Keep the editorial record private until the TokyVideo source is replaced.
 const visible=merged.filter(m=>!(m.id==='366d68d0-f05a-439e-b14a-698282cc7229'&&m.provider==='tokyvideo'));
 const audit=await filterYouTubeMovies(visible,context);
 const headers=publicHeaders(stored,stored,state,'MISS');
 headers.set('X-CineMATE-YouTube-Audit',audit.status);
 headers.set('X-CineMATE-YouTube-Hidden',String(audit.hidden));
 if(stamp&&Number(stamp)>0&&['verified','not-needed','unconfigured'].includes(audit.status))headers.set('X-CineMATE-Catalog-Version',[stamp,country,audit.status,audit.checkedAt||0].join('.'));
 const response=new Response(JSON.stringify({...data,movies:audit.movies}),{status:200,headers});
 // Do not cache transient audit failures or stale checks; allow normal refresh/recovery.
 if(cache&&key&&['verified','not-needed','unconfigured'].includes(audit.status)){
  try{
   const copy=response.clone();
   copy.headers.set('Cache-Control','public, max-age='+PREPARED_TTL);
   context.waitUntil(cache.put(key,copy).catch(()=>{}));
  }catch{}
 }
 return response;
}
async function upstream(){
 const started=Date.now();
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  let r,data;
  try{r=await fetch(ENDPOINT,{redirect:'follow',headers:{Accept:'application/json'},signal:controller.signal});if(r.ok)data=await r.json()}finally{clearTimeout(timer)}
  if(!r.ok)return reply({error:'Apps Script respondió HTTP '+r.status},502);
  if(!Array.isArray(data?.movies))return reply({error:'Apps Script no devolvió un catálogo válido'},502);
  // Normalize and enrich once, when the source snapshot is refreshed, not on each read.
  const response=reply({movies:prepareBase(data.movies)});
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
   if(ageOf(hit)<FRESH_TTL)return publicResponse(hit,'HIT',context);
   context.waitUntil(revalidate(cache,key));
   return publicResponse(hit,'STALE',context);
  }
 }catch{}
 const response=await upstream();if(!response.ok)return response;
 if(cache)context.waitUntil(store(cache,key,response));
 return publicResponse(response,'MISS',context);
}
