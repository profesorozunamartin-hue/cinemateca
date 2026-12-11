// CineMATE: independent, deterministic linear programming engine.
export const DAY=86400000, AR=10800000;
export const dayStart=t=>Math.floor((t-AR)/DAY)*DAY+AR;
export const dayOf=t=>new Date(t-AR).getUTCDay();
const clock=s=>{if(s==='24:00')return 1440;const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(s||'');if(!m)throw Error('Horario inválido: '+s);return +m[1]*60+ +m[2]};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const sort=(p,seed)=>[...p].sort((a,b)=>hash(seed+'|'+a.id)-hash(seed+'|'+b.id)||(a.id<b.id?-1:a.id>b.id?1:0));
const arr=x=>Array.isArray(x)?x:[];
const matches=(p,r)=>!p.seriesId&&(!r.kinds?.length||r.kinds.includes(p.kind))&&(!r.genres?.length||r.genres.some(g=>p.tags.includes(norm(g))))&&(!r.familyOnly||p.familySafe===true);
function media(p){if(p.video&&/^[A-Za-z0-9_-]{11}$/.test(p.video))return 'yt:'+p.video;if(typeof p.url==='string'&&/^https:\/\/[^ ]+$/i.test(p.url))return 'url:'+p.url;return ''}
function unique(p){return p.seriesId?'episode:'+p.seriesId+':'+p.season+':'+p.episode:p.workId?'work:'+p.workId:p.kind==='film'?'film:'+norm(p.title)+':'+String(p.year||''):media(p)}
export function normalizeInventory(items,checks={}){
 const out=[],ids=new Set(),sources=new Set(),episodes=new Set();
 for(const raw of arr(items)){
  if(!raw||raw.approved!==true)continue;
  if(typeof raw.id!=='string'||!raw.id||ids.has(raw.id)||typeof raw.title!=='string'||!raw.title.trim()||!media(raw))throw Error('Contenido aprobado inválido o duplicado: '+raw.id);
  const actual=checks[raw.id]?.seconds,seconds=Number.isInteger(actual)&&actual>0?actual:Number(raw.seconds??Number(raw.duration)*60);
  if(!Number.isInteger(seconds)||seconds<=0||seconds>86400)throw Error('Duración inválida: '+raw.id);
  const kind=raw.kind||'film';if(!['film','episode','documentary','music','short','promo','ident','ad','reserve'].includes(kind))throw Error('Tipo inválido: '+raw.id);
  const year=raw.year||(kind==='music' ? raw.title.match(/\((\d{4})\)\s*$/)?.[1] : undefined);
  const p={...raw,year,kind,seconds,tags:[...new Set([...arr(raw.tags),...String(raw.genre||'').split(/[,;|·/]/)].map(norm).filter(Boolean))]};
  if(kind==='episode'){if(!p.seriesId||!Number.isInteger(p.season)||p.season<1||!Number.isInteger(p.episode)||p.episode<1)throw Error('Episodio sin orden explícito: '+p.id);const key=unique(p);if(episodes.has(key))throw Error('Episodio duplicado: '+key);episodes.add(key)}else if(p.seriesId)throw Error('seriesId reservado a episodios: '+p.id);
  if(sources.has(media(p)))throw Error('Fuente duplicada: '+p.id);
  ids.add(p.id);sources.add(media(p));out.push(p);
 }
 for(const seriesId of new Set(out.filter(p=>p.seriesId).map(p=>p.seriesId))){const e=out.filter(p=>p.seriesId===seriesId).sort((a,b)=>a.season-b.season||a.episode-b.episode);for(let i=0;i<e.length;i++){const p=e[i],q=e[i-1];if(!q?(p.season!==1||p.episode!==1):p.season===q.season?p.episode!==q.episode+1:p.season!==q.season+1||p.episode!==1)throw Error('Faltan episodios en '+seriesId+' antes de T'+p.season+' E'+p.episode)}}
 return out.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
}
function validate(config){
 if(!config||typeof config.id!=='string'||!config.id||!Number.isInteger(config.horizonDays)||config.horizonDays<1||config.horizonDays>31)throw Error('Configuración de canal inválida');
 const ids=new Set();for(const r of arr(config.rules)){if(!r.id||ids.has(r.id))throw Error('Regla duplicada');ids.add(r.id);if(!['random','series','filler'].includes(r.mode)||clock(r.start)>=clock(r.end)||!arr(r.days).length||r.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('Regla inválida: '+r.id);if(r.mode==='series'&&!Array.isArray(r.seriesIds))throw Error('Falta seleccionar series: '+r.id)}
 for(let w=1;w<=2;w++)for(let d=0;d<7;d++){let end=0;for(const r of arr(config.rules).filter(r=>r.days.includes(d)&&(!r.weeks?.length||r.weeks.includes(w))).sort((a,b)=>clock(a.start)-clock(b.start))){if(clock(r.start)<end)throw Error('Horarios superpuestos: '+r.id);end=clock(r.end)}}
}
const cycleWeek=(config,t)=>((Math.floor((dayStart(t)-Date.parse((config.cycleAnchor||'2026-12-07')+'T00:00:00-03:00'))/(7*DAY))%2)+2)%2+1;
const activeRule=(r,config,t)=>r.days.includes(dayOf(t))&&(!r.weeks?.length||r.weeks.includes(cycleWeek(config,t)));
function windows(config,t){const d=dayOf(t),out=[];let last=0;for(const r of arr(config.rules).filter(r=>activeRule(r,config,t)).sort((a,b)=>clock(a.start)-clock(b.start))){const a=clock(r.start),b=clock(r.end);if(a>last)out.push({id:'gap',label:'Continuidad',mode:'filler',start:last,end:a});out.push({...r,start:a,end:b});last=b}if(last<1440)out.push({id:'gap',label:'Continuidad',mode:'filler',start:last,end:1440});return out}
const fillerKinds=new Set(['promo','ident','ad','reserve']);
const seenAt=(memory,key)=>Number(memory.recent[key]||-Infinity);
// Editorial tiers are not numerical ratings. Unknown titles remain unreviewed (tier 1).
const editorialTier=(p,config)=>p.kind==='film'?(config.editorialQuality?.[p.id]?.tier??1):1;
const editorialEligible=(p,r,config)=>editorialTier(p,config)>=0&&(!r.id.startsWith('central-')||editorialTier(p,config)>=1);
const editorialSort=(list,seed,r,config)=>sort(list,seed).sort((a,b)=>{
 const quality=editorialTier(b,config)-editorialTier(a,config);if(quality)return quality;
 if(!r.preferYears)return 0;
 const inEra=p=>+p.year>=r.preferYears[0]&&+p.year<=r.preferYears[1];
 const modern=p=>+p.year>=1970&&+p.year<=2010;
 return Number(inEra(b))-Number(inEra(a))||Number(modern(b))-Number(modern(a))
});
function snapshot(p){const {id,title,kind,seconds,genre,tags,seriesId,season,episode,video,url,source,license,publisher,workId,familySafe,year}=p;return {id,title,kind,seconds,genre:genre||tags.join(', '),tags,seriesId,season,episode,video,url,source,license,publisher,workId,familySafe,year}}
function row(config,rule,start,end,p,reserves=[]){return {id:config.id+':'+start,start,end,label:rule.label||rule.id,ruleId:rule.id,mode:rule.mode,familyOnly:rule.familyOnly===true,program:p?snapshot(p):null,reserves:reserves.map(snapshot)}}
function record(memory,r,status='elapsed'){
 if(!r.program||status==='missed')return;
 const p=r.program;if(p.seriesId){const k=unique(p);memory.episodes[k]=r.start;return}
 if(!fillerKinds.has(p.kind))memory.recent[unique(p)]=r.start;
}
function nextEpisode(pool,r,memory){for(const id of r.seriesIds){const episodes=pool.filter(p=>p.seriesId===id).sort((a,b)=>a.season-b.season||a.episode-b.episode);if(!episodes.length)continue;const next=episodes.find(p=>!Object.hasOwn(memory.episodes,unique(p)));if(next)return next}return null}
function filler(pool,r,room,used,seed,config){const candidates=pool.filter(p=>p.seconds<=room&&!used.has(p.id)&&(!r.familyOnly||p.familySafe===true)&&(p.kind!=='ad'||config.allowAds===true&&p.commercialApproved===true&&!p.video));const preferred=candidates.filter(p=>fillerKinds.has(p.kind));return sort(preferred,seed).sort((a,b)=>b.seconds-a.seconds)[0]}
function reservations(pool,p,r,room,memory,now,config){return editorialSort(pool.filter(x=>x.id!==p?.id&&unique(x)!==unique(p||{})&&x.seconds<=room&&!x.seriesId&&matches(x,r)&&editorialEligible(x,r,config)&&!fillerKinds.has(x.kind)&&seenAt(memory,unique(x))<now-(config.noRepeatDays??14)*DAY),now,r,config).slice(0,4)}
function fillWindow(rows,pool,r,start,end,used,config){while(start<end){const p=filler(pool,r,Math.floor((end-start)/1000),used,start,config);if(!p){rows.push(row(config,r,start,end,null));break}const stop=start+p.seconds*1000;rows.push(row(config,{...r,label:'Continuidad'},start,stop,p));used.add(p.id);start=stop}}
export function plan({config,inventory,checks={},state={},from,now=from,outcomes={}}){
 validate(config);if(!Number.isFinite(from)||!Number.isFinite(now)||from!==dayStart(from))throw Error('Inicio debe ser medianoche argentina');
 const pool=normalizeInventory(inventory,checks),eligible=pool.filter(p=>checks[p.id]?.status!=='blocked'), memory={episodes:{...(state.memory?.episodes||{})},recent:{...(state.memory?.recent||{})}},previous=arr(state.rows).sort((a,b)=>a.start-b.start),rows=[],used=new Set();
 const end=from+config.horizonDays*DAY,incidents=[];
 // Archive elapsed slots as elapsed plans, never as independently verified playback.
 // An explicit missed outcome leaves an episode pending; later future slots are rebuilt.
 const archivedThrough=Number(state.archivedThrough||0);
 for(const r of previous){if(r.end<=from&&r.end>archivedThrough)record(memory,r,outcomes[r.id]==='missed'?'missed':'elapsed')}
 // Explicit late corrections can recover a previously archived episode.
 const lateMissedSeries=new Set();for(const [key,t] of Object.entries(memory.episodes))if(outcomes[config.id+':'+t]==='missed'){const p=pool.find(p=>p.seriesId&&unique(p)===key);if(p)lateMissedSeries.add(p.seriesId);delete memory.episodes[key]}
 const baseMemory=JSON.parse(JSON.stringify(memory));
 // Freeze elapsed/in-progress slots. Repair unpublished or future slots at the first affected boundary.
 const missed=previous.filter(r=>r.program?.seriesId&&outcomes[r.id]==='missed');
 const needsRepair=previous.filter(r=>r.start>now&&r.program&&(checks[r.program.id]?.status==='blocked'||lateMissedSeries.has(r.program.seriesId)||missed.some(m=>m.start<r.start&&m.program.seriesId===r.program.seriesId)));
 let cut=config.rebuildFuture||config.scheduleRevision!==state.scheduleRevision?now:Infinity;
 if(needsRepair.length)cut=Math.min(cut,needsRepair[0].start);
 // Past plan remains immutable, and already announced unaffected programming is preserved.
 let cursor=from;
 for(const r of previous){if(r.start<from||r.end>end)continue;const activeRevisionChange=config.scheduleRevision!==state.scheduleRevision&&r.start>now;
  if(r.start!==cursor||activeRevisionChange||r.start>now&&r.start>=cut)break;
  rows.push(r);record(memory,r,outcomes[r.id]==='missed'?'missed':'elapsed');cursor=r.end;
 }
 // Preallocate the 20:00 flagship windows before ordinary daytime/overnight films.
 // Preserve genre, duration, source eligibility and the existing no-repeat interval.
 const primePicks=new Map(),primeReserved=new Set();
 if(config.editorialPrimeReservation===true){
  const windowsToReserve=[];
  for(let d=dayStart(cursor);d<end;d+=DAY)for(const r of windows(config,d)){
   const start=d+r.start*60000,stop=d+r.end*60000;
   if(!r.id.startsWith('central-')||r.mode!=='random'||start<cursor||start<now)continue;
   const candidates=eligible.filter(p=>p.kind==='film'&&p.seconds*1000<=stop-start&&editorialEligible(p,r,config)&&matches(p,r)&&seenAt(memory,unique(p))<start-(config.noRepeatDays??14)*DAY);
   windowsToReserve.push({start,r,candidates});
  }
  // Deal with scarce genres first so broad slots do not take their only reviewed candidate.
  windowsToReserve.sort((a,b)=>a.candidates.filter(p=>editorialTier(p,config)>=2).length-b.candidates.filter(p=>editorialTier(p,config)>=2).length||a.candidates.length-b.candidates.length||a.start-b.start);
  for(const w of windowsToReserve){
   const p=editorialSort(w.candidates.filter(p=>!primeReserved.has(unique(p))),config.id+'|'+w.start,w.r,config)[0];
   if(p){primePicks.set(w.start,p);primeReserved.add(unique(p))}
  }
 }
 for(let d=dayStart(cursor);d<end;d+=DAY){
  used.clear();
  for(const r of windows(config,d)){const originalStart=d+r.start*60000,stop=d+r.end*60000;let start=Math.max(cursor,originalStart);if(start>=stop)continue;
   if(r.mode==='series'){const next=start===originalStart?nextEpisode(pool,r,memory):null;if(next&&checks[next.id]?.status!=='blocked'&&next.seconds*1000<=stop-start&&(!r.familyOnly||next.familySafe===true)){
    const finish=start+next.seconds*1000;const rr=row(config,r,start,finish,next);rows.push(rr);record(memory,rr);start=finish;
   }else if(next){incidents.push({at:start,ruleId:r.id,id:next.id,detail:checks[next.id]?.status==='blocked'?'Episodio pendiente: fuente bloqueada':'Episodio pendiente: duración o clasificación incompatible'})}
    fillWindow(rows,eligible,r,start,stop,used,config);continue;
   }
   if(r.mode==='random'){let count=0;while(start<stop&&count<(r.maxPrograms||Infinity)){
    const room=Math.floor((stop-start)/1000),reserved=p=>config.reservePrimeEra===true&&!r.id.startsWith('central-')&&p.kind==='film'&&+p.year>=1980&&+p.year<=1999&&p.seconds<=7200,base=eligible.filter(p=>!reserved(p)&&(!primeReserved.has(unique(p))||primePicks.get(start)?.id===p.id)&&!used.has(p.id)&&!fillerKinds.has(p.kind)&&p.seconds<=room&&editorialEligible(p,r,config)),fresh=p=>seenAt(memory,unique(p))<start-(config.noRepeatDays??14)*DAY;
    const fallback=r.fallbackGenres?{...r,genres:r.fallbackGenres}:r;
    const pick=list=>editorialSort(list,config.id+'|'+start,r,config)[0];
    let p=base.find(p=>primePicks.get(start)?.id===p.id&&matches(p,r)&&fresh(p))||pick(base.filter(p=>matches(p,r)&&fresh(p)))||pick(base.filter(p=>matches(p,fallback)&&fresh(p)));
    if(!p&&r.allowRepeatWhenExhausted){p=pick(base.filter(p=>matches(p,r)&&seenAt(memory,unique(p))<start-DAY))||pick(base.filter(p=>matches(p,fallback)&&seenAt(memory,unique(p))<start-DAY))}
    if(!p)break;const finish=start+p.seconds*1000;const rr=row(config,r,start,finish,p,reservations(eligible.filter(x=>!primeReserved.has(unique(x))),p,fallback,p.seconds,memory,start,config));rows.push(rr);record(memory,rr);used.add(p.id);start=finish;count++;
   }}
   fillWindow(rows,eligible,r,start,stop,used,config)
  }
 }
 rows.sort((a,b)=>a.start-b.start);if(!rows.length||rows[0].start!==from||rows.at(-1).end!==end||rows.some((r,i)=>r.end<=r.start||i&&r.start!==rows[i-1].end||r.program&&r.program.seconds*1000!==r.end-r.start))throw Error('Grilla no continua; se conserva la publicación anterior');
 return {version:2,scheduleRevision:config.scheduleRevision,channel:config.id,from,to:end,rows,memory:baseMemory,archivedThrough:from,incidents};
}
export function at(plan,t){return arr(plan?.rows).find(r=>r.start<=t&&t<r.end)||null}
export function replacement(slot,checks={},offset=0,excluded=[]){if(!slot||slot.program?.seriesId)return null;const bad=new Set(excluded);return arr(slot.reserves).find(p=>checks[p.id]?.status!=='blocked'&&!bad.has(p.id)&&p.seconds>offset+1&&p.seconds*1000<=slot.end-slot.start)||null}
