// Read-only browsing index. The canonical series data and every episode remain unchanged.
export function compactSeries(data,light=false){
 if(!Array.isArray(data?.series))throw Error('Invalid series catalog');
 return { ...(light?{indexVersion:2}:{}),series:data.series.filter(item=>item.hidden!==true).map(({episodes,...item})=>{if(item.directEpisodes!==true)return item;if(!light)return {...item,episodes};const valid=Array.isArray(episodes)&&episodes.length===item.count&&episodes.every(e=>item.provider==='drive'?/^[\w-]{20,100}$/.test(e?.id||''):/^[\w-]{11}$/.test(e?.id||''));return {...item,episodeIndexValid:valid}})};
}
export async function onRequestGet({request,env}){
 try{
  const asset=await env.ASSETS.fetch(new Request(new URL('/series-data.json',request.url)));
  if(!asset.ok)throw Error('Catalog unavailable');
  const data=compactSeries(await asset.json(),new URL(request.url).searchParams.get('v')==='2');
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60, stale-while-revalidate=120','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response(JSON.stringify({error:'Catálogo no disponible'}),{status:502,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}})}
}
