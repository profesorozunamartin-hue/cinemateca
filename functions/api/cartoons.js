// Resolve public series metadata and standard embedded players from LACartoons.
const origin='https://www.lacartoons.com';
function reply(value,status=200,ttl=0){return Response.json(value,{status,headers:{'Cache-Control':ttl?'public, max-age='+ttl:'no-store','X-Content-Type-Options':'nosniff'}})}
function embed(raw){
 try{
  const u=new URL(raw,origin);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  if(u.hostname==='cubeembed.rpmvid.com'&&u.pathname.length<=512&&u.search.length<=1024&&u.pathname!=='/')return u.href;
  if(u.hostname==='embedorigin.cc'&&/^\/e\/[a-zA-Z0-9_-]{6,80}\/?$/.test(u.pathname))return 'https://embedorigin.cc'+u.pathname.replace(/\/$/,'');
  if(['ok.ru','www.ok.ru'].includes(u.hostname)&&/^\/videoembed\/\d+\/?$/.test(u.pathname))return 'https://ok.ru'+u.pathname.replace(/\/$/,'');
  if(['youtube.com','www.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(u.hostname)&&/^\/embed\/[\w-]{11}$/.test(u.pathname))return 'https://www.youtube-nocookie.com'+u.pathname;
 }catch{}
 return null;
}
function episode(raw){
 try{const u=new URL(raw,origin);if(u.origin!==origin&&u.origin!=='https://lacartoons.com')return null;
 const match=u.pathname.match(/^\/serie\/capitulo\/(\d{1,12})\/?$/),season=u.searchParams.get('t');
 if(!match||!season||!/^\d{1,4}$/.test(season))return null;
 return {id:match[1],season:Number(season)};
 }catch{return null}
}
async function page(path){
 const response=await fetch(origin+path,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(8000)});
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error('Fuente no disponible');
 return response;
}
export async function onRequestGet(ctx){
 const url=new URL(ctx.request.url),series=url.searchParams.get('series'),id=url.searchParams.get('episode'),season=url.searchParams.get('season');
 if(series&&(!/^\d{1,12}$/.test(series)||id)||!series&&(!id||!/^\d{1,12}$/.test(id)||!season||!/^\d{1,4}$/.test(season)))return reply({error:'Consulta no válida'},400);
 const key=new Request(url.origin+'/api/cartoons?'+(series?'series='+series:'episode='+id+'&season='+season));
 let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 try{
  let result;
  if(series){
   const episodes=[],seen=new Set();
   const r=await page('/serie/'+series);
   let current=null;
   const rewriter=new HTMLRewriter().on('a[href]',{
    element(el){
     const item=episode(el.getAttribute('href'));if(!item)return;
     const row={...item,label:''};current=row;
     el.onEndTag(()=>{const title=row.label.trim().replace(/\s+/g,' ');if(/^cap[ií]tulo\s*\d+/i.test(title)){const k=row.id+':'+row.season;if(!seen.has(k)){seen.add(k);episodes.push({id:row.id,season:row.season,title})}}if(current===row)current=null});
    },
    text(chunk){if(current)current.label+=chunk.text}
   });
   await rewriter.transform(r).arrayBuffer();
   result=episodes.length?reply({episodes:episodes.slice(0,2500)},200,3600):reply({error:'No se encontraron episodios'},404);
  }else{
   let player=null;
   const r=await page('/serie/capitulo/'+id+'?t='+season);
   await new HTMLRewriter().on('iframe[src]',{element(el){player ||= embed(el.getAttribute('src'))}}).transform(r).arrayBuffer();
   result=player?reply({player},200,300):reply({error:'No hay un reproductor compatible disponible'},404);
  }
  if(cache&&result.ok)ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));
  return result;
 }catch{return reply({error:'No se pudo consultar LACartoons'},502)}
}
