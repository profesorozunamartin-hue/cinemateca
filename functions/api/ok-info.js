import {rows} from '../_data/ok-films-20261223.js';
const films = new Map(rows.map(row => [row[0],row]));
const fold = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function get(url,headers={}) {
  const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(2400)});
  if(!r.ok) throw Error('metadata unavailable');
  return (await r.json()).results || [];
}
// Last resort for historical imports. Only read public metadata for a known video.
async function preview(id) {
  const response=await fetch('https://ok.ru/video/'+id,{
    redirect:'error',signal:AbortSignal.timeout(3500),headers:{Accept:'text/html'}
  });
  if(!response.ok || !response.headers.get('Content-Type')?.includes('text/html'))return;
  let image;
  const stream=new HTMLRewriter().on('meta[property="og:image"]',{
    element(tag){
      try {
        const u=new URL(tag.getAttribute('content'));
        if(!image && u.protocol==='https:' && !u.username && !u.password && !u.port &&
          /^(?:[a-z0-9-]+\.)*(?:mycdn\.me|okcdn\.ru|cdn-vk\.ru)$/.test(u.hostname) &&
          u.pathname!=='/' && !/logo|placeholder|default/i.test(u.pathname))image=u.href;
      }catch{}
    }
  }).transform(response).body.getReader();
  try{
    for(let size=0;size<131072&&!image;){
      const {value,done}=await stream.read();
      if(done)break;
      size+=value.byteLength;
    }
  }finally{await stream.cancel().catch(()=>{})}
  return image;
}
export async function onRequestGet(context) {
  const {request,env}=context;
  const url = new URL(request.url), id = url.searchParams.get('id');
  const row = films.get(id);
  if(!row) return Response.json({}, {status:404});
  const [,title,year,,,info] = row;
  const key = new Request(url.origin+'/api/ok-info?v=2&id='+id);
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
      for(const country of ['AR','ES']){
      const params=new URLSearchParams({term:title,media:'movie',entity:'movie',country,lang:'es_es',limit:15});
      const hits=(await get('https://itunes.apple.com/search?'+params))
        .filter(m=>m.releaseDate?.slice(0,4)===year && names.includes(fold(m.trackName)));
      if(hits.length===1) {
        const m=hits[0];
        if(/^https:\/\/is\d+\.mzstatic\.com\//.test(m.artworkUrl100))data.poster ||= m.artworkUrl100.replace('100x100bb','600x600bb');
        if(m.longDescription)data.synopsis ||= m.longDescription;
        if(data.poster&&data.synopsis)break;
      }
      }
    } catch {failed=true}
  }
  if(!data.poster){
    try{
      const image=await preview(id);
      if(image){data.poster=image;data.preview=true}
    }catch{failed=true}
  }
  const age=data.preview?3600:data.poster&&data.synopsis?604800:failed?300:21600;
  const response=Response.json(data,{headers:{'Cache-Control':'public, max-age='+age}});
  context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
}
