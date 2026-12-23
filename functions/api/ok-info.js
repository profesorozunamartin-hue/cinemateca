import {rows} from '../_data/ok-films-20261223.js';
const films = new Map(rows.map(row => [row[0],row]));
const fold = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function get(url,headers={}) {
  const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(4500)});
  if(!r.ok) throw Error('metadata unavailable');
  return (await r.json()).results || [];
}
export async function onRequestGet(context) {
  const {request,env}=context;
  const url = new URL(request.url), id = url.searchParams.get('id');
  const row = films.get(id);
  if(!row) return Response.json({}, {status:404});
  const [,title,year,,,info] = row;
  const key = new Request(url.origin+'/api/ok-info?id='+id);
  const cache=caches.default, hit=await cache.match(key);
  if(hit) return hit;
  const names = [title,info?.original].filter(Boolean).map(fold);
  const data={};
  let failed=false;
  if(env.TMDB_READ_TOKEN) {
    try {
      for(const language of ['es-AR','es-ES']) {
        const params=new URLSearchParams({query:info?.original||title,year,language,include_adult:'false'});
        const hits=(await get('https://api.themoviedb.org/3/search/movie?'+params,{Authorization:'Bearer '+env.TMDB_READ_TOKEN}))
          .filter(m=>m.release_date?.slice(0,4)===year && [m.title,m.original_title].some(t=>names.includes(fold(t))));
        if(hits.length!==1) continue;
        const m=hits[0];
        if(/^\/[\w-]+\.jpg$/.test(m.poster_path))data.poster='https://image.tmdb.org/t/p/w500'+m.poster_path;
        if(m.overview) data.synopsis=m.overview;
        if(data.poster&&data.synopsis) break;
      }
    } catch {failed=true}
  }
  if(!data.poster||!data.synopsis) {
    try {
      const params=new URLSearchParams({term:title,media:'movie',entity:'movie',country:'ES',lang:'es_es',limit:15});
      const hits=(await get('https://itunes.apple.com/search?'+params))
        .filter(m=>m.releaseDate?.slice(0,4)===year && names.includes(fold(m.trackName)));
      if(hits.length===1) {
        const m=hits[0];
        if(/^https:\/\/is\d+\.mzstatic\.com\//.test(m.artworkUrl100))data.poster ||= m.artworkUrl100.replace('100x100bb','600x600bb');
        if(m.longDescription)data.synopsis ||= m.longDescription;
      }
    } catch {failed=true}
  }
  const age=data.poster&&data.synopsis?604800:failed?60:21600;
  const response=Response.json(data,{headers:{'Cache-Control':'public, max-age='+age}});
  context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
}
