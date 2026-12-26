import {decorate} from '../_studio.js';
// Read-only browsing index. The canonical series data and every episode remain unchanged.
export function compactSeries(data,light=false){
 if(!Array.isArray(data?.series))throw Error('Invalid series catalog');
 return { ...(light?{indexVersion:2}:{}),series:data.series.filter(item=>item.hidden!==true).map(({episodes,...item})=>{if(item.directEpisodes!==true)return item;if(!light)return {...item,episodes};const valid=Array.isArray(episodes)&&episodes.length===item.count&&episodes.every(e=>item.provider==='okru'?/^\d{1,20}$/.test(e?.id||''):item.provider==='drive'?/^[\w-]{20,100}$/.test(e?.id||''):/^[\w-]{11}$/.test(e?.id||''));return {...item,episodeIndexValid:valid}})};
}
export function seriesDetail(data,id,channel=''){
 if(!Array.isArray(data?.series))throw Error('Invalid catalog');
 const selected=data.series.find(s=>s.slug===id&&(!channel||(s.hidden===true&&s.channel===channel&&s.provider==='drive')));
 if(!selected)return null;
 if(channel)return {series:[selected]};
 return {series:data.series.map(s=>{if(s.slug===id)return s;const {episodes,...rest}=s;return rest})};
}
export async function onRequestGet({request,env,waitUntil}){
 try{
  const q=new URL(request.url).searchParams,id=q.get('id'),channel=q.get('channel')||'';
  if(id!==null&&(!/^[a-z0-9-]{1,150}$/.test(id)||channel&&!/^[a-z0-9-]{1,100}$/.test(channel)))return new Response('{}',{status:400});
  const key=new URL(request.url);key.search='';if(id!==null)key.searchParams.set('id',id);if(channel)key.searchParams.set('channel',channel);if(q.get('v')==='2')key.searchParams.set('v','2');let cache;try{cache=caches.default;const hit=await cache.match(key.href);if(hit)return hit}catch{}
  const asset=await env.ASSETS.fetch(new Request(new URL('/series-data.json',request.url)));if(!asset.ok)throw Error('Catalog unavailable');
  const source=await decorate(env,'series-data.json',await asset.json()),data=id!==null?seriesDetail(source,id,channel):compactSeries(source,q.get('v')==='2');
  if(!data)return new Response('{}',{status:404,headers:{'Cache-Control':'no-store'}});
  const response=new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60, stale-while-revalidate=120','X-Content-Type-Options':'nosniff'}});
  if(cache&&waitUntil)waitUntil(cache.put(key.href,response.clone()).catch(()=>{}));return response;
 }catch{return new Response(JSON.stringify({error:'Catálogo no disponible'}),{status:502,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}})}
}
