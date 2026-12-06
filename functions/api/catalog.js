const ENDPOINT='https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec';
const EDGE_TTL=45;
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
function publicResponse(stored,state){const response=new Response(stored.body,stored);const age=Math.max(0,Math.floor((Date.now()-Number(stored.headers.get('X-CineMATE-Cached-At')||Date.now()))/1000));response.headers.set('Cache-Control','private, max-age='+Math.max(0,Math.min(15,EDGE_TTL-age)));response.headers.set('X-CineMATE-Cache',state);return response}
export async function onRequestGet(context){
 const {request}=context;
 const key=new Request(new URL('/api/catalog',request.url).href,{method:'GET'});
 let cache;
 try{cache=caches.default;const hit=await cache.match(key);if(hit)return publicResponse(hit,'HIT')}catch{}
 try{
  const r=await fetch(ENDPOINT,{redirect:'follow',headers:{Accept:'application/json'}});
  if(!r.ok)return reply({error:'Apps Script respondió HTTP '+r.status},502);
  const data=await r.json();if(!Array.isArray(data.movies))return reply({error:'Apps Script no devolvió un catálogo válido'},502);
  const response=reply({movies:data.movies});
  response.headers.set('X-CineMATE-Cached-At',String(Date.now()));
  if(cache){const stored=response.clone();stored.headers.set('Cache-Control','public, max-age='+EDGE_TTL);context.waitUntil(cache.put(key,stored).catch(()=>{}))}
  return publicResponse(response,'MISS');
 }catch{return reply({error:'No se pudo obtener el catálogo de Apps Script'},502)}
}
