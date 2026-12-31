import {appendTVChannels} from './_data/tv-argentina-extra.js';
import {decorate} from './_studio.js';
import {tvFilms} from './api/catalog.js';

const driveURL=/^(?:https?:)?\/\/(?:[\w-]+\.)?(?:drive\.google\.com|drive\.usercontent\.google\.com|docs\.google\.com|drive\.googleusercontent\.com)(?:[/:?#]|$)/i;
export function allowed(m){
 if(!m || m.driveLoop || m.driveId || /^(?:(?:google|g)[ _-]?)?drive$/i.test(String(m.provider||'').trim()))return false;
 for(const key of ['url','embed','video','src','link','playlist','hls','file']){
  if(typeof m[key]==='string'&&driveURL.test(m[key].trim()))return false;
 }
 return !(m.id==='366d68d0-f05a-439e-b14a-698282cc7229'&&m.provider==='tokyvideo');
}
export function external(c){
 return allowed(c)&&!c.central&&!c.linear&&!c.id.startsWith('cm-')&&!/^cinemate\b/i.test(c.name);
}
export function onTV(request){
 return /CineMATE-TV\//.test(request.headers.get('User-Agent')||'');
}

// Cache only JSON from the public source. Never share a session, cookie or an I/O stream.
const pending=new Map();
// One TV catalog per isolate, used only after an exact edge snapshot match.
// Never retain a request, an account or a response stream.
let recentFilms;
const builtMovies=new WeakMap();
async function cached(ctx,name,build,ttl=120){
 // Movie refreshes must not depend on a request that may have disconnected.
 // Share completed responses in the edge cache, never an unfinished movie fetch.
 const movie=name==='cards/peliculas'||name==='data/api/catalog';
 const key=new URL('/__tv_v2/'+name,ctx.request.url).href;
 let cache,hit;
 try{
  cache=await caches.open('cm-tv-only-v2');
  hit=await cache.match(key);
  if(hit?.ok&&Date.now()-Number(hit.headers.get('X-TV-Time'))<ttl*1000)return hit;
 }catch{}
 function refresh(){
  if(!movie&&pending.has(key))return pending.get(key);
  const task=(async()=>{
   const value=await build();
   if(movie){
    const list=name==='cards/peliculas'?value:value?.movies;
    if(!Array.isArray(list)||!list.length)throw Error('Empty TV movie catalog');
   }
   const text=JSON.stringify(value);
   const snapshot=name==='data/api/catalog'?crypto.randomUUID():'';
   if(cache){
    const copy=new Response(text,{headers:{'Cache-Control':'public,max-age=900','X-TV-Time':String(Date.now()),'Content-Type':'application/json'}});
    if(snapshot)copy.headers.set('X-TV-Snapshot',snapshot);
    try{await cache.put(key,copy)}catch{}
   }
   if(snapshot){
    const result=new Response(text,{headers:{'Content-Type':'application/json','X-TV-Snapshot':snapshot}});
    builtMovies.set(result,value.movies);
    return result
   }
   return text;
  })().finally(()=>{if(!movie)pending.delete(key)});
  if(!movie)pending.set(key,task);
  return task;
 }
 if(hit?.ok&&(!name.startsWith('data/')||onTV(ctx.request)&&new URL(ctx.request.url).pathname.startsWith('/pelicula/'))){
  ctx.waitUntil(refresh().catch(()=>{}));
  return hit;
 }
 try{
  const result=refresh();
  // Finish filling the cache even if the TV changes screens during the first load.
  if(movie&&cache)ctx.waitUntil(result.then(()=>{},()=>{}));
  if(name==='data/api/catalog')return await result;
  return new Response(await result,{headers:{'Content-Type':'application/json'}})
 }
 catch(error){if(hit?.ok)return hit;throw error}
}
export async function cards(ctx,name,build){
 // Only sanitized public rows get a longer browser lifetime. Never cache an account.
 const popular=['tv','peliculas','series'].includes(name);
 const response=await cached(ctx,'cards/'+name,build,popular?120:90);
 return new Response(response.body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':popular?'public,max-age=90':'public,max-age=30','X-Content-Type-Options':'nosniff'}});
}
async function catalogResponse(ctx){
 return cached(ctx,'data/api/catalog',async()=>({movies:await tvFilms(allowed,ctx.env)}),120)
}
export async function tvMovieRows(ctx){
 const response=await catalogResponse(ctx);
 const version=response.headers.get('X-TV-Snapshot');
 if(version&&recentFilms?.version===version){
  response.body?.cancel().catch(()=>{});
  return recentFilms.rows
 }
 const built=builtMovies.get(response);
 if(built)response.body?.cancel().catch(()=>{});
 const rows=built||(await response.json()).movies;
 if(!Array.isArray(rows)||!rows.length)throw Error('Empty TV movie catalog');
 if(version)recentFilms={version,rows};
 return rows
}
export async function tvData(ctx,path){
 const response=path==='api/catalog'?await catalogResponse(ctx):await cached(ctx,'data/'+path,async()=>{
  const r=await ctx.env.ASSETS.fetch(new Request(new URL('/'+path,ctx.request.url)));
  if(!r.ok)throw Error('asset');
  const source=await r.json();
  if(path==='tv-channels.json')source.channels=appendTVChannels(source.channels);
  const data=await decorate(ctx.env,path,source);
  if(path==='series-data.json'){
   data.series=data.series.filter(allowed).filter(s=>!s.episodes?.some(e=>!allowed(e)));
  }else if(path==='tv-channels.json')data.channels=data.channels.filter(external);
  else throw Error('unknown TV dataset');
  return data;
 },['tv-channels.json','series-data.json','api/catalog'].includes(path)?120:60);
 return new Response(response.body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
