// Read-only browsing index. The canonical series data and every episode remain unchanged.
export function compactSeries(data){
 if(!Array.isArray(data?.series))throw Error('Invalid series catalog');
 return {series:data.series.filter(item=>item.hidden!==true).map(({episodes,...item})=>item.directEpisodes===true?{...item,episodes}:item)};
}
export async function onRequestGet({request,env}){
 try{
  const asset=await env.ASSETS.fetch(new Request(new URL('/series-data.json',request.url)));
  if(!asset.ok)throw Error('Catalog unavailable');
  const data=compactSeries(await asset.json());
  return new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60, stale-while-revalidate=120','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response(JSON.stringify({error:'Catálogo no disponible'}),{status:502,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}})}
}
