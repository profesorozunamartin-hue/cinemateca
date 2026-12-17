'use strict';
(()=>{
const $=id=>document.getElementById(id),DAY=86400000,AR=10800000,dayStart=t=>Math.floor((t-AR)/DAY)*DAY+AR;
const fmt=(t,opts={})=>new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',...opts}).format(new Date(t));
const clock=t=>fmt(t,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let publishedPlan=null,musicPool=[],musicMode=typeof location!=='undefined'&&new URLSearchParams(location.search).get('music')==='1',musicScheduleCache=new Map();
const kidsMode=typeof location!=='undefined'&&new URLSearchParams(location.search).get('kids')==='1';
const themeNames={classics:'Classics',retro:'Retro',noir:'Noir',western:'Western',action:'Action',terror:'Terror',comedy:'Comedy',argentino:'Argentino',series:'Series'};
const themeParam=typeof location!=='undefined'?new URLSearchParams(location.search).get('theme'):'',themeMode=!kidsMode&&!musicMode&&Object.hasOwn(themeNames,themeParam)?themeParam:'';
const channelName=themeMode?'CineMATE '+themeNames[themeMode]:kidsMode?'CineMATE Kids':musicMode?'CineMATE Music · 90s/2000s':'CineMATE Central';
function themeSchedule(programs,day,theme){
 const hash=id=>{let h=2166136261;for(const c of theme+'|'+day+'|'+id){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
 const unique=[...new Map(programs.filter(p=>p.id&&Number.isFinite(p.seconds)&&p.seconds>0&&p.seconds<=DAY/1000&&(p.video||p.url)).map(p=>[p.id,p])).values()];
 if(!unique.length)return [];
 const editorialRank=new Map(unique.map((p,i)=>[p.id,i]));const ordered=unique.sort((a,b)=>theme==='series'?(hash(a.seriesKey||a.id)-hash(b.seriesKey||b.id)||(a.seriesKey||a.id).localeCompare(b.seriesKey||b.id)||(a.episode||0)-(b.episode||0)):hash(a.id)-hash(b.id)||a.id.localeCompare(b.id));
 // Whole programmes only. Pick a near-exact daily fit without repeating unless the library has less than a day's material.
 const minutes=p=>Math.ceil(p.seconds/60),forced=theme==='series'?[]:unique.slice(0,Math.min(10,unique.length)).sort((a,b)=>hash(a.id)-hash(b.id)||a.id.localeCompare(b.id)).slice(0,2),forcedIds=new Set(forced.map(p=>p.id)),capacity=1440-forced.reduce((n,p)=>n+minutes(p),0),sum=ordered.reduce((n,p)=>n+minutes(p),0),items=ordered.filter(p=>!forcedIds.has(p.id));
 if(sum<1440){for(let n=sum;n<1440+sum;n+=sum)items.push(...ordered)}
 const reach=new Array(capacity+1).fill(null);reach[0]=[];
 for(let i=0;i<items.length;i++){const w=minutes(items[i]);if(w<1||w>capacity)continue;for(let n=capacity-w;n>=0;n--){if(reach[n]!==null&&reach[n+w]===null)reach[n+w]=[...reach[n],i]}if(reach[capacity]!==null)break}
 let best=capacity;while(best>0&&reach[best]===null)best--;
 let cursor=day;const end=day+DAY,rows=[],picked=[...forced,...(reach[best]||[]).map(i=>items[i])];
 // Preserve the full daily fit, but move the strongest films into evening prime time.
 if(theme!=='series'&&picked.length>2){const ranked=[...picked].sort((a,b)=>editorialRank.get(a.id)-editorialRank.get(b.id));const headliners=new Set([...forced.map(p=>p.id),...ranked.filter(p=>!forcedIds.has(p.id)).slice(0,Math.max(0,3-forced.length)).map(p=>p.id)]);const rest=picked.filter(p=>!headliners.has(p.id)),head=picked.filter(p=>headliners.has(p.id));let elapsed=0,idx=0;while(idx<rest.length&&elapsed+rest[idx].seconds<=19.5*3600){elapsed+=rest[idx++].seconds}picked.splice(0,picked.length,...rest.slice(0,idx),...head,...rest.slice(idx))}

 for(const p of picked){const stop=cursor+p.seconds*1000;if(stop>end)break;
 const reserves=unique.filter(x=>x.id!==p.id&&x.seconds<=p.seconds&&x.seconds>=p.seconds-600).sort((a,b)=>b.seconds-a.seconds||hash(a.id)-hash(b.id)).slice(0,5);
 rows.push({id:'theme:'+theme+':'+cursor,start:cursor,end:stop,label:themeNames[theme],mode:'theme',program:p,reserves});cursor=stop}
 if(cursor<end)rows.push({id:'theme-gap:'+cursor,start:cursor,end,label:'Continuidad',mode:'theme',program:null,reserves:[]});
 return rows;
}
let kidsPool=[],kidsChecked=0,kidsRequest=null;
const kidsBlocks=[[0,6,'Animación familiar',['clasicos','aventuras']],[6,9,'Para los más chicos',['preescolar']],[9,12,'Series animadas',['aventuras','preescolar']],[12,14,'Aventuras y comedia',['aventuras']],[14,18,'Dibujos animados',['clasicos','aventuras']],[18,20,'Aprender jugando',['educativo','aventuras']],[20,22,'Animación en familia',['aventuras','clasicos']],[22,24,'Buenas noches',['preescolar','clasicos']]];
const kidsFallback=pool=>pool.filter(p=>['kids-zenon','kids-cleo','kids-llamigos'].includes(p.id)).map(p=>({...p,familySafe:true,kidsGroup:p.id==='kids-llamigos'?'aventuras':'preescolar',kidsSeries:p.id,episode:1}));
function kidsSchedule(pool,day){
 const all=[...kidsPool,...kidsFallback(pool)].filter(p=>p.familySafe===true&&Number.isFinite(p.seconds)&&p.seconds>0&&(p.video||p.url));
 if(!all.length)return [];
 const groups=new Map();for(const p of all){const key=p.kidsSeries||p.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 for(const entries of groups.values())entries.sort((a,b)=>(a.episode||1)-(b.episode||1));
 const dayNumber=Math.floor(day/DAY),cursors=new Map([...groups].map(([id,p])=>[id,((dayNumber%p.length)+p.length)%p.length])),used=new Set(),rows=[];
 for(const [from,to,label,preferred] of kidsBlocks){
 let cursor=day+from*3600000,end=day+to*3600000,turn=0;
 while(cursor<end){
 const remaining=(end-cursor)/1000;
 let choices=[...groups].map(([id,entries])=>({id,p:entries[cursors.get(id)%entries.length]})).filter(x=>x.p.seconds<=remaining);
 if(!choices.length){rows.push({id:'kids-gap:'+cursor,start:cursor,end,label:'Continuidad infantil',mode:'kids',program:null,reserves:[]});break}
 let available=choices.filter(x=>!used.has(x.p.id));if(!available.length){used.clear();available=choices}
 const matching=available.filter(x=>preferred.includes(x.p.kidsGroup));if(matching.length)available=matching;
 const picked=available[(dayNumber+from+turn++)%available.length],p=picked.p,stop=cursor+p.seconds*1000;
 used.add(p.id);cursors.set(picked.id,cursors.get(picked.id)+1);
 const reserves=all.filter(x=>x.id!==p.id&&x.seconds<=p.seconds&&x.seconds>=p.seconds-30).sort((a,b)=>Number(b.kidsGroup===p.kidsGroup)-Number(a.kidsGroup===p.kidsGroup)).slice(0,5);
 rows.push({id:'kids:'+cursor,start:cursor,end:stop,label,mode:'kids',familyOnly:true,program:p,reserves});cursor=stop;
 }
 }
 return rows;
}
function curatedSource(m){
 try{const u=new URL(m.url);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 if(m.provider==='youtube'&&['youtu.be','youtube.com','www.youtube.com'].includes(u.hostname)){const v=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/embed\/([\w-]{11})\/?$/)?.[1];return /^[\w-]{11}$/.test(v||'')?{video:v,key:'yt:'+v}:null}
 if(m.provider==='okru'&&['ok.ru','www.ok.ru'].includes(u.hostname)){const v=u.pathname.match(/^\/(?:video|videoembed)\/(\d+)\/?$/)?.[1];return v?{okVideo:v,url:'https://ok.ru/videoembed/'+v,key:'ok:'+v}:null}
 }catch{}return null;
}
function audioStatus(language){const code=String(language||'').toLowerCase().trim();return /^(es|spa)(?:[-_]|$)/.test(code)?'spanish':!code||/^(und|mul|zxx)$/.test(code)?'unknown':'other'}
async function addCuratedCatalogFilms(wishlist,excluded=[]){
 const rejected=new Set(excluded);pool=pool.filter(p=>!rejected.has(p.video));
 const fold=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 try{const r=await fetch('/api/catalog',{cache:'default',signal:AbortSignal.timeout(12000)});if(!r.ok)return;const data=await r.json();if(!Array.isArray(data.movies))return;
 const audio=new Map();for(const m of data.movies){const source=curatedSource(m);if(source?.video&&m.defaultAudioLanguage)audio.set(source.video,m.defaultAudioLanguage)}
 pool=pool.filter(p=>audioStatus(audio.get(p.video))!=='other').map(p=>({...p,audioStatus:audioStatus(audio.get(p.video))}));
 const seen=new Set(pool.map(p=>p.video?'yt:'+p.video:p.okVideo?'ok:'+p.okVideo:'').filter(Boolean)),extra=[];
 for(const [original,year,...aliases] of wishlist){const names=new Set([original,...aliases].map(fold));const matches=data.movies.filter(m=>m.published!==false&&Number(m.year)===year&&[m.title,m.original,...(Array.isArray(m.aliases)?m.aliases:[])].some(n=>names.has(fold(n)))&&!/mexican[oa]/.test(fold([m.genre,m.country].join(' '))));
 for(const match of matches){const source=curatedSource(match);if(!source||seen.has(source.key)||rejected.has(source.video)||audioStatus(match.defaultAudioLanguage)==='other')continue;
 const seconds=Math.round(Number(match.duration)*60);if(!Number.isFinite(seconds)||seconds<2700||seconds>14400)continue;
 const duplicate=pool.some(p=>names.has(fold(p.title.replace(/ \(\d{4}\)$/,'')))&&p.title.endsWith('('+year+')'));if(duplicate)break;
 const {key,...media}=source;seen.add(key);extra.push({id:'curated-'+key.replace(':','-'),title:match.title+' ('+year+')',genre:match.genre||themeNames[themeMode],seconds,...media,source:match.url,headline:true,audioStatus:audioStatus(match.defaultAudioLanguage)});break}
 }if(extra.length)pool=[...extra,...pool];pool.sort((a,b)=>Number(b.audioStatus==='spanish')-Number(a.audioStatus==='spanish'));
 }catch{/* Existing curated library is retained. */}
}
async function loadKids(){if(kidsChecked&&Date.now()-kidsChecked<DAY)return;if(kidsRequest)return kidsRequest;kidsRequest=(async()=>{try{const r=await fetch('/api/central-kids',{cache:'no-cache',signal:AbortSignal.timeout(35000)});if(!r.ok)return;const d=await r.json();const p=(d.programs||[]).filter(x=>x.familySafe===true&&x.id&&x.title&&/^[\\w-]{11}$/.test(x.video)&&Number.isFinite(x.seconds)&&x.seconds>0);if(p.length){kidsPool=p;musicScheduleCache.clear();kidsChecked=Date.now()}else kidsChecked=Date.now()-DAY+300000}catch{}})();try{await kidsRequest}finally{kidsRequest=null}}

function musicOrder(seed){const h=id=>{let n=2166136261;for(const c of seed+'|'+id){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}return n>>>0};return [...musicPool].sort((a,b)=>h(a.id)-h(b.id)||a.id.localeCompare(b.id))}
function fillMusic(start,end,allDay=false,used=new Set()){
 const rows=[],order=musicOrder(String(dayStart(start))),label=allDay?'Music 90s/2000s':'Continuidad musical';let cursor=start;
 while(cursor<end&&order.length){
 const remaining=(end-cursor)/1000;
 const candidates=order.filter(p=>!used.has(p.id)&&(allDay||p.seconds<=remaining));
 if(!candidates.length){if(used.size&&order.some(p=>allDay||p.seconds<=remaining)){used.clear();continue}if(!allDay&&remaining>=30){const p=order.filter(x=>!used.has(x.id)).sort((a,b)=>a.seconds-b.seconds)[0]||order[0];rows.push({id:'music:'+cursor,start:cursor,end,label,mode:'music',program:p,reserves:[]});cursor=end}break}
 let p=candidates[0];
 if(!allDay&&remaining<=2400){
  const choices=order.filter(x=>!used.has(x.id)&&x.seconds<=remaining),limit=Math.floor(remaining),reachable=new Map([[0,null]]);
  for(const x of choices){for(const n of [...reachable.keys()].sort((a,b)=>b-a)){const sum=n+x.seconds;if(sum<=limit&&!reachable.has(sum))reachable.set(sum,{previous:n,program:x});}if(reachable.has(limit))break}
  const best=Math.max(...reachable.keys());if(best>0){let k=best;while(reachable.get(k)){const hit=reachable.get(k);p=hit.program;k=hit.previous}}
 }
 const stop=Math.min(end,cursor+p.seconds*1000);used.add(p.id);
 rows.push({id:'music:'+cursor,start:cursor,end:stop,label,mode:'music',program:p,reserves:order.filter(x=>x.id!==p.id&&x.seconds>=Math.min(p.seconds,remaining)&&x.seconds<=remaining).slice(0,5)});cursor=stop;
 }
 if(cursor<end)rows.push({id:'continuity:'+cursor,start:cursor,end,label:'Continuidad',program:null,reserves:[]});
 return rows
}
function schedule(pool,t){const day=dayStart(t);if(musicScheduleCache.has(day))return musicScheduleCache.get(day);const used=new Set();let rows=themeMode?themeSchedule(pool,day,themeMode):kidsMode?kidsSchedule(pool,day):musicMode?fillMusic(day,day+DAY,true,used):(publishedPlan?.rows.filter(r=>r.start>=day&&r.start<day+DAY)||[]).flatMap(r=>!r.program&&!r.familyOnly&&r.mode!=='series'&&musicPool.length?fillMusic(r.start,r.end,false,used):[r]);if(rows.length)musicScheduleCache.set(day,rows);return rows}
let musicCheckedAt=0,musicRequest=null;
async function loadMusic(){if(musicPool.length&&Date.now()-musicCheckedAt<DAY)return;if(musicRequest)return musicRequest;musicRequest=(async()=>{try{let r;try{r=await fetch('/api/central-music',{cache:'no-cache',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error()}catch{r=await fetch('/central-music.json',{cache:'no-cache',signal:AbortSignal.timeout(7000)})}if(!r.ok)return;const d=await r.json(),p=(d.programs||[]).filter(x=>x.id&&x.title&&/^[\w-]{11}$/.test(x.video)&&Number.isFinite(x.seconds)&&x.seconds>10);if(p.length){musicCheckedAt=Date.now();if(JSON.stringify(p)!==JSON.stringify(musicPool)){musicPool=p;musicScheduleCache.clear()}}}catch{}})();try{await musicRequest}finally{musicRequest=null}}

function alternatives(pool,slot,offset,blocked){if(slot.program?.seriesId)return [];return (slot.reserves||[]).filter(p=>!blocked.has(p.id)&&p.seconds>offset+5&&p.seconds*1000<=slot.end-slot.start)}
function at(pool,t){return schedule(pool,t).find(s=>t>=s.start&&t<s.end)}
// Expose pure scheduler for deterministic validation; no player is created in the test path.
if(typeof document==='undefined'){globalThis.CentralSchedule={schedule,at,alternatives,dayStart,themeSchedule};return}
let pool=[],health={checks:{},incidents:[]},slot=null,current=null,token=0,video=null,okFrame=null,okMuted=null,okLoadTimer=null,yt=null,ytPromise=null,timer=null,watch=null,muted=true,gesture=false,lastProgress=0,lastPosition=-1,attempts=new Map(),localBlocked=new Set(),notes=[],days=[],expanded=false,clockDelta=0,lastRetry=0;
const now=()=>Date.now()+clockDelta;
function note(msg){notes.unshift(clock(now())+' · '+msg);notes=notes.slice(0,40);console.info('[Central]',msg);report()}
function report(){/* Central health and incidents remain in GitHub supervisor records. */}
function blocked(){return new Set([...localBlocked,...Object.entries(health.checks||{}).filter(([,v])=>v.status==='blocked').map(([id])=>id)])}
async function refreshPlan(){if(kidsMode||themeMode)return;try{const r=await fetch('/central-plan.json',{cache:'no-cache',signal:AbortSignal.timeout(7000)});if(!r.ok)return;const p=await r.json();if(p.version!==2||p.channel!=='cinemate-central'||!Array.isArray(p.rows)||!p.rows.length||!Number.isFinite(p.from)||!Number.isFinite(p.to)||p.rows[0].start!==p.from||p.rows.at(-1).end!==p.to||p.rows.some((r,i)=>r.end<=r.start||(i&&r.start!==p.rows[i-1].end)))return;if(!publishedPlan||JSON.stringify(p.rows)!==JSON.stringify(publishedPlan.rows))musicScheduleCache.clear();publishedPlan=p;if(days.length){const selected=$('day').value;populateDays();if(days.includes(Number(selected)))$('day').value=selected;renderGuide();if(!slot||now()>=slot.end||at(pool,now())?.program?.id!==slot.program?.id)void tick(true)}}catch(_){} }
function populateDays(){days=[];$('day').replaceChildren();const first=dayStart(now()),count=publishedPlan?Math.min(14,Math.max(1,Math.ceil((publishedPlan.to-first)/DAY))):7;for(let i=0;i<count;i++){const t=first+i*DAY;days.push(t);const o=document.createElement('option');o.value=String(t);o.textContent=fmt(t,{weekday:'long',day:'numeric',month:'long'});$('day').append(o)}}
async function refreshHealth(){void refreshPlan();if(kidsMode)void loadKids();else if(!themeMode)void loadMusic();try{const r=await fetch('/central-health.json',{cache:'no-store',signal:AbortSignal.timeout(7000)});if(r.ok){const d=await r.json();if(d&&typeof d.checks==='object'){health=d;report();if(current&&blocked().has(current.id)){note('El supervisor central excluyó '+current.title);void choose(true)}}}}catch(_){/* retain last known snapshot */}}
function loadYT(){if(window.YT?.Player)return Promise.resolve(window.YT);if(!ytPromise)ytPromise=new Promise((resolve,reject)=>{const s=document.createElement('script'),t=setTimeout(()=>{s.remove();ytPromise=null;reject(Error('API YouTube sin respuesta'))},12000);window.onYouTubeIframeAPIReady=()=>{clearTimeout(t);resolve(window.YT)};s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{clearTimeout(t);s.remove();ytPromise=null;reject(Error('API YouTube no disponible'))};document.head.append(s)});return ytPromise}
function clearPlayer(){token++;clearInterval(watch);clearTimeout(timer);clearTimeout(okLoadTimer);okFrame=null;okMuted=null;try{yt?.destroy()}catch(_){}yt=null;if(video){video.pause();video.removeAttribute('src');video.load()}video=null;$('media').replaceChildren();$('stage').classList.remove('youtube-source');$('bug').hidden=true}
function showSlate(msg){clearPlayer();$('slate').hidden=false;$('slateText').textContent=msg;$('state').textContent='AL AIRE';current=null;notifyHost({ready:false,title:channelName})}
function updateTitle(){if(!slot)return;const future=at(pool,slot.end+10);$('now').textContent=current?.title||slot.program?.title||channelName;$('watchTitle').textContent=$('now').textContent;notifyHost({title:$('now').textContent,nextTitle:future?.program?.title||'Continuidad',nextTime:clock(slot.end)});$('next').textContent='Ahora · '+clock(slot.start)+' – '+clock(slot.end)+' | A continuación: '+(future?.program?.title||'Continuidad institucional')+' · '+clock(slot.end);const p=current||slot.program;$('credit').textContent=p?.url&&/CC BY/i.test(p.license||'')?p.license:'';renderGuide()}
function boundary(){clearTimeout(timer);timer=setTimeout(()=>void tick(),Math.max(100,slot.end-now()+100))}
function slate(msg){showSlate(msg);updateTitle();boundary()}
function fail(id,reason){if(!current||id!==token||!slot)return;const p=current,n=(attempts.get(p.id)||0)+1;attempts.set(p.id,n);note(p.title+' — '+reason+(n===1?' · reintento':' · sustituido'));if(n===1&&!blocked().has(p.id)){void play(p);return}localBlocked.add(p.id);void choose(true)}
function progress(t){if(Number.isFinite(t)&&Math.abs(t-lastPosition)>.2){lastPosition=t;lastProgress=Date.now()}}
function reportPortalAudio(id){if(!portalHost)return;setTimeout(()=>{if(id!==token||portalPaused)return;try{if(yt)muted=yt.isMuted();else if(video)muted=video.muted;else return;notifyHost({muted,volume:portalVolume,audioBlocked:muted&&!portalWantedMuted})}catch(_){}},450)}
function playing(id){if(id!==token)return;if(portalHost){if(!portalWantedMuted&&muted&&!portalAudioRetry){portalAudioRetry=true;muted=false;try{if(yt){yt.setVolume(portalVolume);yt.unMute()}else if(video){video.volume=portalVolume/100;video.muted=false}}catch(_){}}reportPortalAudio(id)}$('slate').hidden=true;$('bug').hidden=false;$('state').textContent='AL AIRE';lastProgress=Date.now();notifyHost({ready:true,title:current?.title||channelName})}
function endEarly(id){if(id!==token)return;note((current?.title||'Contenido')+' terminó antes del próximo horario.');if(now()>=slot.end){void tick(true);return}slate('Continuamos a las '+clock(slot.end)+'.')}
function guardedPlay(id){if(id!==token||portalPaused)return;if(okFrame){if(okMuted!==muted){okMuted=muted;okFrame.src=okEmbedUrl(current,Math.max(0,(now()-slot.start)/1000))}return}if(video){video.muted=muted;if(portalHost)video.volume=portalVolume/100;video.play().catch(e=>{if(id!==token)return;if(e.name==='NotAllowedError'){if(!video.muted){muted=true;notifyHost({muted:true,...(portalHost?{volume:portalVolume,audioBlocked:!portalWantedMuted}:{})});guardedPlay(id)}}else fail(id,'Error de reproducción')})}else if(yt){try{if(portalHost)yt.setVolume(portalVolume);muted?yt.mute():yt.unMute();yt.playVideo()}catch(_){}}}
function okEmbedUrl(p,offset){const u=new URL('https://ok.ru/videoembed/'+p.okVideo);u.searchParams.set('autoplay','1');u.searchParams.set('muted',muted?'1':'0');u.searchParams.set('fromTime',String(Math.floor(offset)));return u.href}
async function play(p){clearPlayer();if(portalHost){muted=portalWantedMuted;portalAudioRetry=false}current=p;const id=token,offset=Math.max(0,(now()-slot.start)/1000);if(offset>=p.seconds-1){slate('Próximo programa a las '+clock(slot.end));return}
 notifyHost({ready:false});$('state').textContent='SINTONIZANDO';$('slate').hidden=false;$('slateText').textContent='Cargando '+p.title+'…';updateTitle();boundary();lastProgress=Date.now();lastPosition=-1;let retriedMuted=false;
 if(themeMode&&/^\d+$/.test(p.okVideo||'')){
 const frame=document.createElement('iframe');okFrame=frame;okMuted=muted;frame.title=p.title;frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='no-referrer';frame.addEventListener('pointerenter',signalViewerActivity);frame.addEventListener('focus',signalViewerActivity);
 frame.addEventListener('load',()=>{if(id!==token||okFrame!==frame)return;clearTimeout(okLoadTimer);$('slate').hidden=true;$('bug').hidden=false;$('state').textContent='AL AIRE';notifyHost({ready:true,title:p.title})},{once:true});
 frame.addEventListener('error',()=>{if(id===token)fail(id,'OK.ru no disponible')});okLoadTimer=setTimeout(()=>{if(id===token)fail(id,'OK.ru no respondió')},25000);
 frame.src=okEmbedUrl(p,offset);if(cineMateTV)frame.tabIndex=-1;$('media').append(frame);
 // Cross-origin iframe: no verified playback or seek events. Keep clock boundaries, not a false progress watchdog.
 return;
 }
 if(p.video){$('stage').classList.add('youtube-source');try{const YT=await loadYT();if(id!==token)return;const frame=document.createElement('iframe'),u=new URL('https://www.youtube.com/embed/'+p.video);for(const [k,v] of Object.entries({enablejsapi:'1',origin:location.origin,autoplay:'1',mute:muted?'1':'0',controls:themeMode&&!(cineMateTV)?'1':'0',...(cineMateTV?{disablekb:'1'}:{}),...(themeMode?{hl:'es-419',cc_lang_pref:'es'}:{}),playsinline:'1',fs:'0',start:String(Math.floor(Math.max(0,(now()-slot.start)/1000)))}))u.searchParams.set(k,v);frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');frame.src=u.href;frame.title=p.title;frame.allow='autoplay; encrypted-media; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';if(cineMateTV)frame.tabIndex=-1;$('media').append(frame);
 frame.addEventListener('pointerenter',signalViewerActivity);
 frame.addEventListener('focus',signalViewerActivity);
 yt=new YT.Player(frame,{events:{onReady:e=>{if(id!==token)return;try{e.target.seekTo(Math.max(0,(now()-slot.start)/1000),true);if(portalHost)e.target.setVolume(portalVolume);muted?e.target.mute():e.target.unMute();e.target.playVideo()}catch(_){}},onAutoplayBlocked:()=>{if(id!==token)return;if(portalHost){if(!muted){muted=true;notifyHost({muted:true,volume:portalVolume,audioBlocked:!portalWantedMuted});guardedPlay(id)}return}if(!retriedMuted){retriedMuted=true;muted=true;notifyHost({muted:true});guardedPlay(id)}},onStateChange:e=>{if(id!==token)return;if(e.data===1){retriedMuted=false;playing(id)}else if(e.data===0)endEarly(id);else if(e.data===2){if(cineMateTV){try{e.target.seekTo(Math.max(0,(now()-slot.start)/1000),true);e.target.playVideo()}catch(_){}}else signalViewerActivity()}},onError:e=>fail(id,'YouTube '+e.data)}})
 }catch(e){fail(id,e.message||'YouTube no disponible');return}}
 else{const v=document.createElement('video');video=v;v.playsInline=true;v.autoplay=true;v.controls=false;v.muted=muted;v.preload='auto';v.src=p.url;$('media').append(v);v.addEventListener('loadedmetadata',()=>{if(id!==token)return;try{const target=Math.max(0,(now()-slot.start)/1000);if(target>=v.duration){endEarly(id);return}v.currentTime=target}catch(_){}guardedPlay(id)});v.addEventListener('playing',()=>playing(id));v.addEventListener('timeupdate',()=>progress(v.currentTime));v.addEventListener('error',()=>fail(id,'Error multimedia'));v.addEventListener('ended',()=>endEarly(id))}
 watch=setInterval(()=>{if(id!==token)return;if(document.hidden){lastProgress=Date.now();return}try{if(yt){const state=yt.getPlayerState();if(state===1)progress(yt.getCurrentTime());if(state===2){if(Date.now()-lastRetry>12000){lastRetry=Date.now();guardedPlay(id)}lastProgress=Date.now();return}}if(video){progress(video.currentTime);if(video.paused&&video.readyState>=2){if(Date.now()-lastRetry>12000){lastRetry=Date.now();guardedPlay(id)}lastProgress=Date.now();return}}if(Date.now()-lastProgress>35000)fail(id,'Sin avance durante 35 segundos')}catch(_){if(Date.now()-lastProgress>35000)fail(id,'Reproductor sin respuesta')}},5000)
}
async function choose(replace=false){if(!slot)return;if(!slot.program){slate('Siguiente programa a las '+clock(slot.end));return}const bad=blocked(),offset=Math.max(0,(now()-slot.start)/1000);let p=!bad.has(slot.program.id)?slot.program:null;if(replace&&current&&bad.has(current.id))p=null;if(p&&p.seconds<=offset+1)p=null;if(!p)p=alternatives(pool,slot,offset,bad)[0];if(!p){slate('Continuamos a las '+clock(slot.end));return}await play(p)}
async function tick(force=false){if(portalPaused)return;const s=at(pool,now());if(!s){slot=null;showSlate('Continuidad de '+channelName);return}if(!force&&slot?.start===s.start){boundary();return}slot=s;attempts.clear();localBlocked.clear();await choose()}
function renderGuide(){if(!pool.length||!days.length||$('programming').hidden)return;const d=Number($('day').value)||days[0];$('guide').replaceChildren();for(const s of schedule(pool,d)){const row=document.createElement('div');row.className='guide-row'+(slot?.start===s.start?' current':'');const time=document.createElement('time');time.textContent=clock(s.start);const info=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('small');const p=slot?.start===s.start&&current?current:s.program;title.textContent=s.label+' · '+(p?.title||(s.mode==='series'?'Capítulo pendiente':'Continuidad'))+(p?.seriesId?' · T'+p.season+' · Capítulo '+p.episode:'');if(slot?.start===s.start){desc.textContent='AHORA';info.append(title,desc)}else info.append(title);row.append(time,info);$('guide').append(row)}}
if(musicMode||kidsMode||themeMode){document.title=channelName;document.querySelector('#bug strong').textContent=musicMode?'CineMATE Music':channelName;document.querySelector('#slate strong').textContent=channelName;$('watchTitle').textContent=channelName}
const query=new URLSearchParams(location.search),embed=window.self!==window.top&&query.get('embed')==='1',portalOrigins=new Set(['https://info-gran-chaco.pages.dev','https://nuevochacodiariodigital.pages.dev','https://otro-chaco.pages.dev','https://otrochaco.com.ar','https://www.otrochaco.com.ar','https://comunicanea-plus.pages.dev']),portalOrigin=query.get('parent')||'',portalHost=embed&&musicMode&&query.get('host')==='portal'&&portalOrigins.has(portalOrigin),hosted=embed&&(query.get('host')==='tv'||portalHost);let portalPaused=false,portalVolume=100,portalWantedMuted=true,portalAudioRetry=false;const hostOrigin=portalHost?portalOrigin:location.origin;if(embed)document.body.classList.add('embedded');if(hosted){document.body.classList.add('hosted');muted=query.get('mute')!=='0';portalWantedMuted=muted;window.addEventListener('message',e=>{if(e.origin!==hostOrigin||e.source!==window.parent||e.data?.type!=='central-command')return;if(portalHost){if(e.data.action==='audio'){if(typeof e.data.muted==='boolean')portalWantedMuted=e.data.muted;if(Number.isFinite(e.data.volume))portalVolume=Math.max(0,Math.min(100,e.data.volume));muted=portalWantedMuted;if(!portalPaused){try{if(yt?.getPlayerState()===1){yt.setVolume(portalVolume);muted?yt.mute():yt.unMute();reportPortalAudio(token)}else guardedPlay(token)}catch(_){guardedPlay(token)}}return}if(e.data.action==='pause'){portalPaused=true;clearPlayer();notifyHost({ready:false,paused:true});return}if(e.data.action==='play'){if(portalPaused){portalPaused=false;void tick(true)}else guardedPlay(token);return}return}if(e.data.action==='audio'){muted=Boolean(e.data.muted);guardedPlay(token)}if(e.data.action==='remote')document.body.classList.toggle('host-remote',Boolean(e.data.visible));if(e.data.action==='reconnect'){attempts.clear();localBlocked.clear();void tick(true)}if(e.data.action==='guide'){const rows=schedule(pool,now()).map(r=>({start:r.start,end:r.end,label:r.label,title:r.program?.title||'Continuidad'}));notifyHost({guideRows:rows})}})}function notifyHost(data){if(hosted)window.parent.postMessage({type:'central-status',...data},hostOrigin)}$('guideToggle').onclick=async()=>{const panel=$('programming');if(document.fullscreenElement===$('stage')){try{await document.exitFullscreen()}catch(_){return}}if(expanded){expanded=false;$('stage').classList.remove('expanded');syncFullscreen()}panel.hidden=!panel.hidden;$('guideToggle').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden){renderGuide();panel.scrollIntoView({block:'nearest',behavior:'smooth'})}};$('day').onchange=renderGuide;$('sound').onclick=()=>{gesture=true;muted=!muted;$('sound').title=muted?'Activar sonido':'Silenciar';$('sound').setAttribute('aria-label',$('sound').title);$('sound').setAttribute('aria-pressed',String(!muted));guardedPlay(token)};$('reconnect').onclick=()=>{gesture=true;attempts.clear();localBlocked.clear();void tick(true)};
const cineMateTV=!embed||query.get('host')==='tv';
// The local TV controls stay interactive when the programme switches providers.
if(cineMateTV){
 const style=document.createElement('style');
 style.textContent='#media iframe{pointer-events:none!important}';
 document.head.append(style);
}
const remote=$('remote'),remoteToggle=$('remoteToggle');let remoteTimer;
let lastViewerActivity=0;function signalViewerActivity(){const t=Date.now();if(t-lastViewerActivity<150)return;lastViewerActivity=t;if(hosted)notifyHost({activity:true});else showRemote()}
function showRemote(){clearTimeout(remoteTimer);remote.classList.add('is-open');remoteToggle.setAttribute('aria-expanded','true');remoteTimer=setTimeout(()=>{if(!remote.querySelector(':focus-visible'))hideRemote();else showRemote()},6000)}
function hideRemote(){clearTimeout(remoteTimer);remote.classList.remove('is-open');remoteToggle.setAttribute('aria-expanded','false')}
remoteToggle.onclick=()=>{showRemote()};remote.addEventListener('pointerenter',showRemote);remote.addEventListener('pointerleave',()=>{clearTimeout(remoteTimer);remoteTimer=setTimeout(hideRemote,1500)});remote.addEventListener('focusin',showRemote);remote.addEventListener('focusout',()=>{clearTimeout(remoteTimer);remoteTimer=setTimeout(()=>{if(!remote.contains(document.activeElement))hideRemote()},1800)});
const screen=$('screen');
screen.addEventListener('pointermove',signalViewerActivity,{passive:true});
screen.addEventListener('pointerenter',signalViewerActivity,{passive:true});
screen.addEventListener('pointerdown',signalViewerActivity,{passive:true});
screen.addEventListener('focusin',signalViewerActivity);
window.addEventListener('blur',()=>{setTimeout(()=>{const frame=document.activeElement;if(!document.hidden&&frame?.tagName==='IFRAME'&&$('media').contains(frame))signalViewerActivity()},0)});
function syncFullscreen(){const on=Boolean(document.fullscreenElement===$('stage')||expanded);$('fullscreen').title=on?'Salir de pantalla completa':'Pantalla completa';$('fullscreen').setAttribute('aria-label',$('fullscreen').title)}
$('fullscreen').onclick=async()=>{const stage=$('stage');if(document.fullscreenElement===stage){await document.exitFullscreen();return}if(expanded){expanded=false;stage.classList.remove('expanded');syncFullscreen();return}try{if(stage.requestFullscreen){await stage.requestFullscreen();if(document.fullscreenElement===stage){syncFullscreen();return}}}catch(_){}expanded=true;stage.classList.add('expanded');syncFullscreen()};
document.addEventListener('fullscreenchange',syncFullscreen);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded){expanded=false;$('stage').classList.remove('expanded');syncFullscreen()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&slot&&now()>=slot.end)void tick();else if(!document.hidden&&current){lastProgress=Date.now();try{const t=(now()-slot.start)/1000;if(video&&Math.abs(video.currentTime-t)>10&&t<video.duration)video.currentTime=t;else if(yt&&yt.getPlayerState()===1&&Math.abs(yt.getCurrentTime()-t)>15&&t<current.seconds)yt.seekTo(t,true)}catch(_){}}});
(async()=>{try{const before=Date.now(),r=await fetch(themeMode?'/theme-pool.json':'/central-pool.json',{cache:'no-cache',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Catálogo no disponible');const stamp=Date.parse(r.headers.get('Date')||'');if(Number.isFinite(stamp)&&Math.abs(stamp-before)<600000)clockDelta=stamp-(before+Date.now())/2;const d=await r.json(),themeIds=new Set(themeMode?(d.channels?.[themeMode]||[]):[]);pool=(d.programs||[]).filter(p=>(!themeMode||themeIds.has(p.id))&&p.id&&p.title&&p.genre&&Number.isFinite(p.seconds)&&p.seconds>0&&(p.video||p.url));if(themeMode){const order=new Map((d.channels?.[themeMode]||[]).map((id,i)=>[id,i]));pool.sort((a,b)=>order.get(a.id)-order.get(b.id));await addCuratedCatalogFilms(d.catalogWishlist?.[themeMode]||[],d.audioExcludedVideos||[]);}if(!pool.length)throw Error('Sin contenidos habilitados');if(kidsMode){void loadKids().then(()=>{if(kidsPool.length){populateDays();void tick(true)}})}else if(!themeMode)await loadMusic();await refreshPlan();populateDays();await refreshHealth();await tick();setInterval(refreshHealth,60000);setInterval(()=>{if(slot&&now()>=slot.end)void tick()},5000)}catch(e){showSlate('No pudimos cargar la programación. Actualizá la página.');note(e.message)}})();
})();
