// CineMATE Kids: curated official playlist allowlist; no general catalog or Music fallback.
const sources=[
['pocoyo','Pocoyó','PLHz3krlFI1DMVpwe6UO8bFzDUT7zBQmSP','preescolar'],
['masha','Masha y el Oso','PLAf-1Hp6f8s4udEzphjpNsk7A5TM8GMJ1','preescolar'],
['peppa','Peppa Pig','PLB4E1bdzTS-0DtpD822HeqgMLbonBVNRW','preescolar'],
['sesamo','Plaza Sésamo','PL1vMhg3AawgTYlcjJG9MTiMLNMHSAIxEQ','preescolar'],
['zenon','La Granja de Zenón','PL2KQv6-I8MwBmsPNg6XRafqs0lRQy3rRX','preescolar'],
['alen','Alén de la Patagonia','PLeb5KurR3ZBASptfPOVKjlPZq-FfonvHh','aventuras'],
['camaleon','Camaleón y las naturales ciencias','PLo3-QARYBYtkWwIT8sZovBa9I97rCD6jY','educativo'],
['medialuna','Las aventuras de Medialuna','PLeb5KurR3ZBDce-SOP9QXATcOQvrJPjAH','aventuras'],
['mica','Las perriaventuras de Mica','PLo3-QARYBYtmvVS4xsulmfktlm7rn6xpd','aventuras'],
['detectives','Detectives de animales','PLeb5KurR3ZBB4qTN3sW1ur3ZHXOxWZFsW','educativo'],
['yupi','Los mundos de Yupi','PLNBgLeqw6lxdSYiI73tHQQqkwMAsFjxO3','clasicos'],
['petit','Petit','PLkoFClbNd6NA8z9AjHWVFkbXniiwWoAcB','aventuras'],
['vida','Vida, la veterinaria','PLkoFClbNd6NDwrfqhu4gbTjWYsIF_ej2v','aventuras']
];
const DAY=86400000;
const response=d=>Response.json(d,{headers:{'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
function duration(s){const m=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s||'');return m?+ (m[1]||0)*86400+ +(m[2]||0)*3600+ +(m[3]||0)*60+ +(m[4]||0):0}
async function api(resource,params,key){const u=new URL('https://www.googleapis.com/youtube/v3/'+resource);u.search=new URLSearchParams({...params,key});const r=await fetch(u,{signal:AbortSignal.timeout(6500)});if(!r.ok)throw Error('YouTube unavailable');const d=await r.json();if(!Array.isArray(d.items))throw Error('Invalid response');return d.items}
export async function onRequestGet({request,env}){
 const key=String(env.YOUTUBE_API_KEY||'').trim(),cache=caches.default,cacheKey=new Request(new URL('/__cm_kids_snapshot_v1',request.url));
 let prev=null;try{prev=await (await cache.match(cacheKey))?.json()}catch{}
 if(prev?.programs?.length&&Date.now()-prev.checkedAt<DAY)return response(prev);
 if(!key)return response(prev||{programs:[],status:'api-key-missing'});
 try{
 const byId=new Map();
 // Limit to 12 ordered episodes per series; cached for 24h.
 for(let i=0;i<sources.length;i+=4){const batch=await Promise.all(sources.slice(i,i+4).map(async ([slug,series,playlist,group])=>{const items=await api('playlistItems',{part:'snippet,contentDetails',playlistId:playlist,maxResults:'12'},key);return items.map((x,index)=>({video:x.contentDetails?.videoId,slug,series,group,episode:Number.isInteger(x.snippet?.position)?x.snippet.position+1:index+1}))}));for(const x of batch.flat())if(/^[A-Za-z0-9_-]{11}$/.test(x.video||'')&&!byId.has(x.video))byId.set(x.video,x)}
 const ids=[...byId.keys()],programs=[];
 for(let i=0;i<ids.length;i+=50){const items=await api('videos',{part:'snippet,contentDetails,status',id:ids.slice(i,i+50).join(',')},key);for(const v of items){const p=byId.get(v.id),seconds=duration(v.contentDetails?.duration),r=v.contentDetails?.regionRestriction;if(!p||seconds<60||seconds>7200||v.status?.embeddable!==true||v.status?.privacyStatus!=='public'||v.status?.madeForKids!==true||v.contentDetails?.contentRating?.ytRating==='ytAgeRestricted'||r?.blocked?.includes('AR')||(Array.isArray(r?.allowed)&&!r.allowed.includes('AR'))||v.snippet?.liveBroadcastContent!=='none')continue;programs.push({id:'kids-'+v.id,video:v.id,title:p.series+' · Episodio '+p.episode,seconds,genre:'Infantil',kind:'episode',familySafe:true,kidsGroup:p.group,kidsSeries:p.slug,episode:p.episode,source:'https://www.youtube.com/watch?v='+v.id})}}
 if(!programs.length)throw Error('No eligible videos');const d={programs,checkedAt:Date.now(),status:'verified'};try{await cache.put(cacheKey,new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=604800'}}))}catch{}return response(d)
 }catch{return response(prev||{programs:[],status:'source-unavailable'})}
}
