import {burst} from '../_traffic.js';
import { onRequestGet as publicCatalog } from './catalog.js';

const TTL=7*86400,NEGATIVE_TTL=86400;
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const validPath=s=>typeof s==='string'&&/^\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(s);
const yearOf=s=>String(s||'').match(/^\d{4}/)?.[0]||'';
function json(data,age=0,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':age?'public, max-age='+age:'no-store','X-Content-Type-Options':'nosniff'}})}
async function tmdb(path,params,token){
 const u=new URL('https://api.themoviedb.org/3/'+path);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(6500)});
 if(!r.ok)throw Error('TMDB HTTP '+r.status);
 return r.json();
}
function chooseImage(images){
 return (Array.isArray(images)?images:[]).filter(x=>validPath(x.file_path)&&x.width>=1280&&x.height>=720&&x.aspect_ratio>=1.65&&x.aspect_ratio<=2.2)
 .sort((a,b)=>Number(b.iso_639_1==null)-Number(a.iso_639_1==null)||Number(b.width>=1920)-Number(a.width>=1920)||(b.vote_average||0)-(a.vote_average||0)||(b.vote_count||0)-(a.vote_count||0)||b.width-a.width)[0]||null;
}
async function lookup(m,token){
 const year=yearOf(m.year),titles=[m.title,m.original,m.originalTitle,m.original_title].filter(Boolean).map(String),director=normalize(m.director);
 if(!year||!titles.length)return null;
 const target=new Set(titles.map(normalize));
 for(const title of [...new Set(titles)].slice(0,2)){
  for(const lang of ['es-AR','es-ES','en-US']){
   const search=await tmdb('search/movie',{query:title,year,language:lang,include_adult:'false',page:'1'},token);
   const candidates=(search.results||[]).filter(x=>Number.isInteger(x.id)&&yearOf(x.release_date)===year);
   const exact=candidates.filter(x=>target.has(normalize(x.title))||target.has(normalize(x.original_title)));
   const pool=exact.length?exact:director?candidates.slice(0,3):[];
   if(!director&&pool.length!==1)continue;
   const matched=[];
   for(const candidate of pool.slice(0,3)){
    const info=await tmdb('movie/'+candidate.id,{append_to_response:'credits,images',include_image_language:'null,es,en'},token);
    if(director){
     const names=(info.credits?.crew||[]).filter(x=>x.job==='Director').map(x=>normalize(x.name));
     if(!names.some(n=>n===director||(' '+director+' ').includes(' '+n+' ')))continue;
    }else if(!exact.length)continue;
    const image=chooseImage(info.images?.backdrops);
    if(image)matched.push({tmdbId:candidate.id,path:image.file_path,width:image.width,height:image.height});
   }
   if(matched.length===1)return matched[0];
   if(matched.length>1)return null;
  }
 }
 return null;
}
export async function onRequestGet(context){
 const {request,env}=context,token=String(env.TMDB_READ_TOKEN||'').trim();
 if(!token)return json({enabled:false,backdrop:null});
 const id=new URL(request.url).searchParams.get('id')||'';
 if(!id||id.length>150)return json({error:'Identificador inválido'},0,400);
 try{
  const catalog=await publicCatalog(context);if(!catalog.ok)return json({enabled:true,backdrop:null},0,503);
  const data=await catalog.json(),m=data.movies?.find(x=>String(x.id)===id);
  if(!m)return json({enabled:true,backdrop:null},0,404);
  if(typeof m.backdrop==='string'&&/^https:\/\/image\.tmdb\.org\/t\/p\/w1280\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(m.backdrop))return json({enabled:true,backdrop:{tmdbId:m.tmdbId||null,url:m.backdrop}},TTL);
  const cacheUrl=new URL('/api/backdrop-cache-v1',request.url);cacheUrl.searchParams.set('id',id);cacheUrl.searchParams.set('title',String(m.title));cacheUrl.searchParams.set('year',String(m.year));cacheUrl.searchParams.set('director',String(m.director||''));
  const key=new Request(cacheUrl.href);
  let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 const blocked=burst(request,'backdrop',600);if(blocked)return blocked;
  const image=await lookup(m,token);
  const backdrop=image?{...image,url:'https://image.tmdb.org/t/p/w1280'+image.path}:null;
  const response=json({enabled:true,backdrop},backdrop?TTL:NEGATIVE_TTL);
  if(cache)context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }catch{return json({enabled:true,backdrop:null,error:'No se pudo consultar TMDB'},0,502)}
}
