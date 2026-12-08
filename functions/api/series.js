const SOURCE='https://hiox.com.ar/tv/';
const PUBLISHERS=['Televisión Pública','RTVE Archivo','Canal Encuentro','Caracol Televisión','TVN (Chile)','Chilevisión','El Nueve','eltrece','Telefe','RTVE'];
function clean(s=''){return s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&(?:amp|quot|apos|nbsp|lt|gt|#\d+|#x[\da-f]+);/gi,m=>{const k=m.slice(1,-1);if(k[0]==='#'){const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):' ';}return ({amp:'&',quot:'"',apos:"'",nbsp:' ',lt:'<',gt:'>'})[k.toLowerCase()]||' ';}).replace(/\s+/g,' ').trim();}
function attr(s,k){const m=s.match(new RegExp('(?:^|\\s)'+k+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'));return clean(m?.[1]??m?.[2]??m?.[3]??'');}
function thumb(s){const m=s.match(/(?:https?:)?\/\/(?:i\d?\.ytimg\.com|img\.youtube\.com)\/(?:vi|vi_webp)\/([A-Za-z0-9_-]{11})\//i);return m?'https://i.ytimg.com/vi/'+m[1]+'/hqdefault.jpg':'';}
function slugOf(href){try{const u=new URL(href,SOURCE);return u.origin===new URL(SOURCE).origin?u.pathname.match(/^\/tv\/ver\/([a-z0-9-]+)\/?$/i)?.[1]:null;}catch{return null;}}
export function parseCatalog(html){
 const map=new Map();
 for(const a of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)){
  const slug=slugOf(attr(a[1],'href'));if(!slug||map.has(slug))continue;
  const raw=clean(a[2]);const count=raw.match(/(\d+)\s+episodios?/i);if(!count)continue;
  const headings=[...a[2].matchAll(/<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/gi)].map(x=>clean(x[1])).filter(Boolean);
  const titleField=a[2].match(/<[^>]+\bclass\s*=\s*["'][^"']*(?:card[-_](?:title|name)|title|name)[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
  const publisher=PUBLISHERS.find(x=>raw.endsWith(x))||'';
  let rest=raw.slice(count.index+count[0].length).trim();
  const country=rest.match(/^(Argentina|Chile|España|Colombia|México|Uruguay|Perú)\b\s*/i)?.[1]||'Argentina';
  rest=rest.replace(/^(Argentina|Chile|España|Colombia|México|Uruguay|Perú)\b\s*/i,'');
  const image=a[2].match(/<img\b([^>]*)>/i);
  let title=headings[0]||clean(titleField?.[1]||'')||attr(image?.[1]||'','alt');
  if(!title||/^(imagen|poster|portada|image)$/i.test(title)){
   const pieces=(publisher?rest.slice(0,-publisher.length):rest).split(/\s+·\s+/);
   const cut=pieces[0].match(/\s+(?:Comedia|Telenovela|Drama|Ficción|Policial|Unitario|Suspenso|Miniserie|Telecomedia|Familiar|Juvenil|Aventuras|Misterio|Fantástico|Serie juvenil)\b/i);
   title=(cut?pieces[0].slice(0,cut.index):pieces[0]).trim();
  }
  if(!title||title.length>180)title=slug.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
  let genre=rest.startsWith(title)?rest.slice(title.length).trim():'';
  if(publisher&&genre.endsWith(publisher))genre=genre.slice(0,-publisher.length).replace(/\s*·\s*$/,'').trim();
  map.set(slug,{slug,title,count:Number(count[1]),country,publisher,genre,poster:thumb(a[2])});
 }
 return [...map.values()];
}
export function parseDetail(html,slug){
 const visible=clean(html);const heading=clean(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const playlist=visible.match(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]{10,100})/i)?.[1]||html.match(/youtube\.com\/(?:playlist\?list=|embed\/videoseries\?list=)([A-Za-z0-9_-]{10,100})/i)?.[1]||'';
 const count=Number(visible.match(/Episodios\s+(\d+)/i)?.[1]||visible.match(/(\d+)\s+episodios/i)?.[1]||0);
 const prefix=html.split(/<h1\b/i)[0];
 if(!playlist||!heading||!count||count>2000)throw new Error('Lista oficial no identificada');
 return {slug,title:heading,playlist,count,poster:thumb(prefix),publisher:PUBLISHERS.find(x=>visible.includes('Publicada por '+x)||visible.includes('Publicado por '+x))||''};
}
function json(value,status=200){return new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':status===200?'public, max-age=900':'no-store','X-Content-Type-Options':'nosniff'}});}
export async function onRequestGet(context){
 const url=new URL(context.request.url),slug=url.searchParams.get('slug');
 if(slug&&!/^[a-z0-9-]{1,150}$/i.test(slug))return json({error:'Serie inválida'},400);
 const key=new Request(url.origin+'/api/series'+(slug?'?slug='+encodeURIComponent(slug):''));
 let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit;}catch{}
 try{
  const response=await fetch(SOURCE+(slug?'ver/'+slug+'/':'series/'),{headers:{Accept:'text/html','User-Agent':'CineMATE catalog (+https://cinemateca.pages.dev/)'},redirect:'error'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const html=await response.text();if(html.length>12000000)throw new Error('Respuesta demasiado grande');
  const data=slug?parseDetail(html,slug):{series:parseCatalog(html)};
  if(!slug&&data.series.length<10)throw new Error('Catálogo incompleto');
  const result=json(data);if(cache)context.waitUntil(cache.put(key,result.clone()).catch(()=>{}));return result;
 }catch{return json({error:'No se pudo consultar el catálogo de series. Intentá nuevamente.'},502);}
}
