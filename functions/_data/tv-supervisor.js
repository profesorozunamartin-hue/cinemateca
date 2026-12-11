// Public broadcast metadata only. Never downloads media or changes the catalog.
const VIDEO=/^[A-Za-z0-9_-]{11}$/, CHANNEL=/^UC[A-Za-z0-9_-]{22}$/;
export function playerData(html){
 const match=/(?:var\s+)?ytInitialPlayerResponse\s*=\s*\{/.exec(html);
 if(!match)return null;
 const start=match.index+match[0].length-1;
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<html.length;i++){
  const ch=html[i];
  if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;continue}
  if(ch==='"')quoted=true;
  else if(ch==='{')depth++;
  else if(ch==='}'&&--depth===0){try{return JSON.parse(html.slice(start,i+1))}catch{return null}}
 }
 return null;
}
export function classify(c,data,now=Date.now()){
 const checkedAt=new Date(now).toISOString(), base={checkedAt,status:'unknown'};
 const v=data?.videoDetails,m=data?.microformat?.playerMicroformatRenderer,l=m?.liveBroadcastDetails,p=data?.playabilityStatus;
 if(!VIDEO.test(v?.videoId||'')||(CHANNEL.test(c.channel||'')?v.channelId!==c.channel:v.videoId!==c.video))return base;
 const blocked=p?.playableInEmbed===false||m?.isEmbeddable===false;
 if(blocked)return {...base,status:'embedding_disabled',video:v.videoId};
 const start=Date.parse(l?.startTimestamp||'');
 if(!l?.endTimestamp&&v.isLiveNow!==true&&l?.isLiveNow!==true&&Number.isFinite(start)&&start>now&&(v.isUpcoming===true||p?.status==='LIVE_STREAM_OFFLINE'||v.isLiveContent===true||l?.isLiveNow===false)){
  return {...base,status:'upcoming',nextAt:new Date(start).toISOString()};
 }
 if(l?.endTimestamp)return {...base,status:'ended'};
 if(p?.status==='OK'&&(v.isLiveNow===true||l?.isLiveNow===true)){
  return {...base,status:'live_metadata',video:v.videoId,channelId:v.channelId,...(p.playableInEmbed===true||m?.isEmbeddable===true?{embeddable:true}:{})};
 }
 if(p?.status==='LIVE_STREAM_OFFLINE')return {...base,status:'offline'};
 return base;
}
export async function inspectChannel(c,fetcher=fetch){
 const unknown=()=>({status:'unknown',checkedAt:new Date().toISOString()});
 if(!c||c.id==='magic-kids'||c.linear||c.hls)return {...unknown(),status:'excluded'};
 const channel=CHANNEL.test(c.channel||'')?c.channel:null;
 const url=channel?'https://www.youtube.com/channel/'+channel+'/live':VIDEO.test(c.video||'')?'https://www.youtube.com/watch?v='+c.video:null;
 if(!url)return unknown();
 try{
  const r=await fetcher(url,{headers:{Accept:'text/html','Accept-Language':'es-AR,es;q=0.9'},redirect:'follow',signal:AbortSignal.timeout(7000)});
  if(!r.ok||new URL(r.url||url).hostname!=='www.youtube.com')return unknown();
  return classify(c,playerData(await r.text()));
 }catch{return unknown()}
}

// Keep a confirmed outage through inconclusive checks; recover only with a confirmed embeddable live signal.
export function visibilityFor(row,previous){
 const bad=['embedding_disabled','ended','offline','upcoming'];
 if(bad.includes(row.status))return {hidden:true,reason:row.status,confirmedAt:row.checkedAt};
 if(row.status==='live_metadata'&&row.embeddable===true)return {hidden:false,reason:'live',confirmedAt:row.checkedAt};
 return previous?.hidden===true?{hidden:true,reason:previous.reason,confirmedAt:previous.confirmedAt}:{hidden:false,reason:previous?.reason||'unconfirmed',confirmedAt:previous?.confirmedAt||null};
}
