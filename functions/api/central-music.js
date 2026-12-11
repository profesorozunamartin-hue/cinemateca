const PLAYLIST='PLmyAPRLQRJ6lMbAdXYGuyZ627Y9RoX25i',DAY=86400000,RETAIN=7*86400;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=300'}});
function seconds(s){const m=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s||'');return m?Number(m[1]||0)*86400+Number(m[2]||0)*3600+Number(m[3]||0)*60+Number(m[4]||0):0}
async function api(resource,params,key){const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);url.search=new URLSearchParams({...params,key});const r=await fetch(url,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('YouTube unavailable');const data=await r.json();if(!Array.isArray(data.items))throw Error('Invalid YouTube result');return data}
export async function onRequestGet(context){
 const key=String(context.env?.YOUTUBE_API_KEY||'').trim();
 const seed=async()=>{const r=await context.env.ASSETS.fetch(new Request(new URL('/central-music.json',context.request.url)));if(!r.ok)throw Error('Seed unavailable');return await r.json()};
 const cache=caches.default,cacheKey=new Request(new URL('/__cm_internal_music_snapshot_v1',context.request.url));
 let previous=null;try{const hit=await cache.match(cacheKey);if(hit)previous=await hit.json()}catch{}
 if(previous?.programs?.length&&Date.now()-previous.checkedAt<DAY)return json(previous);
 if(!key){try{return json(previous||await seed())}catch{return json({error:'No music snapshot'},503)}}
 try{
 const ids=new Set();let pageToken='';let pages=0;
 do{if(++pages>20)throw Error('Too many pages');const d=await api('playlistItems',{part:'contentDetails',playlistId:PLAYLIST,maxResults:'50',...(pageToken?{pageToken}:{})},key);for(const v of d.items){const id=v.contentDetails?.videoId;if(/^[A-Za-z0-9_-]{11}$/.test(id||''))ids.add(id)}pageToken=d.nextPageToken||''}while(pageToken);
 const list=[...ids],programs=[];
 for(let i=0;i<list.length;i+=50){const d=await api('videos',{part:'snippet,contentDetails,status',id:list.slice(i,i+50).join(',')},key);for(const v of d.items){const duration=seconds(v.contentDetails?.duration),region=v.contentDetails?.regionRestriction;if(!v.status?.embeddable||v.status?.privacyStatus==='private'||v.contentDetails?.contentRating?.ytRating==='ytAgeRestricted'||region?.blocked?.includes('AR')||Array.isArray(region?.allowed)&&!region.allowed.includes('AR')||duration<=10)continue;programs.push({id:'music-'+v.id,video:v.id,seconds:duration,title:v.snippet?.title||v.id,kind:'music',genre:'Música',source:'https://www.youtube.com/watch?v='+v.id})}}
 if(!programs.length)throw Error('No playable clips');
 const data={version:1,playlist:PLAYLIST,checkedAt:Date.now(),programs};try{await cache.put(cacheKey,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+RETAIN}}))}catch{}
 return json(data)
 }catch{try{return json(previous||await seed())}catch{return json({error:'No music snapshot'},503)}}
}
