// Public, read-only series enrichment using the same TMDB credentials as films.
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const countries={Argentina:'AR',Chile:'CL','España':'ES',Colombia:'CO'};
function reply(data,age=0,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':age?'public, max-age='+age:'no-store','X-Content-Type-Options':'nosniff'}})}
function baseTitle(s){return String(s||'').replace(/\s*[.(-]?\s*temporada\s+\d+\)?\s*$/i,'').replace(/\s*[-–]\s*T\d+(?:\s*\(\d{4}\))?$/i,'').replace(/\s*\((?:primera|segunda|tercera)\s+temporada\)$/i,'').replace(/\s*\(\d{4}\)$/,'').trim()}
async function tmdb(path,params,token){const url=new URL('https://api.themoviedb.org/3/'+path);for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);const res=await fetch(url,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(6500)});if(!res.ok)throw Error('TMDB '+res.status);return res.json()}
function concise(s){const text=String(s||'').replace(/\s+/g,' ').trim();if(text.length<=450)return text;const part=text.slice(0,450),end=Math.max(part.lastIndexOf('. '),part.lastIndexOf('! '),part.lastIndexOf('? '));return end>120?part.slice(0,end+1):part.slice(0,part.lastIndexOf(' '))+'…'}
export async function onRequestGet(context){
 const {request,env}=context,slug=new URL(request.url).searchParams.get('id')||'';
 if(!/^[a-z0-9-]{1,150}$/.test(slug))return reply({synopsis:null},0,400);
 const token=String(env.TMDB_READ_TOKEN||env.TMDB_ACCESS_TOKEN||'').trim();
 if(!token)return reply({synopsis:null,reason:'not_configured'});
 const key=new Request(new URL('/api/series-summary-cache-v1?id='+encodeURIComponent(slug),request.url));
 let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 try{
  const asset=await env.ASSETS.fetch(new Request(new URL('/series-data.json',request.url)));
  if(!asset.ok)throw Error('Catalog unavailable');
  const data=await asset.json(),row=data.series?.find(s=>s.slug===slug);
  if(!row)return reply({synopsis:null},0,404);
  const title=baseTitle(row.title),country=countries[row.country],year=String(row.title).match(/\((\d{4})\)\s*$/)?.[1];
  if(!country||!title)return reply({synopsis:null},86400);
  const search=await tmdb('search/tv',{query:title,language:'es-ES',include_adult:'false',page:'1'},token);
  const hits=(search.results||[]).filter(x=>Number.isInteger(x.id)&&x.origin_country?.includes(country)&&[x.name,x.original_name].some(n=>fold(n)===fold(title))&&(!year||String(x.first_air_date||'').startsWith(year)));
  let summary=null,tmdbId=null;
  if(hits.length===1){
   const tv=hits[0];let info=tv;
   if(!String(tv.overview||'').trim())info=await tmdb('tv/'+tv.id,{language:'es-AR'},token);
   if(info.overview){summary=concise(info.overview);tmdbId=tv.id}
  }
  const response=reply({synopsis:summary,tmdbId},summary?604800:86400);
  if(cache)context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));return response;
 }catch{return reply({synopsis:null,reason:'unavailable'},0,502)}
}
