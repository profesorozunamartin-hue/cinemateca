// Resolve public live metadata only. Video stays in the official YouTube iframe.
const channel='UCWSfXECGo1qK_H7SXRaUSMg';
const validId=id=>/^[A-Za-z0-9_-]{11}$/.test(id||'');
function jsonObject(html,name){
 const re=new RegExp('(?:var\\s+)?'+name+'\\s*=\\s*\\{');
 const match=re.exec(html);if(!match)return null;
 const start=match.index+match[0].length-1;
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<html.length;i++){
  const c=html[i];
  if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue}
  if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){try{return JSON.parse(html.slice(start,i+1))}catch{return null}}
 }
 return null;
}
async function inspect(url){
 try{
  const res=await fetch(url,{headers:{Accept:'text/html','Accept-Language':'es-AR,es;q=0.9'},redirect:'follow',signal:AbortSignal.timeout(6500)});
  if(!res.ok||new URL(res.url||url).hostname!=='www.youtube.com')return {status:'unknown'};
  const html=await res.text(),data=jsonObject(html,'ytInitialPlayerResponse');
  const v=data?.videoDetails,m=data?.microformat?.playerMicroformatRenderer,l=m?.liveBroadcastDetails,p=data?.playabilityStatus;
  if(!validId(v?.videoId)||v.channelId!==channel)return {status:'unknown'};
  if(l?.endTimestamp||v.isLiveNow===false||l?.isLiveNow===false)return {status:'offline'};
  if(!(v.isLiveNow===true||l?.isLiveNow===true||v.isLive===true))return {status:'unknown'};
  if(p?.playableInEmbed===false||m?.isEmbeddable===false)return {status:'embedding_disabled'};
  if(p?.status!=='OK')return {status:'unknown'};
  return {status:'live',video:v.videoId,checkedAt:new Date().toISOString()};
 }catch{return {status:'unknown'}}
}
export async function onRequestGet({request,waitUntil}){
 const u=new URL(request.url);
 if(u.searchParams.get('id')!=='hiox-gelatina')return Response.json({status:'unknown'},{status:400});
 const key=new Request(u.origin+'/api/tv-current?id=hiox-gelatina');
 let cache;try{cache=caches.default;const hit=await cache.match(key);if(hit)return hit}catch{}
 // A second public route and the supplied broadcast are only candidates; verify live status and ownership.
 const results=await Promise.all([
  inspect('https://www.youtube.com/channel/'+channel+'/live'),
  inspect('https://www.youtube.com/@SomosGelatina/live'),
  inspect('https://www.youtube.com/watch?v=Kz-ADWJH9ek')
 ]);
 const result=results.find(x=>x.status==='live')||results.find(x=>x.status==='embedding_disabled')||
  (results.slice(0,2).every(x=>x.status==='offline')?{status:'offline'}:{status:'unknown'});
 const response=Response.json(result,{headers:{'Cache-Control':'public, max-age=60','X-Content-Type-Options':'nosniff'}});
 if(cache){try{const write=cache.put(key,response.clone());if(typeof waitUntil==='function')waitUntil(write);else await write}catch{}}
 return response;
}
