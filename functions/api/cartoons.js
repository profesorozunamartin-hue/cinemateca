// Resolve public series metadata and standard embedded players from LACartoons.
const origin='https://www.lacartoons.com';
function reply(value,status=200,ttl=0){return Response.json(value,{status,headers:{'Cache-Control':ttl?'public, max-age='+ttl:'no-store','X-Content-Type-Options':'nosniff'}})}
function embed(raw){
 try{
  const u=new URL(raw,origin);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  if(u.hostname==='embedorigin.cc'&&/^\/e\/[a-zA-Z0-9_-]{6,80}\/?$/.test(u.pathname))return 'https://embedorigin.cc'+u.pathname.replace(/\/$/,'');
  if(['ok.ru','www.ok.ru'].includes(u.hostname)&&/^\/videoembed\/\d+\/?$/.test(u.pathname))return 'https://ok.ru'+u.pathname.replace(/\/$/,'');
  if(['youtube.com','www.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(u.hostname)&&/^\/embed\/[\w-]{11}$/.test(u.pathname))return 'https://www.youtube-nocookie.com'+u.pathname;
 }catch{}
 return null;
}
function publicPoster(raw,base){
 try{const u=new URL(raw,base);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/(^|\.)okcdn\.ru$/.test(u.hostname)&&u.href.length<=4096)return u.href}catch{}
 return '';
}
async function episodePoster(player){
 if(!player)return '';
 try{const u=new URL(player);
  if(u.hostname==='www.youtube-nocookie.com')return 'https://i.ytimg.com/vi/'+u.pathname.split('/').pop()+'/hqdefault.jpg';
  if(u.hostname!=='ok.ru')return '';
  const response=await fetch(u.href,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(4500)});
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return '';
  let meta='',img='',poster='';
  await new HTMLRewriter().on('meta',{element(el){if(['og:image','og:image:secure_url','twitter:image'].includes(el.getAttribute('property')||el.getAttribute('name')))meta ||= publicPoster(el.getAttribute('content'),u.href)}}).on('img',{element(el){img ||= publicPoster(el.getAttribute('src')||el.getAttribute('data-src'),u.href)}}).on('div[data-options]',{element(el){try{const data=JSON.parse(el.getAttribute('data-options'));const raw=data?.flashvars?.metadata;const movie=typeof raw==='string'?JSON.parse(raw)?.movie:raw?.movie;poster ||= publicPoster(movie?.poster,u.href)}catch{}}}).transform(response).arrayBuffer();
  return meta||poster||img;
 }catch{return ''}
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
 const art=!series&&url.searchParams.get('art')==='1';
 const key=new Request(url.origin+'/api/cartoons?'+(series?'series='+series:'episode='+id+'&season='+season+(art?'&art=1':'')));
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
   if(art){const thumbnail=await episodePoster(player);result=reply({thumbnail},200,thumbnail?86400:600)}
   else result=player?reply({player},200,300):reply({error:'No hay un reproductor compatible disponible'},404);
  }
  if(cache&&result.ok)ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));
  return result;
 }catch{return reply({error:'No se pudo consultar LACartoons'},502)}
}
