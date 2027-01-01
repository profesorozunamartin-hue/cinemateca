'use strict';
const phoneCatalog=window.CineMATEMobileCatalog;
const listHistory=phoneCatalog||window.CineMATEListHistory;
const movieCatalogPage=document.body.dataset.page==='peliculas';
const movieCatalogUrl=(key='')=>'/peliculas.html'+(key?'?genero='+encodeURIComponent(key):'');
const $=id=>document.getElementById(id);
let movies=[],selectedGenre='',detailMovie=null,catalogReady=false,heroStarted=false;
function https(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u:null}catch{return null}}
function player(m){
 // Also exclude the retired source in previously cached catalogs.
 if(m.id==='366d68d0-f05a-439e-b14a-698282cc7229'&&m.provider==='tokyvideo')return null;
 const u=https(m.url);if(!u)return null;
 if(m.provider==='youtube'&&['www.youtube.com','youtube.com','youtu.be'].includes(u.hostname)&&!u.port){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})\/?$/)?.[1];return /^[A-Za-z0-9_-]{11}$/.test(id||'')?{type:'iframe',src:'https://www.youtube.com/embed/'+id}:null}
 if(m.provider==='tokyvideo'&&['tokyvideo.com','www.tokyvideo.com'].includes(u.hostname)&&!u.port&&!u.username&&!u.password){const id=u.pathname.match(/^\/embed\/([1-9]\d{0,14})\/?$/)?.[1];return id?{type:'iframe',src:'https://www.tokyvideo.com/embed/'+id}:null}
 if(m.provider==='okru'&&['ok.ru','www.ok.ru'].includes(u.hostname)){const id=u.pathname.match(/^\/(?:video|videoembed)\/([0-9]+)\/?$/)?.[1];if(id)return {type:'iframe',src:'https://ok.ru/videoembed/'+id};return null}
 if(m.provider==='drive'&&u.hostname==='drive.google.com'){
 const id=u.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||u.searchParams.get('id');if(!id||!/^[\w-]{10,}$/.test(id))return null;const out=new URL('https://drive.google.com/file/d/'+id+'/preview');const key=u.searchParams.get('resourcekey');if(key)out.searchParams.set('resourcekey',key);return {type:'iframe',src:out.href}}
 if(m.provider==='archive'&&u.hostname==='archive.org'){
 const id=u.pathname.match(/^\/(?:details|embed)\/([\w.-]+)\/?$/)?.[1];if(id)return {type:'iframe',src:'https://archive.org/embed/'+id};if(/^\/download\/.+\.(mp4|webm)$/i.test(u.pathname))return {type:'video',src:u.href}}
 if(m.provider==='mega'&&u.hostname==='mega.nz'&&/^\/(?:file|embed)\/[\w-]+$/.test(u.pathname)&&/^#[\w-]+$/.test(u.hash))return {type:'iframe',src:'https://mega.nz'+u.pathname.replace('/file/','/embed/')+u.hash};
 if(m.provider==='dropbox'&&['www.dropbox.com','dropbox.com'].includes(u.hostname)&&/^\/(?:s|scl\/fi)\//.test(u.pathname)){u.searchParams.delete('dl');u.searchParams.set('raw','1');return {type:'video',src:u.href}}
 return null;
}
function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function valid(m){return m&&typeof m.title==='string'&&m.title&&m.id&&player(m)}
const COVER_HOLD_MS=4000,COVER_FADE_MS=800,COVER_READY_TIMEOUT_MS=8000;
const continuitySeen=new Set();
try{for(const key of JSON.parse(sessionStorage.getItem('cm-continuity-films')||'[]'))continuitySeen.add(String(key))}catch(_){}
function continuityWork(m){return searchText(m.title)+'|'+String(m.year||'')}
function rememberContinuity(m){continuitySeen.add(continuityWork(m));try{sessionStorage.setItem('cm-continuity-films',JSON.stringify([...continuitySeen]))}catch(_){}}
function nextContinuityFilm(m){
 const source=pendingCatalog?.movies||movies;
 const candidates=source.filter(x=>x&&String(x.id)!==String(m.id)&&!continuitySeen.has(continuityWork(x))&&valid(x)&&!x.channel&&(x.provider==='youtube'||player(x)?.type==='video'));
 const tags=x=>movieGenres(x).map(genreKey).filter(k=>!/^cine de los anos /.test(k)&&!['cine clasico','cine argentino','cine mexicano','cine mudo'].includes(k));
 const current=new Set(tags(m)),similar=candidates.filter(x=>tags(x).some(t=>current.has(t))),pool=similar.length?similar:candidates;
 return pool.length?pool[Math.floor(Math.random()*pool.length)]:null;
}
function restoreMovieCover(movie,offset=0){
 if(!movie||detailMovie!==movie)return false;
 const screen=$('screen'),source=player(movie);
 if(!source)return false;
 window.CineMATEContinuity?.reset(screen);
 screen.replaceChildren(makePlayerCover(movie,source,offset));
 return true;
}
// A frame load only tells us the provider page arrived. Keep its controls
// behind the existing cover until playback and our own controls are ready.
function watchMovieStart(screen,media,cover,provider){
 const video=media.tagName==='VIDEO',youtube=provider==='youtube';
 const tv=/CineMATE-TV\//.test(navigator.userAgent)||document.documentElement.classList.contains('cm-android-tv');
 const origin=video?'':new URL(media.src).origin;
 const began=performance.now();
 let phase='starting',released=false,seen=false,manual=false;
 let hold,fade,stall,limit,frameLoaded=false;
 const current=()=>media.isConnected&&media.parentNode===screen;
 const bars=()=>video||['guard','header','controls'].every(name=>screen.querySelector(':scope > .cm-captain-'+name));
 function dispose(){
  clearTimeout(hold);clearTimeout(fade);clearTimeout(stall);clearTimeout(limit);
  observer.disconnect();window.removeEventListener('message',message);
  media.removeEventListener('load',loaded);
  for(const type of events)media.removeEventListener(type,native);
 }
 function finish(){
  if(!current())return dispose();
  clearTimeout(limit);clearTimeout(fade);clearTimeout(stall);clearTimeout(hold);
  released=true;
  cover.remove();
  screen.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media}}));
 }
 function check(){
  if(!current())return dispose();
  if(screen.querySelector(':scope > .cm-next-episode:is([data-mode="error"],[data-mode="ended"],[data-mode="stalled"])')){
   cover.remove();dispose();return;
  }
  if(released||fade||cover.parentNode!==screen)return;
  const remaining=6000-(performance.now()-began);
  if(remaining>0){clearTimeout(hold);hold=setTimeout(check,Math.ceil(remaining));return}
  if(!manual&&(!(phase==='playing'||(phase==='paused'&&seen))||!bars()))return;
  cover.classList.add('player-cover-fading');
  cover.setAttribute('aria-hidden','true');cover.inert=true;
  fade=setTimeout(finish,matchMedia('(prefers-reduced-motion: reduce)').matches?0:COVER_FADE_MS);
 }
 function restore(){
  clearTimeout(fade);fade=0;
  cover.classList.remove('player-cover-fading');
  cover.removeAttribute('aria-hidden');cover.inert=false;
  if(cover.parentNode!==screen)screen.append(cover);
 }
 function update(next){
  if(!current())return dispose();
  if(next===phase)return;
  phase=next;
  if(next==='error'||next==='ended'){cover.remove();dispose();return}
  if(next==='waiting'){
   manual=false;
   if(!released){restore();return}
   // tv-stage already protects a stalled TV stream. Ignore brief seeks on PC.
   if(!tv)stall=setTimeout(()=>{
    if(current()&&phase==='waiting'){
     restore();
     limit=setTimeout(()=>{if(current()&&phase==='waiting')finish()},30000);
    }
   },300);
   return;
  }
  clearTimeout(stall);
  if(next==='playing'){seen=true;manual=false}
  if(next==='paused'&&!seen&&!video&&frameLoaded)armManual();
  if(released){
   if(cover.parentNode===screen)finish();
  }else check();
 }
 function message(e){
  if(e.source!==media.contentWindow||e.origin!==origin)return;
  let d=e.data;
  if(typeof d==='string'){try{d=JSON.parse(d)}catch{return}}
  if(youtube){
   const state=d?.event==='onStateChange'?d.info:d?.info?.playerState;
   if(state===1)update('playing');
   else if(state===3)update('waiting');
   else if(state===2)update('paused');
   else if(state===0||d?.event==='onError')update('ended');
   else if(d?.event==='onAutoplayBlocked'&&!seen){manual=true;check()}
  }else{
   const event=d?.event;
   if(['playing','started','resumed'].includes(event))update('playing');
   else if(['buffering','waiting'].includes(event))update('waiting');
   else if(['paused','ended','error'].includes(event))update(event);
  }
 }
 const events=['playing','waiting','pause','ended','error'];
 const native=e=>update(e.type==='pause'?'paused':e.type);
 const observer=new MutationObserver(()=>{
  // The existing integration creates the bars only on a real start.
  if(!video&&!seen&&phase==='starting'&&bars())update('playing');
  else check();
 });
 observer.observe(screen,{childList:true});
 if(video)for(const type of events)media.addEventListener(type,native);
 else{
  window.addEventListener('message',message);
  media.addEventListener('load',loaded,{once:true});
 }
 hold=setTimeout(check,6000);
 // Preserve access to manual Play when autoplay is unavailable. A known
 // buffering state must never be treated as successful playback.
 function fallback(blocked=false){
  if(!current()||released)return;
  if(!blocked&&(phase==='waiting'||video||seen))return;
  if(youtube&&!blocked){
   try{
    const state=window.YT?.get?.(media.id)?.getPlayerState?.();
    if(state===3||state===1)return;
   }catch{}
  }
  manual=true;check();
 }
 function loaded(){
  frameLoaded=true;
  if(!released)armManual();
 }
 function armManual(){
  clearTimeout(limit);
  limit=setTimeout(fallback,Math.max(1500,(youtube?8000:15000)-(performance.now()-began)));
 }
 return fallback;
}
function mountPlayer(m,p,offset=0,autoplay=false,cover=null){
 const progressKey=m.channel?null:'movie:'+String(m.id);
 if(!offset&&progressKey)offset=window.CineMATEProgress?.get(progressKey)?.time||0;
 const screen=$('screen'),n=el(p.type);n.title=m.title;
 const direct=Boolean(cover&&autoplay&&!m.channel&&!/CineMATE-Mobile\//.test(navigator.userAgent)&&
   (m.provider==='youtube'||m.provider==='okru'));
 const phoneCover=Boolean(cover&&autoplay&&!m.channel&&window.CineMATEContinuity?.phoneBrowser===true&&!/CineMATE-Mobile\//.test(navigator.userAgent));
 window.CineMATEBack?.enter('movie-play',()=>restoreMovieCover(m));
 const desktop=cover&&autoplay&&!m.channel&&!phoneCover&&!/CineMATE-Mobile\//.test(navigator.userAgent);
 const coordinated=desktop&&(direct||p.type==='video');
 let manualStart;
 let readyTimer,holdTimer,removeTimer,started=false,watcher=null;
 const cancel=()=>{clearTimeout(readyTimer);clearTimeout(holdTimer);clearTimeout(removeTimer);watcher?.disconnect();watcher=null};
 const clickedAt=Date.now();
 const active=()=>cover&&cover.parentNode===screen&&n.parentNode===screen;
 function reveal(){
  if(started)return;started=true;clearTimeout(readyTimer);
  if(!active()){cancel();return;}
  holdTimer=setTimeout(()=>{
   if(!active())return;
   // A single atomic handoff on mobile: full cover for six seconds, then the player.
   if(phoneCover){cover.remove();cancel();return;}
   cover.classList.add('player-cover-fading');
   cover.setAttribute('aria-hidden','true');cover.inert=true;
   const fade=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:COVER_FADE_MS;
   removeTimer=setTimeout(()=>{if(active())cover.remove();cancel()},fade);
  },Math.max(phoneCover?0:direct?160:0,(phoneCover||desktop?6000:COVER_HOLD_MS)-(Date.now()-clickedAt)));
 }
 if(cover){
  cover.classList.add('player-cover-transition');
  const button=cover.querySelector('.player-cover-play');
  if(button){button.disabled=true;button.hidden=true}
  const loading=cover.querySelector('.player-cover-loading');
  if(loading)loading.hidden=false;
  if(!coordinated&&!phoneCover){
   n.addEventListener(p.type==='iframe'?'load':'playing',reveal,{once:true});
   n.addEventListener('error',reveal,{once:true});
  }
 }
 if(p.type==='iframe'){if(m.provider==='youtube')n.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');n.allow='autoplay; fullscreen';n.allowFullscreen=true;n.referrerPolicy=m.provider==='youtube'?'strict-origin-when-cross-origin':'no-referrer';
  // The official embed may require a second click; iframe load does not prove playback.
  if(autoplay&&['okru','youtube'].includes(m.provider)){const u=new URL(p.src);u.searchParams.set('autoplay','1');if(m.provider==='youtube'&&offset>0)u.searchParams.set('start',String(Math.floor(offset)));n.src=u.href}else n.src=p.src;
 }else{n.controls=true;n.playsInline=true;n.preload='metadata';n.src=p.src;n.addEventListener('loadedmetadata',()=>{if(offset>0&&Number.isFinite(n.duration))n.currentTime=Math.min(offset,n.duration)},{once:true})}
 const continuation=window.CineMATEContinuity,trackable=Boolean(continuation?.prepare(n));
 // Fullscreen belongs to CineMATE so its overlays remain in the same document.
 if(p.type==='iframe')continuation?.ownFullscreen(n);
 if(cover){
  screen.prepend(n);
  if(coordinated)manualStart=watchMovieStart(screen,n,cover,m.provider);
  else if(!phoneCover){
   readyTimer=setTimeout(reveal,COVER_READY_TIMEOUT_MS);
   watcher=new MutationObserver(()=>{if(!active())cancel()});
   watcher.observe(screen,{childList:true});
  }
 }else screen.replaceChildren(n);
 rememberContinuity(m);
 if(direct)continuation?.bindVod?.(screen,n);
 if(direct&&m.provider==='okru')continuation?.attachOk?.(screen,n,{film:{title:m.title,year:m.year},controls:$('close').parentElement,offset,progressKey});
 if(trackable)continuation.attach(screen,n,{film:m.provider==='youtube'&&!m.channel?{title:m.title,year:m.year}:null,controls:$('close').parentElement,offset,progressKey,onRetry:position=>{if(detailMovie&&String(detailMovie.id)===String(m.id))play(m,Math.max(0,Number(position)||0),false,true)},next:()=>nextContinuityFilm(m),onNext:next=>{if(detailMovie&&String(detailMovie.id)===String(m.id))play(next,0,true,true)}});
 if(!trackable)continuation?.ensureFull(screen,$('close').parentElement);
 if(phoneCover)reveal();
 if(autoplay)continuation?.enterDesktopFull(screen);
 if(autoplay&&p.type==='video')n.play().catch(()=>{if(manualStart)manualStart(true);else if(cover)reveal()});
 window.dispatchEvent(new CustomEvent('cinemate:selection',{detail:String(m.id)}));
}
// TokyVideo needs a gesture inside its own player. Keep the same frame alive
// from the title page through playback so the gesture and video are preserved.
function prepareTokyCover(m,p,offset,cover){
 const screen=$('screen');
 if(!cover.isConnected||cover.parentNode!==screen||screen.querySelector('iframe,video'))return;
 const frame=el('iframe');frame.title=m.title;frame.dataset.tokyPreview='';frame.src=p.src;
 frame.allow='autoplay; encrypted-media';frame.referrerPolicy='no-referrer';
 window.CineMATEContinuity?.ownFullscreen(frame);
 let timer=0;
 const stop=()=>{clearTimeout(timer);frame.removeEventListener('focus',focusCheck);window.removeEventListener('blur',focusCheck);observer.disconnect()};
 const observer=new MutationObserver(()=>{if(!frame.isConnected||!cover.isConnected)stop()});
 function focusCheck(){
  clearTimeout(timer);
  // Wait for the native click to finish before changing the frame dimensions.
  timer=setTimeout(()=>{
   if(!frame.isConnected||!cover.isConnected||document.activeElement!==frame)return;
   stop();
   window.CineMATEBack?.enter('movie-play',()=>restoreMovieCover(m,offset));
   delete frame.dataset.tokyPreview;
   cover.remove();
   rememberContinuity(m);
   window.dispatchEvent(new CustomEvent('cinemate:selection',{detail:String(m.id)}));
  },260);
 }
 frame.addEventListener('focus',focusCheck,{once:true});
 window.addEventListener('blur',focusCheck);
 screen.prepend(frame);
 observer.observe(screen,{childList:true});
}
function makePlayerCover(m,p,offset){
 const cover=el('div',null,'player-cover');
 if(okVideoKey(m)&&(!m.synopsis||!m.poster)){
  okInfo(m,true).then(()=>{
   if(!cover.isConnected)return;
   const summary=cover.querySelector('.cm-title-summary');
   if(summary&&m.synopsis)summary.textContent=m.synopsis;
   if(https(m.poster)&&!cover.querySelector('.player-cover-art')){
    const pic=el('img',null,'player-cover-art');pic.alt='';pic.src=m.poster;cover.prepend(pic);
   }
  });
 }
 const coverArt=customWideArt(m)||m.poster;
 if(https(coverArt)){const background=el('img',null,'player-cover-art');background.alt='';background.src=coverArt;background.onerror=()=>{if(background.src!==m.poster&&https(m.poster)){background.src=m.poster}else background.remove()};cover.append(background)}
 const mark=el('img',null,'player-cover-mate');mark.src='/mate-transparent-hd.webp';mark.onerror=()=>{mark.onerror=null;mark.src='/mate.svg'};mark.alt='';mark.setAttribute('aria-hidden','true');cover.append(mark);
 const brand=el('div','CineMATE','player-cover-brand');cover.append(brand);
 const button=el('button','▶','player-cover-play');button.type='button';button.setAttribute('aria-label','Reproducir '+m.title);
 const saved=window.CineMATEProgress?.get('movie:'+String(m.id))?.time;
 if(saved>=10&&(p.type==='video'||['youtube','okru'].includes(m.provider))&&!m.channel){const mm=Math.floor(saved/60),ss=String(saved%60).padStart(2,'0');button.dataset.cmResume='Continuar · '+mm+':'+ss;button.setAttribute('aria-label',button.dataset.cmResume)}
 button.onclick=()=>{if(!button.disabled)mountPlayer(m,p,offset,true,cover)};cover.append(button);
 const loading=el('div',null,'player-cover-loading');loading.hidden=true;loading.setAttribute('role','status');loading.setAttribute('aria-live','polite');
 loading.append(el('span','Cargando'));
 const dots=el('span',null,'player-cover-loading-dots');dots.setAttribute('aria-hidden','true');
 for(let i=0;i<3;i++)dots.append(el('span','.','player-cover-loading-dot'));
 loading.append(dots);cover.append(loading);
 const details=el('div',null,'player-cover-details');details.append(el('h3',m.title),el('p',[m.year,m.director,m.genre,m.duration?m.duration+' min':''].filter(Boolean).join(' · ')));cover.append(details);
 try{window.CineMATETitleDetail?.movie(cover,m,pendingCatalog?.movies||movies,{href:filmPath});}catch(e){console.warn('Ficha de título',e)}
 if(m.provider==='tokyvideo'&&!m.channel&&!isCineMobile){
  button.remove();cover.classList.add('cm-toky-cover');
  queueMicrotask(()=>prepareTokyCover(m,p,offset,cover));
 }
 return cover;
}

function filmPath(m){const slug=normalize([m.title,m.year].filter(Boolean).join(' ')).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'')||'pelicula';return '/pelicula/'+slug+'--'+encodeURIComponent(String(m.id))}
function routeId(){const match=location.pathname.match(/^\/pelicula\/([^/]+)\/?$/);if(!match)return null;const part=match[1],cut=part.indexOf('--');if(cut<0)return '';try{return decodeURIComponent(part.slice(cut+2))}catch{return ''}}
let searchType='todo';
const searchTypes=['todo','peliculas','series','infantil','documentales','musica','biblioteca','actores'];
const searchPuntero={slug:'el-puntero',title:'El puntero',year:2011,count:39,country:'Argentina',genre:'Drama político',publisher:'eltrece',poster:'https://www.eltrecetv.com.ar/resizer/v2/el-puntero-3NHJTBVVRFAIPOOBQ23DCBZ4ZQ.jpg?auth=12fd87f4b69a94f7fe25f1b928cc9a92f68dabdddb254a3cf6ce6c3d8fb94897&width=767'};
let searchableSeries=[searchPuntero],seriesSearchState='idle';
function loadSearchSeries(){
 if(seriesSearchState!=='idle')return;
 seriesSearchState='loading';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 (window.CineMATECache?.request||fetch)('/api/series-index?v=2',{signal:controller.signal}).then(async r=>{if(r.ok)return r;return (window.CineMATECache?.request||fetch)('/series-data.json',{cache:'no-cache',signal:controller.signal})},()=>(window.CineMATECache?.request||fetch)('/series-data.json',{cache:'no-cache',signal:controller.signal})).then(r=>{if(!r.ok)throw Error('Series');return window.CineMATECache?.readJSON?.(r)??r.json()}).then(async data=>{
  if(!Array.isArray(data.series))throw Error('Series');
  const map=new Map([[searchPuntero.slug,searchPuntero]]);
  for(const item of data.series){if(item&&item.hidden!==true&&typeof item.title==='string'&&/^[a-z0-9-]{1,150}$/i.test(item.slug||'')&&(item.playlist||(item.directEpisodes===true&&((data.indexVersion===2&&item.episodeIndexValid===true)||(Array.isArray(item.episodes)&&item.episodes.length===item.count&&item.episodes.every(e=>item.provider==='okru'?/^\d{1,20}$/.test(e?.id||''):item.provider==='drive'?/^[\w-]{20,100}$/.test(e?.id||''):/^[\w-]{11}$/.test(e?.id||''))))))&&Number.isInteger(item.count)&&item.count>0&&!map.has(item.slug))map.set(item.slug,item)}
  for(const s of await window.CMAnimeSeries?.()||[])if(!map.has(s.slug))map.set(s.slug,s);
  searchableSeries=window.CineMATESeasons?.collapse([...map.values()])||[...map.values()];seriesSearchState='ready';
 }).catch(()=>{seriesSearchState='error'}).finally(()=>{clearTimeout(timer);if(!$('searchPanel').hidden)render();else insertHomeSeries()});
}
function seriesSearchCard(s){
 const card=el('article',null,'film'),poster=el('a',null,'poster cm-series-search-poster'),details=el('div',null,'details');
 poster.href=s.slug==='el-puntero'?'/el-puntero.html':(s.collectionAnime?'/infantil.html?id=':'/serie.html?id=')+encodeURIComponent(s.slug)+'&v=2';
 poster.setAttribute('aria-label','Ver serie: '+s.title);
 window.CineMATEArt.poster(poster,s.title,s.poster);
 details.append(el('h3',s.title),el('p',[s.year,s.country,s.genre,s.seasonCount?s.seasonCount+' temporadas':s.reference?'Ficha de la serie':s.count+' episodios'].filter(Boolean).join(' · ')));
 card.append(poster,details);return card;
}
const seriesTextCache=new WeakMap(),collectionTextCache=new WeakMap();
function cachedSearchText(cache,item,values){let entry=cache.get(item);if(!entry){entry={title:searchText(item.title),text:searchText(values().filter(Boolean).join(' '))};cache.set(item,entry)}return entry}
function renderSeriesSearch(q,visual){
 const section=$('seriesMatches'),grid=$('seriesSearchGrid'),note=$('seriesSearchNotice');
 const enabled=(!visual&&searchType==='todo')||searchType==='series';
 grid.replaceChildren();note.replaceChildren();section.hidden=!enabled;if(!enabled)return 0;
 loadSearchSeries();
 const query=searchText(q),terms=query.split(/\s+/).filter(Boolean);
 const indexed=s=>cachedSearchText(seriesTextCache,s,()=>[s.title,s.seasonSearch,window.CMDiscover?.info(s).keywords,window.CMDiscover?.info(s).people,s.year,s.genre,s.country,s.publisher]);
 const rank=s=>{const title=indexed(s).title;return title===query?0:title.startsWith(query)?1:title.includes(query)?2:3};
 let list=visual?visual.list:searchableSeries.filter(s=>terms.every(t=>indexed(s).text.includes(t)));
 if(!visual)list.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title,'es'));
 if(!q&&searchType==='todo')list=list.slice(0,12);
 if(seriesSearchState==='loading')note.textContent='Cargando series…';
 if(seriesSearchState==='error'){note.append(document.createTextNode('No se pudo cargar el catálogo completo de series. '));const retry=el('button','Reintentar','shelf-all');retry.type='button';retry.onclick=()=>{seriesSearchState='idle';render()};note.append(retry)}
 if(!list.length&&seriesSearchState==='ready')note.textContent=searchType==='series'?'No encontramos series que coincidan con la búsqueda.':'';
 section.hidden=!list.length&&!note.textContent;
 const frag=document.createDocumentFragment();for(const item of list)frag.append(seriesSearchCard(item));grid.append(frag);
 return list.length;
}
function searchRoute(){return (location.pathname==='/'||movieCatalogPage&&/^\/peliculas(?:\.html)?$/.test(location.pathname))&&new URLSearchParams(location.search).has('buscar')}
function searchUrl(query='',type='todo'){
 const params=new URLSearchParams();params.set('buscar',query);
 if(type!=='todo')params.set('tipo',type);
 return (movieCatalogPage&&type==='peliculas'?movieCatalogUrl():'/')+'?'+params.toString();
}
function syncSearchRoute(focus=false){
 const params=new URLSearchParams(location.search);
 searchType=movieCatalogPage?'peliculas':searchTypes.includes(params.get('tipo'))?params.get('tipo'):'todo';
 selectedGenre='';$('search').value=params.get('buscar')||'';
 setSearchOpen(true,focus);render();
}
function leaveSearch(){
 if(searchRoute())history.pushState(null,'','/');
 setSearchOpen(false);$('search').value='';searchType='todo';
}
function startHomeHero(){if(catalogReady&&!heroStarted){heroStarted=true;hero.hidden=false;feature()}}
function setDetailMode(on){document.body.classList.toggle('film-detail',on);if(on){closeGenreMenu();setSearchOpen(false)}}
function restoreCatalog(path=movieCatalogPage?movieCatalogUrl(selectedGenre):'/'){
 const wasDetail=document.body.classList.contains('film-detail');
 if(wasDetail){window.CineMATEContinuity?.reset($('screen'));detailMovie=null;renderFilmCast(null);$('screen').replaceChildren();$('screen').hidden=false;$('player').hidden=true;$('shareFilm').hidden=true;$('shareStatus').hidden=true;document.body.classList.remove('film-detail');document.title=movieCatalogPage?'Películas | CineMATE':'CineMATE';if(path&&routeId()!==null)history.pushState(null,'',path);if(catalogReady&&!heroStarted){heroStarted=true;feature()}armHero()}
 window.dispatchEvent(new Event('cinemate:detail'));
 return wasDetail;
}
function detailError(message){window.CineMATEContinuity?.reset($('screen'));setDetailMode(true);detailMovie=null;renderFilmCast(null);$('screen').replaceChildren();$('screen').hidden=true;$('watchTitle').textContent='Película no disponible';$('watchInfo').textContent=message;$('shareFilm').hidden=true;$('shareStatus').hidden=true;$('player').hidden=false;document.title='Película no disponible | CineMATE';window.dispatchEvent(new Event('cinemate:detail'))}
function syncRoute(event){
 if(actorDialog?.open)actorDialog.close();
 const id=routeId();
 // Leaving theater mode keeps the current movie playing.
 if(event?.state?.cmLocalView?.keys?.includes('movie-play')&&id===String(detailMovie?.id)&&$('screen').querySelector('.cm-captain-controls'))return;
 if(id===null){
  const wasDetail=restoreCatalog(null);
  if(wasDetail&&listHistory?.resume()){
   if(searchRoute()){
    const params=new URLSearchParams(location.search);
    searchType=movieCatalogPage?'peliculas':searchTypes.includes(params.get('tipo'))?params.get('tipo'):'todo';
    $('search').value=params.get('buscar')||'';
    setSearchOpen(true,false);document.body.classList.add('catalog-filtered');
    if(params.has('explorar'))return;
    if(seriesSearchState==='ready'&&$('seriesSearchGrid').childElementCount===0)renderSeriesSearch($('search').value.trim());
    if(homeCollectionState==='ready'&&!document.querySelector('[id^="searchCollectionGrid-"] .film'))renderCollectionSearch($('search').value.trim());
   }else if(!selectedGenre&&!moviesOnly)insertHomeSeries();
   return;
  }
  if(searchRoute())syncSearchRoute();
  else if(!$('searchPanel').hidden||wasDetail){
   const open=!$('searchPanel').hidden;
   if(movieCatalogPage&&open){
    const raw=new URLSearchParams(location.search).get('genero');
    selectedGenre=raw?.startsWith('__')?raw:genreKey(raw);
    setSearchOpen(false);document.title='Películas | CineMATE';
    if(event?.state?.cmList)listHistory?.restore(event.state.cmList);
    return;
   }
   setSearchOpen(false);$('search').value='';searchType='todo';startHomeHero();
   if(!phoneCatalog||!open)render();
   if(phoneCatalog&&event?.state?.cmList)phoneCatalog.restore(event.state.cmList);
  }
  return;
 }
 // Returning from playback must keep the open title even during a catalog refresh.
 if(event?.type==='popstate'&&detailMovie&&String(detailMovie.id)===id){
  if(!screenHasMoviePlayback()&&$('screen').querySelector(':scope > .player-cover'))return;
  if(restoreMovieCover(detailMovie))return;
 }
 if(!catalogReady)return;
 const m=pendingCatalog?.movies.find(x=>String(x.id)===id&&(showAdultFilms||!adultFilm(x)))||
  (!pendingCatalog||event?.type==='popstate'?movies.find(x=>String(x.id)===id):null);
 if(m)play(m,0,false);else detailError('Esta película ya no está disponible en el catálogo.');
}
async function shareCurrentFilm(){if(!detailMovie)return;const m=detailMovie,url=new URL(filmPath(m)+(m.id==='editorial-isidro-velazquez-2010'?'?v=4':'?v=2'),location.origin).href;const status=$('shareStatus');status.hidden=true;
 if(navigator.share){try{await navigator.share({title:m.title+' | CineMATE',url});return}catch(e){if(e.name==='AbortError')return}}
 try{if(!navigator.clipboard)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(url);status.textContent='Enlace copiado.';status.hidden=false}catch{window.prompt('Copiá el enlace de la película:',url)}
}

function play(m,offset=0,navigate=true,autoContinue=false){
 if(window.cmLeaveCatalog)return window.cmLeaveCatalog(filmPath(m)+(m.id==='editorial-isidro-velazquez-2010'?'?v=4':'?v=2'));
 const p=player(m);if(!p)return;
 window.CineMATEContinuity?.reset($('screen'),autoContinue);
 if(navigate&&location.pathname!==filmPath(m)){
  const origin=listHistory&&routeId()===null?listHistory.remember():searchRoute()?{cmSearchReturn:true}:null;
  history.pushState(origin,'',filmPath(m)+(m.id==='editorial-isidro-velazquez-2010'?'?v=4':'?v=2'));
 }
 detailMovie=m;setDetailMode(true);$('screen').hidden=false;$('shareFilm').hidden=false;$('shareStatus').hidden=true;document.title=m.title+(m.year?' ('+m.year+')':'')+' | CineMATE';
 // The CineMATE opening cover is mandatory for every movie, including legacy entries.
 const cover=makePlayerCover(m,p,offset);$('screen').replaceChildren(cover);
 $('watchTitle').textContent=m.title;const similarKey=movieGenres(m).map(genreKey).find(Boolean)||'';$('fixedMovieTitle').textContent=m.title+(m.year?' ('+m.year+')':'');$('fixedMovieTitle').title=$('fixedMovieTitle').textContent;$('fixedMovieSimilar').href=movieCatalogUrl(similarKey);$('watchInfo').textContent=[m.year,m.director,m.genre,m.duration?m.duration+' min':'',m.synopsis].filter(Boolean).join(' · ');$('player').hidden=false;renderFilmCast(m);window.dispatchEvent(new Event('cinemate:detail'));if(!window.CineMATEContinuity?.expanded($('screen')))window.scrollTo({top:0,behavior:'instant'});
 if(autoContinue)mountPlayer(m,p,offset,true,cover);
}
function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function searchText(value){return normalize(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function castNameKey(name){return normalize(name).replace(/[^a-z0-9]+/g,' ').trim()}
function movieCast(m){
 const raw=Array.isArray(m?.cast)?[...m.cast]:[],names=new Set(raw.map(a=>castNameKey(typeof a==='string'?a:a?.name)).filter(Boolean));
 for(const name of (m&&window.CMDiscover?.info(m).cast)||(Array.isArray(m?.castNames)?m.castNames:[])){const key=castNameKey(name);if(key&&!names.has(key)){raw.push({name});names.add(key)}}
 return raw.map(a=>typeof a==='string'?{name:a}:a).filter(a=>a&&typeof a.name==='string'&&castNameKey(a.name)).map(a=>{
  const automatic=typeof a.photo==='string'&&/^https:\/\/image\.tmdb\.org\/t\/p\/w185\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(a.photo)?a.photo:'';
  const manual=typeof a.manualPhoto==='string'&&a.manualPhoto.length<=2000&&/^https:\/\/[a-z0-9.-]+(?::443)?(?:[/?#]|$)/i.test(a.manualPhoto)&&!/[\\\s]/.test(a.manualPhoto)?a.manualPhoto:'';
  const reference=typeof a.referencePhoto==='string'&&/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(a.referencePhoto)?a.referencePhoto:'';
  return {id:Number.isSafeInteger(Number(a.id))&&Number(a.id)>0?String(a.id):'name:'+castNameKey(a.name),name:a.name.trim(),photo:manual||automatic||reference,manualPhoto:manual,automatic:automatic||reference};
 });
}
const filmSearchIndex=new WeakMap();let lastSearchQuery=null,lastSearchTerms=[];
let curated=new Map();
function indexCollections(){
 curated=new Map((window.CMDiscover?.groups(movies)||[]).map(group=>['__cm_'+genreKey(group.label),group]));
}
function matchesSearch(m,query){
 if(!query)return true;
 if(query!==lastSearchQuery){lastSearchQuery=query;lastSearchTerms=searchText(query).split(/\s+/).filter(Boolean)}
 const terms=lastSearchTerms;if(!terms.length)return true;
 let index=filmSearchIndex.get(m);if(!index){index={base:searchText([m.title,m.original,m.originalTitle,m.aliases,m.director,m.directors,m.year,m.genre,m.country,...movieGenres(m)].filter(Boolean).join(' ')),names:null};filmSearchIndex.set(m,index)}
 if(terms.length===1&&terms[0]==='dc'&&window.CMDiscover)return window.CMDiscover.info(m).labels.has('DC')||index.base.split(' ').includes('dc');
 if(terms.every(term=>index.base.includes(term)))return true;
 const extra=window.CMDiscover?.info(m);
 if(extra){
  if(!index.tags)index.tags=new Set(searchText(extra.keywords).split(' '));
  if(terms.every(t=>index.tags.has(t)||index.base.includes(t)))return true;
 }
 if(!index.names)index.names=extra?extra.people.map(searchText):movieCast(m).map(a=>searchText(a.name));
 return index.names.some(name=>terms.every(term=>index.base.includes(term)||index.tags?.has(term)||name.includes(term)));
}
const actorIndexCache=new WeakMap();
function actorIndex(source){
 const cached=actorIndexCache.get(source);if(cached)return cached;
 const people=new Map(),known=new Map(),credits=source.map(m=>[m,movieCast(m)]);
 for(const [,cast] of credits)for(const a of cast){if(a.id.startsWith('name:'))continue;const k=castNameKey(a.name);if(!known.has(k))known.set(k,new Set());known.get(k).add(a.id)}
 for(const [m,cast] of credits)for(const a of cast){
  const ids=known.get(castNameKey(a.name)),id=a.id.startsWith('name:')&&ids?.size===1?[...ids][0]:a.id;
  let p=people.get(id);if(!p){p={...a,id,films:new Map()};people.set(id,p)}
  if(a.manualPhoto&&!p.manualPhoto){p.manualPhoto=a.manualPhoto;p.photo=a.manualPhoto}if(!p.automatic&&a.automatic)p.automatic=a.automatic;if(!p.photo&&a.photo)p.photo=a.photo;
  p.films.set(String(m.id),m);
 }
 actorIndexCache.set(source,people);return people;
}
function findActors(source,query,all=false){
 const q=searchText(query),terms=q.split(/\s+/).filter(Boolean);
 if(!all&&(q.length<2||!terms.length))return [];
 return [...actorIndex(source).values()].filter(a=>terms.every(t=>searchText(a.name).includes(t))).sort((a,b)=>Number(searchText(b.name)===q)-Number(searchText(a.name)===q)||Number(searchText(b.name).startsWith(q))-Number(searchText(a.name).startsWith(q))||b.films.size-a.films.size||a.name.localeCompare(b.name,'es'));
}
function actorPortrait(a){
 const portrait=el('span',null,'cm-actor-portrait'),initials=el('span',a.name.split(/\s+/).slice(0,2).map(n=>n[0]).join(''),'cm-actor-initials');
 portrait.append(initials);
 if(a.photo){const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=a.photo;img.onerror=()=>{if(a.manualPhoto&&a.automatic&&img.src!==a.automatic)img.src=a.automatic;else img.remove()};portrait.append(img)}
 return portrait;
}
// Reuse stored TMDB credits and the existing actor filmography dialog.
function renderFilmCast(movie){
 const section=$('filmCast'),rail=$('filmCastRail'),more=$('filmCastMore');
 const current=movie?(pendingCatalog?pendingCatalog.movies.find(m=>String(m.id)===String(movie.id)):movie):null;
 const seen=new Set(),cast=movieCast(current).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true});
 const signature=JSON.stringify([current?.id||'',cast]);
 if(section.dataset.signature===signature)return;
 section.dataset.signature=signature;section.hidden=!cast.length;rail.replaceChildren();more.hidden=true;
 more.setAttribute('aria-expanded','false');more.textContent='Ver reparto completo';
 if(!cast.length){more.onclick=null;return}
 let expanded=false;
 const visible=8;
 function draw(){
  rail.replaceChildren();
  for(const a of (expanded?cast:cast.slice(0,visible))){
   const card=el('button',null,'cm-film-cast-card');card.type='button';
   card.setAttribute('aria-label','Ver películas de '+a.name);
   card.append(actorPortrait(a),el('strong',a.name));card.onclick=()=>showActor(a.id);rail.append(card);
  }
  more.hidden=cast.length<=visible;more.textContent=expanded?'Ver menos':'Ver reparto completo';
  more.setAttribute('aria-expanded',String(expanded));
 }
 more.onclick=()=>{expanded=!expanded;draw()};draw();
}
let actorDialog=null;
function showActor(id){
 const index=actorIndex(pendingCatalog?.movies||movies),key=String(id);let a=index.get(key);
 if(!a&&key.startsWith('name:')){const matches=[...index.values()].filter(p=>castNameKey(p.name)===key.slice(5));if(matches.length===1)a=matches[0]}
 if(!a)return;
 if(!actorDialog){
  actorDialog=el('dialog',null,'cm-actor-dialog');actorDialog.setAttribute('aria-labelledby','cm-actor-title');document.body.append(actorDialog);
  actorDialog.addEventListener('click',e=>{if(e.target===actorDialog)actorDialog.close()});
 }
 actorDialog.replaceChildren();
 const head=el('div',null,'cm-actor-head'),close=el('button','Cerrar','cm-actor-close');close.type='button';close.onclick=()=>actorDialog.close();
 const copy=el('div'),heading=el('h2',a.name);heading.id='cm-actor-title';copy.append(heading);
 head.append(actorPortrait(a),copy,close);
 const films=el('div',null,'films cm-actor-film-grid');
 for(const m of [...a.films.values()].sort((x,y)=>Number(x.year)-Number(y.year)||x.title.localeCompare(y.title,'es')))films.append(filmCard(m));
 actorDialog.append(head,films);if(!actorDialog.open)actorDialog.showModal();actorDialog.scrollTop=0;close.focus();
}
window.addEventListener('cinemate:detail',()=>{if(detailMovie&&actorDialog?.open)actorDialog.close()});
function renderActorMatches(source,q,all=false){
 let panel=$('actorMatches');
 if(!panel){panel=el('section',null,'cm-actor-results');panel.id='actorMatches';panel.hidden=true;$('grid').before(panel)}
 panel.replaceChildren();const actors=findActors(source,q,all);panel.hidden=!actors.length;
 if(!actors.length)return 0;
 const heading=el('h3','Actores'),cards=el('div',null,'cm-actor-cards');panel.append(heading,cards);
 let visible=0;
 const more=el('button','Ver más actores','shelf-all');more.type='button';
 function appendBatch(){
  for(const a of actors.slice(visible,visible+24)){
   const card=el('button',null,'cm-actor-card');card.type='button';card.append(actorPortrait(a),el('strong',a.name));
   card.onclick=()=>showActor(a.id);cards.append(card);
  }
  visible+=24;more.hidden=visible>=actors.length;
 }
 more.onclick=appendBatch;panel.append(more);appendBatch();return actors.length;
}
function genreKey(value){return normalize(value).trim().replace(/\s+/g,' ')}
function genreLabel(value){const label=String(value||'').trim().replace(/\s+/g,' ');return label?label[0].toLocaleUpperCase('es')+label.slice(1):'Sin género'}
const MOVIE_GENRE_ALIASES=Object.freeze({"accion":"Acción","action":"Acción","aventura":"Aventuras","aventuras":"Aventuras","adventure":"Aventuras","animacion":"Animación","animation":"Animación","comedia":"Comedia","comedy":"Comedia","crimen":"Crimen","crime":"Crimen","policial":"Crimen","policiales":"Crimen","policiaco":"Crimen","policiaca":"Crimen","criminal":"Crimen","drama":"Drama","documental":"Documentales","documentales":"Documentales","documentary":"Documentales","familia":"Familiar","familiar":"Familiar","family":"Familiar","fantasia":"Fantasía","fantasy":"Fantasía","historia":"Historia","historico":"Historia","history":"Historia","terror":"Terror","horror":"Terror","musica":"Música","music":"Música","misterio":"Misterio","mystery":"Misterio","romance":"Romance","romantica":"Romance","romantico":"Romance","ciencia ficcion":"Ciencia ficción","science fiction":"Ciencia ficción","sci-fi":"Ciencia ficción","suspenso":"Suspenso","suspense":"Suspenso","thriller":"Suspenso","belico":"Bélico","belica":"Bélico","guerra":"Bélico","war":"Bélico","western":"Western","oeste":"Western","cine del oeste":"Western","cine negro":"Cine negro","film noir":"Cine negro","noir":"Cine negro","pelicula de tv":"Película de TV","tv movie":"Película de TV"});
const EXTRA_GENRE_ALIASES=Object.freeze({'anime':'Anime','japanese animation':'Anime','animacion japonesa':'Anime','cine mexicano':'Cine mexicano','mexican cinema':'Cine mexicano','peliculas familiares':'Familiar','infantil y familiar':'Familiar','biografico':'Biográfico','artes marciales':'Artes marciales','martial arts':'Artes marciales','docudrama':'Docudrama','cine policiaco':'Crimen','cine policial':'Crimen','police':'Crimen','policial criminal':'Crimen','thriller policiaco':'Crimen','thriller psicologico':'Suspenso','suspenso psicologico':'Suspenso','cine de terror':'Terror','ciencia-ficcion':'Ciencia ficción','sci fi':'Ciencia ficción','clasico':'Cine clásico','clasicos':'Cine clásico','classic':'Cine clásico','musicales':'Musical','musical':'Musical','cine musical':'Musical','concierto':'Música','conciertos':'Música','recital':'Música','recitales':'Música','conciertos y recitales':'Música','argentine cinema':'Cine argentino','cine nacional argentino':'Cine argentino','historica':'Historia','biografia':'Biográfico'});
const movieGenresCache=new WeakMap();
function movieGenres(m){
 const cached=movieGenresCache.get(m);if(cached)return cached;
 const seen=new Set(),values=[m.genre,m.genres].flat(2).filter(Boolean).flatMap(s=>String(typeof s==='object'?s.name||'':s).split(/[,;|·/]+/)).map(s=>s.trim()).filter(Boolean);
 if(/\b(navidad|naviden[oa]s?|christmas|scrooge|papa noel|santa claus|nochebuena|noel|weihnachten)\b/.test(normalize([m.title,m.original,...values].filter(Boolean).join(' ')))||/^(holly star|my santa|the three dogateers)$/i.test(String(m.original||m.title||'')))values.push('Navidad');
 if(adultFilm(m))values.push("Solo adultos (+18)");
 const year=String(m.year??'').trim();
 if(/^\d{4}$/.test(year)&&Number(year)>=1888&&Number(year)<=1999)values.push('Cine clásico');
 const countries=[m.country,m.countries,m.productionCountry,m.production_countries].flat(2).filter(Boolean).map(x=>typeof x==='object'?[x.name,x.iso_3166_1].filter(Boolean).join(' '):String(x));
 if(countries.some(x=>/(^|[^a-z])(argentina|argentine|argentin[oa]|ar)([^a-z]|$)/.test(normalize(x))))values.push('Cine argentino');
 if(countries.some(x=>/(^|[^a-z])(mexico|mexican[oa]?|mx)([^a-z]|$)/.test(normalize(x))))values.push('Cine mexicano');
 const animation=values.some(x=>['animacion','animation','anime','animacion japonesa','japanese animation'].includes(genreKey(x)));
 if(animation&&countries.some(x=>/(^|[^a-z])(japon|japan|jp)([^a-z]|$)/.test(normalize(x))))values.push('Anime');
 if(values.some(x=>['anime','animacion japonesa','japanese animation'].includes(genreKey(x))))values.push('Animación');
 if(/^\d{4}$/.test(year)&&Number(year)>=1930&&Number(year)<=1999)values.push('Cine de los años '+String(Math.floor(Number(year)/10)*10).slice(-2));
 const result=values.map(s=>MOVIE_GENRE_ALIASES[genreKey(s)]||EXTRA_GENRE_ALIASES[genreKey(s)]||s).filter(s=>{const key=genreKey(s);if(!key||seen.has(key))return false;seen.add(key);return true});
 movieGenresCache.set(m,result);return result;
}
const HOME_SHELF_MIN=10;
// Decade collections are available through the movie menu; keep the home shelves concise.
const decadeGenre=key=>/^cine de los anos [3-9]0$/.test(key);
const homePriority=['terror','western','cine negro','anime','animacion','cine mexicano'];
const collectionGenre=key=>decadeGenre(key)||['cine clasico','cine argentino','cine mexicano','cine mudo'].includes(key);
const formatGenre=key=>['anime','animacion','documentales','musica','pelicula de tv','docudrama'].includes(key);
function distinctShelf(list){const ids=new Set(),works=new Set();return list.filter(m=>{const id=String(m.id??m.slug??'');const year=String(m.year??'').trim();const title=genreKey(m.title);const work=year&&title?title+'|'+year+'|'+genreKey(m.director):'';if((id&&ids.has(id))||(work&&works.has(work)))return false;if(id)ids.add(id);if(work)works.add(work);return true})}
// Homepage art ranking is separate from catalog eligibility and player data.
// Prefer genuine source resolution, never upscale or discard a title.
const shelfArtMeasurements=new Map();
// Reuse verified positive image dimensions across pages in the same tab.
const SHELF_ART_CACHE_KEY='cm-shelf-art-v1',SHELF_ART_CACHE_TTL=6*60*60*1000;
let shelfArtDirty=false,shelfArtSaveTimer=0;
try{const saved=JSON.parse(sessionStorage.getItem(SHELF_ART_CACHE_KEY)||'null');if(saved&&Number.isFinite(saved.at)&&Date.now()>=saved.at&&Date.now()-saved.at<SHELF_ART_CACHE_TTL&&Array.isArray(saved.entries)){for(const entry of saved.entries.slice(-600)){if(Array.isArray(entry)&&typeof entry[0]==='string'&&entry[0].length<2048&&Number.isInteger(entry[1])&&entry[1]>=1&&entry[1]<=5)shelfArtMeasurements.set(entry[0],entry[1])}}}catch{}
function saveShelfArt(){clearTimeout(shelfArtSaveTimer);shelfArtSaveTimer=0;if(!shelfArtDirty)return;shelfArtDirty=false;try{sessionStorage.setItem(SHELF_ART_CACHE_KEY,JSON.stringify({at:Date.now(),entries:[...shelfArtMeasurements].filter(([url,score])=>score>0&&url.length<2048).slice(-600)}))}catch{}}
function rememberShelfArt(url,score){shelfArtMeasurements.set(url,score);if(score>0){shelfArtDirty=true;if(!shelfArtSaveTimer)shelfArtSaveTimer=setTimeout(saveShelfArt,1500)}}
window.addEventListener('pagehide',saveShelfArt);
const shelfArtPending=new Map();
let shelfArtActive=0;const shelfArtQueue=[];
function shelfArtURL(m){
 const raw=(m.section&&homeCollectionData.artSource?homeCollectionData.artSource(m):m.poster)||'';
 try{const u=new URL(raw,location.origin);return raw&&u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
function shelfArtHint(raw){
 if(!raw)return 0;
 const u=new URL(raw),p=u.pathname.toLowerCase();
 if(u.hostname==='image.tmdb.org'){
  const size=p.match(/\/t\/p\/(original|w(\d+))\//);
  if(size)return size[1]==='original'?4.4:Number(size[2])>=780?3.8:Number(size[2])>=500?2.8:Number(size[2])>=342?1.8:0.8;
 }
 if(/(^|\.)ytimg\.com$/.test(u.hostname)){
  if(/maxresdefault/.test(p))return 3.4;
  if(/sddefault/.test(p))return 1.7;
  if(/hqdefault/.test(p))return 1.1;
  return 0.7;
 }
 if(/encrypted-tbn|gstatic\.com/.test(u.hostname))return 0.7;
 if(u.origin===location.origin&&/\/featured\//.test(p))return 3.2;
 return 2.1;
}
function shelfPixelScore(w,h){
 if(w<150||h<150)return 0;
 const short=Math.min(w,h),long=Math.max(w,h);
 return short>=1080&&long>=1600?5:short>=720&&long>=1000?4:short>=480&&long>=650?3:short>=300&&long>=400?2:1;
}
function shelfArtScore(m){
 const url=shelfArtURL(m);if(!url)return 0;
 return shelfArtMeasurements.has(url)?shelfArtMeasurements.get(url):shelfArtHint(url);
}
function orderShelfArt(list){return list.map(m=>({m,score:shelfArtScore(m)})).sort((a,b)=>b.score-a.score).map(x=>x.m)}
function pumpShelfArt(){
 while(shelfArtActive<4&&shelfArtQueue.length){
  const {url,resolve}=shelfArtQueue.shift();shelfArtActive++;
  const image=new Image();let done=false;
  const finish=score=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;if(score!==null)rememberShelfArt(url,score);shelfArtPending.delete(url);shelfArtActive--;resolve();pumpShelfArt()};
  const timer=setTimeout(()=>finish(null),2200);
  image.onload=()=>finish(shelfPixelScore(image.naturalWidth,image.naturalHeight));image.onerror=()=>finish(0);image.decoding='async';image.fetchPriority='low';image.src=url;
  if(image.complete&&image.naturalWidth)image.onload();
 }
}
function measureShelfArt(m){
 const url=shelfArtURL(m);if(!url||shelfArtMeasurements.has(url))return Promise.resolve();
 if(shelfArtPending.has(url))return shelfArtPending.get(url);
 if(shelfArtQueue.length>=36)return Promise.resolve();
 let resolve;const task=new Promise(r=>{resolve=r});shelfArtPending.set(url,task);shelfArtQueue.push({url,resolve});pumpShelfArt();return task;
}
function eligibleHomeGroups(groups){return groups.map(g=>({...g,movies:distinctShelf(g.movies)})).filter(g=>g.movies.length>=HOME_SHELF_MIN)}
const groupedGenres=new WeakMap();
function genreGroups(list){
 if(groupedGenres.has(list))return groupedGenres.get(list);
 const result=buildGenreGroups(list);
 groupedGenres.set(list,result);
 return result;
}
function buildGenreGroups(list){const groups=new Map();for(const m of list){const values=movieGenres(m);for(const value of values.length?values:['']){const key=genreKey(value)||'__sin_genero';if(!groups.has(key))groups.set(key,{key,label:genreLabel(value),movies:[]});groups.get(key).movies.push(m)}}return [...groups.values()].sort((a,b)=>a.key==='__sin_genero'?1:b.key==='__sin_genero'?-1:a.label.localeCompare(b.label,'es'))}
// Load missing artwork only for visible OK.ru cards. Share requests across shelves.
const okTasks=new Map(),okQueue=[],okCards=new WeakMap();
let okActive=0;
function runOkQueue(){
 while(okActive<3 && okQueue.length){
  const task=okQueue.shift();
  okActive++;
  task().finally(()=>{okActive--;runOkQueue()});
 }
}
function okVideoKey(m){
 // Replaced Drive films keep their original catalog IDs.
 return (m.provider==='okru'&&String(m.url).match(/^https:\/\/(?:www\.)?ok\.ru\/video(?:embed)?\/(\d+)\/?$/)?.[1])||
   String(m.id).match(/^editorial-ok-(\d+)$/)?.[1];
}
function okInfo(m,priority=false){
 const id=okVideoKey(m);
 if(!id)return Promise.resolve({});
 if(!okTasks.has(id)){
  const pending=new Promise(resolve=>{
   okQueue[priority?'unshift':'push'](async()=>{
    try{
     const res=await fetch('/api/ok-info?id='+id,{signal:AbortSignal.timeout(15000)});
     if(!res.ok)throw Error();
     resolve(await res.json());
    }catch{okTasks.delete(id);resolve({})}
   });
  });
  okTasks.set(id,pending);runOkQueue();
 }
 return okTasks.get(id).then(data=>{
  if(!m.poster&&https(data.poster))m.poster=data.poster;
  if(!m.synopsis&&data.synopsis)m.synopsis=data.synopsis;
  return data;
 });
}
const okVisible=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  const poster=entry.target,m=okCards.get(poster);
  okVisible.unobserve(poster);
  if(!m)continue;
  okInfo(m).then(()=>{
   if(!poster.isConnected||!m.poster)return;
   window.CineMATEArt.recover(poster,m.poster);
  });
 }
}):null;
function filmCard(m){
 const card=el('article',null,'film'),poster=el('div',null,'poster'),details=el('div',null,'details');
 const missing=()=>window.CineMATEArt.missing(poster,m.title);
 const source=window.CineMATEArt.catalogArt(m.poster)||(m.originalPosterOnly?'':window.CineMATEArt.movieFallback(m));
 if(source){const img=el('img');img.loading='lazy';img.decoding='async';img.alt='';const backups=(Array.isArray(m.posterFallbacks)?m.posterFallbacks:[]).filter(u=>https(u)&&u!==source);poster.append(img);
  const failed=()=>{
   img.remove();missing();
   if(okVideoKey(m)&&m.imdbId)okInfo(m,true).then(data=>{
    if(https(data.poster)&&data.poster!==source&&poster.isConnected&&poster.querySelector('.cm-missing-art'))
     window.CineMATEArt.recover(poster,data.poster,()=>{m.poster=data.poster});
   });
  };
  window.CineMATEArt.set(img,source,backups,undefined,failed);
 }else missing();
 if(okVideoKey(m)&&!m.poster){okCards.set(poster,m);okVisible?.observe(poster)}
 poster.tabIndex=0;poster.setAttribute('role','button');poster.setAttribute('aria-label','Ver película: '+m.title);
 poster.onclick=()=>play(m);poster.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();play(m)}};
 details.append(el('h3',m.title),el('p',[m.year,m.genre,m.duration?m.duration+' min':''].filter(Boolean).join(' · ')));
 card.append(poster,details);return card;
}
// Keep the navigation alphabetical; editorial order applies only to home shelves.
const homeGenreOrder=[],homeMovieOrder=new Map();
const homeShelfRanks=new Map();
function homeShelfRank(key){if(!homeShelfRanks.has(key))homeShelfRanks.set(key,Math.random());return homeShelfRanks.get(key)}
let rowObserver=null,shelfObserver=null,shelfPreloadObserver=null;
const shelfActivation=new WeakMap(),shelfPreparation=new WeakMap(),shelfReset=new WeakMap();
const trackedShelves=new Set();let shelfRevealFrame=0;
function updateShelfReveals(){
 shelfRevealFrame=0;if(document.hidden||document.body.inert||document.body.classList.contains('film-detail'))return;
 const height=window.innerHeight;const revealAt=phoneCatalog?height:height*.83;
 for(const section of trackedShelves){
  if(!section.isConnected){trackedShelves.delete(section);continue}
  if(section.closest('[hidden]'))continue;
  const rect=section.getBoundingClientRect();if(!rect.height)continue;
  if(rect.top>=height+24){shelfReset.get(section)?.();continue}
  if(rect.top<=revealAt&&rect.bottom>0)shelfActivation.get(section)?.();
  else if(rect.bottom<=0)shelfActivation.get(section)?.(false);
 }
}
function scheduleShelfReveals(){if(!shelfRevealFrame)shelfRevealFrame=requestAnimationFrame(updateShelfReveals)}
window.addEventListener('scroll',scheduleShelfReveals,{passive:true});window.addEventListener('resize',scheduleShelfReveals,{passive:true});document.addEventListener('visibilitychange',scheduleShelfReveals);
function homeGroups(list){
 const all=genreGroups(list).filter(group=>!decadeGenre(group.key)),groups=moviesOnly?all:eligibleHomeGroups(all),byKey=new Map(groups.map(group=>[group.key,group]));
 const rest=groups.filter(group=>group.key!=='__sin_genero'&&!homePriority.includes(group.key));
 const known=new Set(homeGenreOrder);
 for(const group of randomSample(rest.filter(group=>!known.has(group.key)),rest.length))homeGenreOrder.push(group.key);
 if(!moviesOnly){for(const group of groups)homeShelfRank(group.key);return [...groups].sort((a,b)=>homeShelfRank(a.key)-homeShelfRank(b.key));}
 return [...homePriority,...homeGenreOrder.filter(key=>!homePriority.includes(key)),'__sin_genero'].map(key=>byKey.get(key)).filter(Boolean);
}
function randomHomeMovies(group){
 const id=m=>String(m.id),byId=new Map(group.movies.map(m=>[id(m),m]));
 const previous=(homeMovieOrder.get(group.key)||[]).filter(k=>byId.has(k));
 const seen=new Set(previous);
 const order=[...previous,...randomSample([...byId.keys()].filter(k=>!seen.has(k)),byId.size)];
 homeMovieOrder.set(group.key,order);
 return orderShelfArt(order.map(k=>byId.get(k))).slice(0,20);
}
function setupShelfObserver(){
 if(shelfObserver)shelfObserver.disconnect();
 if(shelfPreloadObserver)shelfPreloadObserver.disconnect();
 trackedShelves.clear();
 shelfPreloadObserver=typeof IntersectionObserver==='function'?new IntersectionObserver((entries,observer)=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   observer.unobserve(entry.target);
   const prepare=shelfPreparation.get(entry.target);
   if(prepare)prepare();
  }
 },{rootMargin:phoneCatalog?.light?'160px 0px':phoneCatalog?'340px 0px':'500px 0px',threshold:0}):null;
 shelfObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(scheduleShelfReveals,{threshold:[0,.15,.35,.65,1]}):null;
}

let moviesOnly=movieCatalogPage||location.hash==='#cartelera';
function showGenre(key){if(window.cmLeaveCatalog)return window.cmLeaveCatalog(movieCatalogUrl(key));phoneCatalog?.saveList();location.assign(movieCatalogUrl(key));}
function shelfCatalogHref(key,title){
 if(key===null)return movieCatalogUrl('__recientes');
 if(key==='__series_ar')return '/series.html?grupo=argentinas';
 if(key==='__series_int')return '/series.html?grupo=internacionales';
 if(key==='__series_genre:anime')return '/series.html?grupo=coleccion-anime';
 if(key.startsWith('__series_genre:'))return '/series.html?grupo='+encodeURIComponent('genero:'+title.replace(/^Series · /,''));
 if(key==='__infantil')return '/infantil.html';
 if(key.startsWith('__infantil:'))return '/infantil.html?grupo='+encodeURIComponent(key.slice('__infantil:'.length));
 if(key==='__documentales')return '/documentales.html';
 if(key==='__musica')return '/musica.html';
 return movieCatalogUrl(key);
}
function addShelf(container,title,list,key=null,before=null,repeat=false,options={}){
 if(!moviesOnly)list=distinctShelf(list);
 if(!list.length||(!moviesOnly&&!options.curated&&key!=='navidad'&&key!==null&&list.length<HOME_SHELF_MIN))return;
 if(!moviesOnly&&!options.curated)list=orderShelfArt(list);
 const section=el('section',null,'catalog-shelf'),head=el('div',null,'shelf-head'),heading=el('h3',title,'shelf-title'),actions=el('div',null,'shelf-actions'),rail=el('div',null,'films shelf-rail');
 section.dataset.shelfKey=key===null?'recent':key;rail.setAttribute('aria-label',title);rail.tabIndex=0;
 const frame=el('div',null,'shelf-frame'),prev=el('button','‹','shelf-arrow shelf-prev'),next=el('button','›','shelf-arrow shelf-next');
 prev.type=next.type='button';prev.setAttribute('aria-label','Anterior: '+title);next.setAttribute('aria-label','Siguiente: '+title);
 function update(){const max=rail.scrollWidth-rail.clientWidth;prev.hidden=rail.scrollLeft<=2;next.hidden=max<=2||rail.scrollLeft>=max-2}
 function shift(dir){const card=rail.firstElementChild,step=card?card.getBoundingClientRect().width+(parseFloat(getComputedStyle(rail).columnGap)||0):rail.clientWidth;window.CineMATESlideShelf(rail,dir*step*Math.max(1,Math.floor(rail.clientWidth/step)))}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);let arrowFrame=0;rail.addEventListener('scroll',()=>{if(!arrowFrame)arrowFrame=requestAnimationFrame(()=>{arrowFrame=0;if(rail.isConnected)update()})},{passive:true});
 
 const categoryLink=el('a',title,'shelf-category-link');categoryLink.href=shelfCatalogHref(key,title);if(title==='Especiales navideños'){const hat=el('span');hat.setAttribute('aria-hidden','true');hat.style.cssText='display:inline-flex;vertical-align:middle;margin-left:0.28em;width:1.25em;height:1.15em;pointer-events:none;';hat.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 36" width="100%" height="100%" aria-hidden="true"><path d="M6 24C7 15 12 4 22 4c7 0 12 5 13 13l-5 3c-3-6-6-7-8-6l7 12Z" fill="#d92d40" stroke="#9e1d2f" stroke-width="1.2" stroke-linejoin="round"/><path d="M10 20c3-9 8-13 13-13" fill="none" stroke="#ff7580" stroke-width="2" stroke-linecap="round"/><rect x="4" y="22" width="27" height="9" rx="4.5" fill="#fff8ef" stroke="#d9e0e3" stroke-width="1"/><circle cx="34" cy="20" r="5" fill="#fff8ef" stroke="#d9e0e3" stroke-width="1"/></svg>';categoryLink.append(hat);} heading.replaceChildren(options.resume?document.createTextNode(title):categoryLink);
 head.append(heading,actions);
 // Only the first shelf builds its cards immediately. The others reserve one
 // row's height and create actual cards as the visitor approaches.
 const defer=key!==null&&!!shelfPreloadObserver;
 let prepared=false;
 const prioritize=!moviesOnly&&!options.curated;
 function prepare(){
  if(prepared)return;prepared=true;
  if(shelfPreloadObserver)shelfPreloadObserver.unobserve(section);
  if(prioritize)list=orderShelfArt(list);
  const fragment=document.createDocumentFragment();
  for(const m of list)fragment.append((options.card||filmCard)(m));
  rail.replaceChildren(fragment);
  // Check only the leading cards as the shelf approaches, not the entire catalog.
  // Preserve the scroll position and never move cards after interaction or visibility.
  if(phoneCatalog&&section.isConnected&&!section.closest('[hidden]'))window.CineMATEArt?.prime?.(rail);
  if(prioritize&&!phoneCatalog){const entries=[...rail.children].map((card,i)=>({card,m:list[i]}));
   Promise.all(list.slice(0,4).map(measureShelfArt)).then(()=>{
    if(!section.isConnected||rail.scrollLeft>2||section.contains(document.activeElement))return;
    const rect=section.getBoundingClientRect();if(rect.top<window.innerHeight&&rect.bottom>0)return;
    const sorted=entries.slice().sort((a,b)=>shelfArtScore(b.m)-shelfArtScore(a.m));
    if(sorted.some((x,i)=>x!==entries[i])){const reordered=document.createDocumentFragment();for(const item of sorted)reordered.append(item.card);rail.append(reordered);update()}
   });
  }
 }
 if(defer){
  const placeholder=el('div',null,'shelf-reserve');placeholder.setAttribute('aria-hidden','true');
  placeholder.append(el('div',null,'shelf-reserve-poster'),el('div',null,'shelf-reserve-details'));
  rail.append(placeholder);
 }else prepare();
 frame.append(rail,prev,next);section.append(head,frame);container.insertBefore(section,before);
 if(!defer&&phoneCatalog&&!section.closest('[hidden]'))window.CineMATEArt?.prime?.(rail);
 if(defer){shelfPreparation.set(section,prepare);shelfPreloadObserver.observe(section)}

 prev.hidden=next.hidden=true;
 let activated=false,visible=false;
 const activate=(allowAnimation=true)=>{
  if(!section.isConnected||visible)return;visible=true;
  prepare();
  const animate=!phoneCatalog&&allowAnimation!==false&&section.classList.contains('shelf-pending')&&!section.contains(document.activeElement);
  section.classList.remove('shelf-pending');
  if(animate)section.classList.add('shelf-enter');
  if(!activated){activated=true;update();requestAnimationFrame(()=>{if(section.isConnected)update()});if(rowObserver)rowObserver.observe(rail);}
 };
 const reset=()=>{
  if(!visible||section.contains(document.activeElement))return;
  visible=false;section.classList.remove('shelf-enter');if(!phoneCatalog)section.classList.add('shelf-pending');
 };
 if(key!==null)section.classList.add('shelf-progressive');
 // Every offscreen row is armed before scrolling; visible initial content stays immediate.
 if(!phoneCatalog&&section.getBoundingClientRect().top>window.innerHeight*.83)section.classList.add('shelf-pending');
 shelfActivation.set(section,activate);shelfReset.set(section,reset);trackedShelves.add(section);
 shelfObserver?.observe(section);
 section.addEventListener('focusin',()=>activate(false));
 scheduleShelfReveals();
 return section;
}

// All home content uses the same lazy-loading shelf and bounded discovery engine.
let homeCollectionData={items:[],card:null,artSource:null};
let homeCollectionState='loading';
const homeExtraSamples=new Map(),homeExtraOrder=randomSample(['__series_ar','__infantil','__series_int','__documentales','__musica'],5);
function extraGroup(key,label,type,items,card){
 return {key,label,type,movies:items,card};
}
function collectionHomeGroups(){
 const {items,card}=homeCollectionData;
 if(!card)return [];
 const out=[];
 const documentaries=items.filter(x=>x.section==='documentales'&&!x.reference);
 if(documentaries.length)out.push(extraGroup('__documentales','Documentales','documentales',documentaries,card));
 const music=items.filter(x=>x.section==='musica');
 if(music.length)out.push(extraGroup('__musica','Música','musica',music,card));
 const children=items.filter(x=>x.section==='infantil'&&!x.reference);
 if(children.length)out.push(extraGroup('__infantil','Infantil','infantil',children,card));
 const byGroup=new Map();
 for(const x of items.filter(x=>x.section==='infantil')){
  const group=x.network||x.genre?.split(' · ')[0]||'Más títulos';
  if(!byGroup.has(group))byGroup.set(group,[]);
  byGroup.get(group).push(x);
 }
 for(const [group,list] of byGroup)if(list.length)out.push(extraGroup('__infantil:'+group,group,'infantil',list,card));
 return out;
}
function homeSeriesGroups(){
 if(seriesSearchState!=='ready')return [];
 const arg=searchableSeries.filter(s=>s.country==='Argentina'),international=searchableSeries.filter(s=>s.country!=='Argentina');
 const out=[extraGroup('__series_ar','Series argentinas','series',arg,seriesSearchCard),extraGroup('__series_int','Series internacionales','series',international,seriesSearchCard)];
 const genres=new Map();
 for(const s of searchableSeries){
  for(const name of String(s.genre||'').split(/[,;|·]+/).map(x=>x.trim()).filter(Boolean)){
   const key=genreKey(name);
   if(!genres.has(key))genres.set(key,{name,items:[]});
   const list=genres.get(key).items;if(!list.some(x=>x.slug===s.slug))list.push(s);
  }
 }
 for(const [key,g] of genres)out.push(extraGroup('__series_genre:'+key,'Series · '+g.name,'series',g.items,seriesSearchCard));
 return out.filter(g=>g.movies.length);
}
function allDiscoveryGroups(groups){
 return eligibleHomeGroups([...groups.map(g=>({...g,type:'peliculas'})),...homeSeriesGroups(),...collectionHomeGroups()]);
}
function insertHomeSeries(){
 const grid=$('grid');
 if(!catalogReady||moviesOnly||selectedGenre||!$('searchPanel').hidden||document.body.classList.contains('film-detail')||!grid.classList.contains('catalog-shelves'))return;
 const recent=grid.querySelector('[data-shelf-key="recent"]');
 if(!recent)return;
 const anchor=phoneCatalog&&scrollY>80?document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('.catalog-shelf'):null;
 const top=anchor?.getBoundingClientRect().top;
 const extras=eligibleHomeGroups([...homeSeriesGroups(),...collectionHomeGroups()]);
 const initialKeys=homeExtraOrder;
 const fixedKeys=new Set(['recent','navidad']);
 for(let i=0;i<initialKeys.length;i++){
  const g=extras.find(x=>x.key===initialKeys[i]);
  if(!g||Array.from(grid.children).some(s=>s.dataset.shelfKey===g.key))continue;
  let sample=homeExtraSamples.get(g.key);
  if(!sample){sample=orderShelfArt(randomSample(g.movies,g.movies.length)).slice(0,20);homeExtraSamples.set(g.key,sample)}
  const rank=homeShelfRank(g.key);
  const before=Array.from(grid.children).find(s=>s===discovery?.marker||discovery?.rows.includes(s)||(s.classList.contains('catalog-shelf')&&!s.dataset.shelfKey.startsWith('__cm_')&&!fixedKeys.has(s.dataset.shelfKey)&&homeShelfRank(s.dataset.shelfKey)>rank))||null;
  addShelf(grid,g.label,sample,g.key,before,false,{card:g.card});
 }
 if(anchor?.isConnected){
  const delta=anchor.getBoundingClientRect().top-top;
  if(Math.abs(delta)>1){
   window.scrollBy({top:delta,behavior:'instant'});
   window.dispatchEvent(new Event('cinemate:scroll-adjusted'));
  }
 }
 if(discovery?.grid===grid){
  discovery.groups=allDiscoveryGroups(discovery.movieGroups);
  // Incorporate late arrivals without resetting visible rows or the scroll position.
  for(const type of new Set(discovery.groups.map(g=>g.type)))if(!discovery.typeOrder.includes(type))discovery.typeOrder.push(type);
 }
}
window.addEventListener('cinemate:home-collections',e=>{
 const d=e.detail;if(!Array.isArray(d?.items)||typeof d.card!=='function')return;
 homeCollectionData={items:d.items,card:d.card,artSource:typeof d.artSource==='function'?d.artSource:null};homeCollectionState='ready';if(!$('searchPanel').hidden)render();else insertHomeSeries();
});

window.addEventListener('cinemate:home-collections-error',()=>{homeCollectionState='error';if(!$('searchPanel').hidden)render()});

// A bounded rolling discovery window, below the complete editorial catalog.
// No new catalog requests; discard only extra rows that have left the viewport.
const DISCOVERY_LIMIT=6,DISCOVERY_BATCH=2,DISCOVERY_FILMS=12;
let discovery=null,discoveryFrame=0,lastDiscoveryScroll=window.scrollY;
function nextDiscoveryGroup(state){
 const types=state.typeOrder.filter(t=>state.groups.some(g=>g.type===t));
 if(!types.length)return null;
 const index=types.indexOf(state.lastType);
 const type=types[(index+1)%types.length];
 state.lastType=type;
 const available=state.groups.filter(g=>g.type===type);
 let queue=(state.groupQueues.get(type)||[]).filter(key=>available.some(g=>g.key===key));
 if(!queue.length){
  queue=randomSample(available,available.length).map(g=>g.key);
  if(queue.length>1&&queue[0]===state.lastGroup.get(type))queue.push(queue.shift());
 }
 const key=queue.shift();state.groupQueues.set(type,queue);state.lastGroup.set(type,key);
 return available.find(g=>g.key===key);
}
function discoveryMovies(state,group){
 const keyOf=m=>String(m.id??m.slug??m.title);
 const list=group.movies,byId=new Map(list.map(m=>[keyOf(m),m]));
 let queue=(state.itemQueues.get(group.key)||[]).filter(k=>byId.has(k));
 const previous=state.previous.get(group.key)||[];
 const picked=[],seen=new Set(),limit=Math.min(DISCOVERY_FILMS,byId.size);
 while(picked.length<limit){
  if(!queue.length){
   const fresh=orderShelfArt(randomSample([...byId.values()],byId.size)).map(keyOf);
   queue=[...fresh.filter(k=>!previous.includes(k)),...fresh.filter(k=>previous.includes(k))];
  }
  const key=queue.shift();if(seen.has(key))continue;
  seen.add(key);picked.push(byId.get(key));
 }
 state.itemQueues.set(group.key,queue);state.previous.set(group.key,picked.map(keyOf));
 return picked;
}
function stopDiscovery(){
 discovery=null;
 if(discoveryFrame){cancelAnimationFrame(discoveryFrame);discoveryFrame=0}
 lastDiscoveryScroll=window.scrollY;
}
function discoveryVisible(state){
 return state===discovery&&state.marker.isConnected&&!document.body.inert&&!document.hidden&&!document.body.classList.contains('film-detail')&&!document.body.classList.contains('catalog-filtered');
}
function discardDiscoveryRow(state){
 const first=state.rows[0];
 // The fixed catalog is never removed, and a focused or visible extra row is protected.
 if(!first||first.getBoundingClientRect().bottom>0||first.contains(document.activeElement))return false;
 const anchor=first.nextElementSibling;
 const before=anchor?anchor.getBoundingClientRect().top:0;
 if(shelfObserver)shelfObserver.unobserve(first);
 if(shelfPreloadObserver)shelfPreloadObserver.unobserve(first);
 const rail=first.querySelector('.shelf-rail');if(rowObserver&&rail)rowObserver.unobserve(rail);
 first.remove();state.rows.shift();
 if(anchor&&anchor.isConnected){
  const delta=anchor.getBoundingClientRect().top-before;
  if(Math.abs(delta)>0.5){window.scrollBy({top:delta,behavior:'instant'});window.dispatchEvent(new Event('cinemate:scroll-adjusted'))}
 }
 lastDiscoveryScroll=window.scrollY;
 return true;
}
function extendDiscovery(state,manual=false){
 if(!discoveryVisible(state)||state.busy)return;
 state.busy=true;
 let firstNew=null;
 try{
  for(let i=0;i<DISCOVERY_BATCH;i++){
   if(state.rows.length>=DISCOVERY_LIMIT&&!discardDiscoveryRow(state))break;
   const group=nextDiscoveryGroup(state);if(!group)break;
   const section=addShelf(state.grid,group.label,discoveryMovies(state,group),group.key,state.marker,true,{card:group.card});
   if(section){state.rows.push(section);if(!firstNew)firstNew=section}
  }
  if(manual&&firstNew){
   const target=firstNew.querySelector('.shelf-rail');
   if(target)target.focus({preventScroll:true});
   firstNew.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
  }
 }finally{state.busy=false;lastDiscoveryScroll=window.scrollY}
}
function startDiscovery(grid,groups,last){
 const eligible=moviesOnly?groups.map(g=>({...g,type:'peliculas'})):allDiscoveryGroups(groups);
 if(!eligible.length)return;
 const marker=el('div',null,'discovery-tail'),more=el('button','Seguir explorando','shelf-all discovery-more');
 more.type='button';marker.append(more);grid.append(marker);
 const state={grid,marker,movieGroups:groups,groups:eligible,typeOrder:['peliculas','series','infantil','documentales','musica'],lastType:'peliculas',groupQueues:new Map(),lastGroup:new Map([['peliculas',last]]),itemQueues:new Map(),previous:new Map(),rows:[],busy:false};
 for(const g of eligible)state.previous.set(g.key,(homeExtraSamples.get(g.key)|| (g.type==='peliculas'?randomHomeMovies(g):g.movies).slice(0,DISCOVERY_FILMS)).map(m=>String(m.id??m.slug??m.title)));
 discovery=state;lastDiscoveryScroll=window.scrollY;
 more.onclick=()=>extendDiscovery(state,true);
}
window.addEventListener('scroll',()=>{
 const current=window.scrollY,down=current>lastDiscoveryScroll;lastDiscoveryScroll=current;
 const state=discovery;
 if(!down||!state||discoveryFrame||!discoveryVisible(state))return;
 discoveryFrame=requestAnimationFrame(()=>{
  discoveryFrame=0;
  if(discoveryVisible(state)&&state.marker.getBoundingClientRect().top<window.innerHeight+240)extendDiscovery(state);
 });
},{passive:true});
function renderCollectionSearch(q,visual){
 const terms=searchText(q).split(/\s+/).filter(Boolean),query=searchText(q);
 let total=0;
 for(const [type,label] of [['infantil','Infantil'],['documentales','Documentales'],['musica','Música']]){
  const section=$('searchCollection-'+type),grid=$('searchCollectionGrid-'+type),note=$('searchCollectionNotice-'+type);
  if(!section||!grid||!note)continue;
  grid.replaceChildren();note.replaceChildren();
  const enabled=(!visual&&searchType==='todo')||searchType===type;
  section.hidden=!enabled;if(!enabled)continue;
  const indexed=s=>cachedSearchText(collectionTextCache,s,()=>[s.title,window.CMDiscover?.info(s).keywords,window.CMDiscover?.info(s).people,s.year,s.genre,s.originalGenre,s.network,s.publisher,s.synopsis,s.director,...(s.episodes||[]).map(e=>e?.title)]);
  const rank=s=>{const title=indexed(s).title;return title===query?0:title.startsWith(query)?1:title.includes(query)?2:3};
  let list=visual?visual.list:homeCollectionData.items.filter(s=>s.section===type&&terms.every(t=>indexed(s).text.includes(t)));
  if(!visual)list.sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title,'es'));
  if(!q&&searchType==='todo')list=list.slice(0,12);
  if(homeCollectionState==='loading')note.textContent='Cargando '+label.toLowerCase()+'…';
  if(homeCollectionState==='error'){note.append(document.createTextNode('No se pudo cargar esta sección. '));const retry=el('button','Reintentar','shelf-all');retry.type='button';retry.onclick=()=>location.reload();note.append(retry)}
  if(!list.length&&homeCollectionState==='ready'&&searchType===type)note.textContent='No encontramos títulos que coincidan con la búsqueda.';
  if(homeCollectionData.card){const frag=document.createDocumentFragment();for(const item of list)frag.append(homeCollectionData.card(item));grid.append(frag)}
  section.hidden=!list.length&&!note.textContent;
  total+=list.length;
 }
 return total;
}
let readingRows,readingPending,lastReading='';
if(!window.cmReading)document.getElementById('cmReadingScript')?.addEventListener('load',()=>{
 if(!$('searchPanel').hidden&&(searchType==='biblioteca'||(searchType==='todo'&&$('search').value.trim())))render()
},{once:true});
const readingClean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const readingArt=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){readingArt.unobserve(e.target);window.cmReading.art(e.target,e.target.readingId).catch(()=>{})}
},{rootMargin:'120px'});
function renderReading(q){
 const box=$('readingMatches'),grid=$('readingGrid'),note=$('readingNote');
 if(!box||!window.cmReading)return 0;
 if(searchType!=='biblioteca'&&!(q&&searchType==='todo')){box.hidden=true;lastReading='';readingArt.disconnect();grid.replaceChildren();return 0}
 box.querySelector('h3 a').href='/biblioteca?q='+encodeURIComponent(q);const query=readingClean(q),stamp=searchType+'|'+query;
 if(!readingRows){
  box.hidden=false;note.textContent='Buscando en Biblioteca…';
  if(!readingPending)readingPending=window.cmReading.lookup().then(entries=>{
   readingRows=entries.map(([name,by,id])=>[name,by,id,readingClean(name),readingClean(by)]);
   if(!$('searchPanel').hidden)render()
  }).catch(()=>{readingPending=null;note.replaceChildren();const b=document.createElement('button');b.textContent='Reintentar búsqueda';b.onclick=()=>render();note.append(b)});
  return 1
 }
 if(stamp===lastReading)return grid.childElementCount;
 lastReading=stamp;readingArt.disconnect();grid.replaceChildren();note.textContent='';
 const words=query.split(' '),hits=[],seen=new Set();
 for(const row of readingRows){
  const [,by,,title,info]=row;
  if(!words.every(w=>title.includes(w)||info.includes(w)))continue;
  const tag=title+'|'+info;
  if(seen.has(tag))continue;
  seen.add(tag);hits.push([title===query?0:title.startsWith(query+' ')?1:words.every(w=>title.includes(w))?2:3,row])
 }
 hits.sort((a,b)=>a[0]-b[0]);
 box.hidden=!hits.length;
 if(searchType==="todo"&&hits.length>6)hits.length=6;
 let n=0;
 const more=document.createElement('div');
 const pages=new IntersectionObserver(entries=>{if(!more.isConnected)return pages.disconnect();if(entries[0].isIntersecting)batch()},{rootMargin:'400px'});
 function batch(){
  const end=Math.min(n+12,hits.length);
  for(;n<end;n++){
   const [name,by,id]=hits[n][1],card=document.createElement('article');card.className='film';
   card.innerHTML='<a class="poster"><img loading="lazy" decoding="async" src="/mate-transparent-icon.webp"></a><h3></h3><p></p><a class="primary">Leer</a>';
   const url='/biblioteca#'+(typeof id==='number'?'item-'+id:id);
   for(const a of card.querySelectorAll('a'))a.href=url;
   card.querySelector('h3').textContent=name;card.querySelector('p').textContent=by;
   const img=card.querySelector('img');img.alt=name;img.readingId=id;grid.append(card);readingArt.observe(img)
  }
  if(n>=hits.length){more.remove();pages.disconnect()}
 }
 batch();
 if(n<hits.length){more.style.height='2px';note.append(more);pages.observe(more)}
 return hits.length
}

// Visual navigation uses the same eligible titles, cards and detail routes as text search.
const searchTopics=['Actores','Directores','Géneros','Años','Países','Mejor puntuadas','Marvel','DC','Anime','Premiadas','Clásicos','Sagas'];
const topicLabels={6:'Marvel',7:'DC',8:'Anime',9:'Ganadoras del Oscar',10:'Grandes clásicos'};
let publicRefs,refsPending;
function searchReference(m){
 const row=publicRefs?.[m.id];
 return row&&row[0]===String(m.year)?row:null
}
function searchRating(m){
 const row=searchReference(m);
 if(!row||m.vote_average||m.voteAverage||m.tmdbRating)return window.CMDiscover?.info(m).score||0;
 return row[2]>=7&&row[3]>=100?(row[2]*row[3]+650)/(row[3]+100):0
}
function topicValues(m,i){
 const names=(...raw)=>raw.flat(2).map(x=>typeof x==='object'?x?.name:x).filter(Boolean);
 const split=(...raw)=>names(...raw).flatMap(v=>String(v).split(/[,;·|/]/)).map(x=>x.trim()).filter(Boolean);
 switch(i){
  case 0:return window.CMDiscover?.info(m).cast||[];
  case 1:return split(m.director,m.directors);
  case 2:return split(m.genre,m.genres,m.network,m.originalGenre);
  case 3:return /^\d{4}$/.test(m.year)?[String(m.year)]:[];
  case 4:{
   const countries=split(m.country,m.countries,m.productionCountry,m.production_countries);
   return countries.length?countries:searchReference(m)?.[1]||[]
  }
  case 11:{
   const groups=names(m.saga,m.franchise,m.collection,m.belongs_to_collection);
   const title=searchText([m.title,m.original,m.originalTitle,m.aliases].join(' '));
   for(const label of window.CMDiscover?.info(m).labels||[])if(['Harry Potter','Star Wars','Rápidos y Furiosos','Jurassic Park'].includes(label)||/^colección /i.test(label))groups.push(label);
   for(const name of ['Batman','Superman','Spider-Man','Rocky','Indiana Jones','El padrino','El señor de los anillos','Volver al futuro','Star Trek','Iron Man','Halloween']){
    if((' '+title+' ').includes(' '+searchText(name)+' '))groups.push(name)
   }
   return groups
  }
  default:return []
 }
}
function visualSearch(source,q){
 const box=$('visualSearch');
 if(!box)return null;
 box.replaceChildren();box.hidden=true;
 if(q||!['todo','peliculas','series','infantil','documentales','musica'].includes(searchType))return null;
 const film=searchType==='todo'||searchType==='peliculas',series=searchType==='series';
 if(series)loadSearchSeries();
 const items=film?source:series?searchableSeries:homeCollectionData.items.filter(m=>m.section===searchType);
 if(!items.length&&!film)return null;
 const params=new URLSearchParams(location.search),index=searchTopics.indexOf(params.get('explorar')),group=params.get('grupo');
 const title=el('h2'),head=el('div',null,'cm-visual-head'),body=el('div',null,'cm-topic-grid');
 head.append(title);box.append(head,body);box.hidden=false;
 function go(topic,value){
  const url=new URL(searchUrl('',searchType),location.origin);
  if(topic)url.searchParams.set('explorar',topic);
  if(value)url.searchParams.set('grupo',value);
  history.pushState({cmSearchPage:true,cmTopic:true},'',url);
  render();$('searchPanel').scrollIntoView({block:'start'})
 }
 function button(name,action,where=body){
  const b=el('button');b.type='button';b.append(el('span',name));b.onclick=action;where.append(b);return b
 }
 if(index<0){
  const label=film?'películas':$('searchTypes').querySelector('[aria-pressed=true]').textContent.toLowerCase();
  title.textContent='Explorar '+label;
  searchTopics.forEach((name,i)=>{
   if(!film&&!items.some(m=>i===5?searchRating(m):topicLabels[i]?window.CMDiscover?.info(m).labels.has(topicLabels[i]):topicValues(m,i).length))return;
   const b=button(name,()=>go(name));
   b.style.backgroundPosition=(i%4*100/3)+'% '+(Math.floor(i/4)*50)+'%'
  });
  if(!body.childElementCount){box.hidden=true;return null}
  // Keep direct browsing available for small collections and the all-content view.
  return film&&searchType==='peliculas'?{menu:true}:null
 }
 const name=searchTopics[index];
 title.textContent=name;
 button('‹ '+(group?name:'Categorías'),()=>history.state?.cmTopic?history.back():go(group?name:null),head);
 function message(text){body.replaceChildren(el('p',text));return {menu:true}}
 if(film&&(index===4||index===5)&&!publicRefs){
  if(!refsPending)refsPending=fetch('/sala-referencias.json').then(r=>r.json()).then(d=>publicRefs=d.films||{}).catch(()=>{publicRefs={}}).finally(()=>{if(!$('searchPanel').hidden)render()});
  return message('Cargando…')
 }
 if(!items.length)return message('Cargando…');
 let list;
 if(index===5){
  list=items.filter(m=>searchRating(m)>0).sort((a,b)=>searchRating(b)-searchRating(a));
  if(list.some(m=>searchReference(m)&&!m.vote_average))title.textContent+=' · TMDB 2017'
 }else if(topicLabels[index]){
  list=items.filter(m=>window.CMDiscover?.info(m).labels.has(topicLabels[index]))
 }else{
  const map=new Map();
  for(const item of items){
   const seen=new Set();
   for(const label of topicValues(item,index)){
    const key=searchText(label);
    if(!key||seen.has(key)||/^(varios|desconocido|sin datos|unknown|n a)$/.test(key))continue;
    seen.add(key);
    if(!map.has(key))map.set(key,{key,label,items:[]});
    map.get(key).items.push(item)
   }
  }
  if(!group){
   const rows=[...map.values()].sort((a,b)=>index===3?b.label-a.label:b.items.length-a.items.length||a.label.localeCompare(b.label,'es'));
   if(!rows.length)return message('Sin resultados en esta sección.');
   body.className='cm-topic-options';
   let next=0;
   const more=button('Ver más',batch,box);
   function batch(){
    for(const row of rows.slice(next,next+36)){
     const b=button(row.label,()=>go(name,row.key));
     b.append(el('small',String(row.items.length)));
     if(index===0||index===1){
      const m=row.items[0],a=index===0?movieCast(m).find(v=>searchText(v.name)===row.key):null;
      const url=a?.photo||m.poster;
      if(https(url)){const img=el('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();img.src=url;b.prepend(img)}
     }
    }
    next+=36;more.hidden=next>=rows.length
   }
   batch();return {menu:true}
  }
  const match=map.get(group);list=match?.items||[];title.textContent=match?.label||name
 }
 if(!list.length)return message('Sin resultados en esta sección.');
 body.remove();
 return {list,film}
}

function renderSearch(){
 const q=$('search').value.trim(),source=pendingCatalog?listedFilms(pendingCatalog.movies):movies,grid=$('grid');
 const filmsHeading=$('searchFilmsHeading');
 document.body.classList.add('catalog-filtered');
 $('resultHeader').hidden=true;grid.replaceChildren();grid.className='films';
 $('clearSearch').hidden=!$('search').value;
 for(const b of $('searchTypes').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.type===searchType));
 $('genreLabel').textContent='Géneros';for(const b of $('genreMenu').querySelectorAll('button[data-genre]'))b.setAttribute('aria-pressed',String(b.dataset.genre===''));
 const visual=visualSearch(source,q);
 if(visual?.menu){
  for(const id of ['actorMatches','seriesMatches','readingMatches','searchCollection-infantil','searchCollection-documentales','searchCollection-musica'])if($(id))$(id).hidden=true;
  filmsHeading.hidden=true;$('count').textContent='';$('catalogState').hidden=catalogReady||$('retry').hidden;
  return
 }
 const showActors=(searchType==='todo'||searchType==='actores')&&(!!q||searchType==='actores');
 const actors=renderActorMatches(source,showActors?q:'',showActors&&searchType==='actores'&&!q)||0;
 const seriesCount=renderSeriesSearch(q,visual),collectionCount=renderCollectionSearch(q,visual);
 let list=visual?(visual.film?visual.list:[]):searchType==='todo'||searchType==='peliculas'?source.filter(m=>matchesSearch(m,q)):[];
 if(!visual&&!q&&searchType==='todo')list=list.slice(-12).reverse();
 else if(!visual)list.sort((a,b)=>a.title.localeCompare(b.title,'es'));
 filmsHeading.hidden=!!visual||!list.length;filmsHeading.textContent=!q&&searchType==='todo'?'Agregadas recientemente':'Películas';
 $('count').textContent='';
 const includeFilms=searchType==='todo'||searchType==='peliculas',includeSeries=searchType==='todo'||searchType==='series',includeActors=searchType==='todo'||searchType==='actores';
 const movieLoading=!catalogReady&&(includeFilms||includeActors)&&$('retry').hidden;
 const seriesLoading=includeSeries&&seriesSearchState==='loading';
 const includeCollections=['todo','infantil','documentales','musica'].includes(searchType),collectionsPending=includeCollections&&homeCollectionState!=='ready';
 const total=list.length+actors+seriesCount+collectionCount+renderReading(q);
 if(!catalogReady&&(includeFilms||includeActors)){
  $('catalogState').hidden=false;if(movieLoading)$('status').textContent='Cargando películas y repartos…';
 }else{
  $('retry').hidden=true;$('catalogState').hidden=total>0||seriesLoading||collectionsPending||(includeSeries&&seriesSearchState==='error');
  $('status').textContent=total?'':q?'No encontramos coincidencias. Probá con otro nombre o título.':searchType==='actores'?'Todavía no hay repartos disponibles.':searchType==='series'?'No hay series disponibles.':includeCollections?'No hay títulos disponibles.':'No hay películas disponibles.';
 }
 if(window.CineMATECatalogScroll)window.CineMATECatalogScroll.gridList(grid,list,filmCard,{visible:()=>!$('searchPanel').hidden});else{const fragment=document.createDocumentFragment();for(const m of list)fragment.append(filmCard(m));grid.append(fragment)}
}
// Reuse the sorted list and its genre index until the catalog object changes.
const browseOrder=new WeakMap();
let exploreArtObserver;
function render(){
 exploreArtObserver?.disconnect();
 exploreArtObserver=null;
 window.CineMATECatalogScroll?.stop($('grid'));
 stopDiscovery();
 if(rowObserver)rowObserver.disconnect();
 if(!$('searchPanel').hidden){if(shelfObserver)shelfObserver.disconnect();if(shelfPreloadObserver)shelfPreloadObserver.disconnect();renderSearch();return}
 if($('readingMatches'))$('readingMatches').hidden=true;lastReading='';
 $('searchFilmsHeading').hidden=true;$('seriesMatches').hidden=true;$('seriesSearchGrid').replaceChildren();
 for(const type of ['infantil','documentales','musica']){const section=$('searchCollection-'+type),grid=$('searchCollectionGrid-'+type);if(section)section.hidden=true;if(grid)grid.replaceChildren()}
 setupShelfObserver();
 rowObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const e of entries)e.target.dispatchEvent(new Event('scroll'))}):null;
 const q='',g=selectedGenre;
 const source=(q||g)&&pendingCatalog?listedFilms(pendingCatalog.movies):movies;
 const chosen=source!==movies&&g.startsWith('__cm_')?window.CMDiscover?.groups(source).find(x=>'__cm_'+genreKey(x.label)===g)||{label:curated.get(g)?.label,items:[]}:curated.get(g);
 const reuse=!q&&!g&&!chosen&&phoneCatalog;
 let list=reuse&&browseOrder.get(source);
 if(!list){
  list=chosen?distinctShelf(chosen.items):source.filter(m=>(!g||g==='__recientes'||(movieGenres(m).length?movieGenres(m).map(genreKey).includes(g):g==='__sin_genero'))&&matchesSearch(m,q));
  if(g==='__recientes')list.reverse();
  else if(!chosen){
   const compare=new Intl.Collator('es').compare;
   list.sort((a,b)=>Number(!!b.featured)-Number(!!a.featured)||compare(a.title,b.title));
  }
  if(reuse)browseOrder.set(source,list)
 }
 const grid=$('grid');grid.replaceChildren();grid.className=q||g?'films':'catalog-shelves';renderActorMatches(source,q);
 $('count').textContent='';if(catalogReady){$('catalogState').hidden=list.length>0;$('status').textContent=list.length?'':source.length?'No hay películas que coincidan con la búsqueda.':'La cartelera todavía no tiene películas publicadas.';$('retry').hidden=true;}const filtered=Boolean(q||g);document.body.classList.toggle('catalog-filtered',filtered);$('resultHeader').hidden=!filtered;$('resultTitle').textContent=q?'Resultados de búsqueda':g==='__recientes'?'Agregadas recientemente':(chosen?.label||genreGroups(movies).find(x=>x.key===g)?.label||'Películas');$('genreLabel').textContent=g?(chosen?.label||genreGroups(movies).find(x=>x.key===g)?.label||'Géneros'):'Géneros';$('clearSearch').hidden=!$('search').value;for(const b of $('genreMenu').querySelectorAll('button[data-genre]'))b.setAttribute('aria-pressed',String(b.dataset.genre===g));
 if(q||g){
  if(!catalogReady){$('catalogState').hidden=false;if($('retry').hidden)$('status').textContent='Cargando catálogo…';return}
  if(window.CineMATECatalogScroll)window.CineMATECatalogScroll.gridList(grid,list,filmCard,{visible:()=>!document.body.classList.contains('film-detail')});else for(const m of list)grid.append(filmCard(m));return
 }
 if(!list.length)return;
 const showPick=label=>{
  const key='__cm_'+genreKey(label),group=curated.get(key);
  if(group)addShelf(grid,label,distinctShelf(group.items).slice(0,20),key,null,false,{curated:true});
 };
 if(!moviesOnly){
  showPick('Grandes éxitos de taquilla');
  showPick('Clásicos que hicieron historia');
 }
 showPick('Lo mejor de CineMATE');
 if(!moviesOnly){
  try{
   const profile=window.CineMATEProgress?.scope();
   if(profile){
    const progress=JSON.parse(localStorage.getItem('cm-progress-v1:'+profile)||'[]');
    const seen=new Map(movies.map(m=>['movie:'+m.id,m]));
    const resume=progress.reverse().filter(r=>r.time>=10).map(r=>seen.get(r.key)).filter(Boolean);
    addShelf(grid,'Continuar viendo',resume.slice(0,20),'__cm_resume',null,false,{curated:true,resume:true});
   }
  }catch{}
 }
 showPick('Las mejor valoradas');
 // Apps Script returns rows in insertion order; take the last twenty catalog entries.
 addShelf(grid,'Agregadas recientemente',movies.slice(-20).reverse());
 const pinned=['Películas imprescindibles','Marvel','DC','Anime','Doramas y cine coreano','Para disfrutar en familia','Terror y suspenso','Joyas ocultas','Grandes clásicos'];
 for(const label of pinned)showPick(label);
 if(curated.size){
  const section=el('section',null,'catalog-shelf'),rail=el('div',null,'shelf-rail');
  section.dataset.shelfKey='__cm_explore';
  const head=el('div',null,'shelf-head'),actions=el('div',null,'shelf-actions');
  head.append(el('h3','Explorar colecciones','shelf-title'),actions);
  rail.setAttribute('aria-label','Explorar colecciones');
  for(const [dir,icon,label] of [[-1,'‹','Anteriores'],[1,'›','Siguientes']]){
   const b=el('button',icon);b.type='button';b.setAttribute('aria-label',label+' colecciones');
   b.style.cssText='border:0;border-radius:50%;background:#24383e;color:white;font-size:22px;cursor:pointer;width:36px;height:36px';
   b.onclick=()=>rail.scrollBy({left:dir*rail.clientWidth*.85,behavior:reducedMotion.matches?'instant':'smooth'});
   actions.append(b);
  }
  section.append(head,rail);
  rail.style.cssText='display:flex;overflow-x:auto;gap:12px;padding:8px 4px 14px';
  if(phoneCatalog&&typeof IntersectionObserver==='function'){
   exploreArtObserver=new IntersectionObserver((entries,observer)=>{
    for(const entry of entries)if(entry.isIntersecting){
     const tile=entry.target;
     observer.unobserve(tile);
     tile.style.backgroundImage=tile.dataset.exploreArt;
     delete tile.dataset.exploreArt
    }
   },{rootMargin:'550px 380px'})
  }
  for(const [key,{label,items}] of curated){
   const tile=el('a',label);
   tile.href=movieCatalogUrl(key);
   tile.style.cssText='scroll-snap-align:start;flex:0 0 clamp(155px,19vw,255px);min-height:100px;display:flex;align-items:end;padding:14px;border-radius:12px;color:white;background:#143537 center 30%/cover;font-weight:700;line-height:1.2;overflow-wrap:anywhere;text-decoration:none';
   const art=items.find(m=>https(m.backdrop)||https(m.poster));
   const url=https(art?.backdrop)||https(art?.poster);
   if(url){
    const image='linear-gradient(#07151b33,#07151bef),url('+JSON.stringify(url.href)+')';
    if(exploreArtObserver){tile.dataset.exploreArt=image;exploreArtObserver.observe(tile)}
    else tile.style.backgroundImage=image
   }
   rail.append(tile);
  }
  grid.insertBefore(section,grid.querySelector('[data-shelf-key="__cm_peliculas imprescindibles"]')||grid.querySelector('[data-shelf-key="__cm_marvel"]')||null);
 }
 if(!moviesOnly)addShelf(grid,'Especiales navideños',movies.filter(m=>{const genres=movieGenres(m).map(genreKey);return genres.includes('navidad')&&!genres.some(g=>/\b(terror|horror|slasher)\b/.test(g))}).reverse(),'navidad');
 const groups=homeGroups(list).filter(g=>(moviesOnly||g.key!=='navidad')&&!(curated.has('__cm_'+g.key)&&pinned.some(x=>genreKey(x)===g.key))&&!(curated.size&&g.key==='cine clasico'));
 for(const group of groups)addShelf(grid,group.label,randomHomeMovies(group),group.key);
 if(!moviesOnly){insertHomeSeries();loadSearchSeries();}
 startDiscovery(grid,groups,groups.at(-1)?.key);
}
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const hero=$('hero'),controls=$('heroControls'),dots=$('heroDots'),HERO_INTERVAL=5000,HERO_TRANSITION=1200,HERO_LIMIT=phoneCatalog?.save?2:phoneCatalog?.light?4:8;
const PINNED_HERO=Object.freeze({"id":"featured-filosofia-aqui-y-ahora","title":"Filosofía aquí y ahora","genre":"Documental · Filosofía","director":"José Pablo Feinmann","synopsis":"José Pablo Feinmann recorre la historia de la filosofía y examina las ideas de grandes pensadores en relación con la política, la sociedad, la cultura y la historia argentina y latinoamericana.","poster":"/featured/feinmann.webp","posterFallbacks":["https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg/1280px-Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg","https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg/3840px-Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg","https://i.ytimg.com/vi/MMPwE6Uv5Tw/maxresdefault.jpg","https://i.ytimg.com/vi/MMPwE6Uv5Tw/sddefault.jpg","https://i.ytimg.com/vi/MMPwE6Uv5Tw/hqdefault.jpg"],"collectionPath":"/documentales.html?id=filosofia-aqui-y-ahora&v=2"});
const PIGLIA_HERO=Object.freeze({"id":"featured-borges-por-piglia","title":"Borges por Piglia","year":2013,"genre":"Documental · Literatura","director":"Ricardo Piglia","synopsis":"En cuatro clases abiertas de 2013, Ricardo Piglia propone una lectura de Jorge Luis Borges a partir de su poética, la memoria, la violencia, la biblioteca, la historia y la política. Una coproducción de la Biblioteca Nacional Mariano Moreno y la TV Pública.","poster":"https://www.cadena3.com/admin/playerswf/fotos/ARCHI_896471.jpg","posterFallbacks":["https://i.ytimg.com/vi/yelG-mQKnMc/hqdefault.jpg"],"collectionPath":"/documentales.html?id=borges-por-piglia&v=2"});
let heroMovies=[],heroIndex=0,heroPaused=false,heroFocused=false,heroTouch=null,heroDrag=null,heroNextAt=0,heroPress=false;
window.addEventListener('cinemate:catalog-resume',()=>{armHero();updateShelfReveals()});
function stopHero(){heroNextAt=Date.now()+HERO_INTERVAL}
function heroHasKeyboardFocus(){const active=document.activeElement;return heroFocused&&!!active&&(hero.contains(active)||controls.contains(active))&&active.matches(':focus-visible')}
function armHero(delay=HERO_INTERVAL){heroNextAt=Date.now()+(typeof delay==='number'?delay:HERO_INTERVAL)}
// Un único reloj estable: el cursor inmóvil y el reproductor abierto no bloquean la portada.
setInterval(()=>{
 if(document.body.inert||document.body.classList.contains('film-detail')||document.body.classList.contains('catalog-filtered')||hero.dataset.state!=='ready'||heroMovies.length<2||heroPaused||heroHasKeyboardFocus()||heroTouch||heroDrag||heroPress||heroMoving||document.hidden)return;
 if(Date.now()>=heroNextAt){advanceHero(1)}
},100);
function updatePause(){const b=$('heroPause');b.textContent=heroPaused?'Reanudar carrusel':'Pausar carrusel';b.setAttribute('aria-label',b.textContent)}
function syncDots(){
 const buttons=[...dots.children];buttons.forEach((b,i)=>{if(i===heroIndex)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
 const active=buttons[heroIndex];if(active){const left=active.offsetLeft-dots.offsetLeft, right=left+active.offsetWidth;if(left<dots.scrollLeft)dots.scrollLeft=left;else if(right>dots.scrollLeft+dots.clientWidth)dots.scrollLeft=right-dots.clientWidth}
}
let heroMoving=false;
const heroDesktop=window.matchMedia('(any-pointer: fine)');
// Explicit slideshow motion, scoped to the carousel; other reduced-motion settings remain intact.
const heroFrame=()=>new Promise(resolve=>{const timer=setTimeout(resolve,100);requestAnimationFrame(()=>{clearTimeout(timer);resolve()})});
function heroWaitForMotion(incoming,move){
 return new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);incoming.removeEventListener('transitionend',onEnd);resolve()};
  const onEnd=e=>{if(e.target===incoming&&e.propertyName==='transform')done()};
  const timer=setTimeout(done,HERO_TRANSITION+150);
  incoming.addEventListener('transitionend',onEnd);move();
 });
}
const posterCache=new Map(),readyHeroImages=new Set();
const HERO_MIN_WIDTH=1280,HERO_MIN_HEIGHT=720;
function heroAudienceKey(title,year){return normalize(title).replace(/[^a-z0-9]+/g,' ').trim()+'|'+String(year||'').slice(0,4)}
const heroAudienceTitles=new Set([["Batman",2022],["The Batman",2022],["Batman inicia",2005],["Batman Begins",2005],["Batman: el caballero de la noche asciende",2012],["The Dark Knight Rises",2012],["Thor",2011],["Thor: Un mundo oscuro",2013],["Thor: Ragnarok",2017],["Thor: Amor y trueno",2022],["Fuego contra fuego",1995],["Heat",1995],["Perros de la calle",1992],["Reservoir Dogs",1992],["El quinto elemento",1997],["Comando",1985],["Point Break",1991],["Papá por siempre",1993],["Mujer bonita",1990],["Pretty Woman",1990],["Ciudadano Kane",1941],["Las aventuras de Robin Hood",1938],["Perdición",1944],["Laura",1944],["El tercer hombre",1949],["Un tranvía llamado deseo",1951],["La malvada",1950],["Terciopelo azul",1986],["Cayo Largo",1948],["La jungla de asfalto",1950],["Sin novedad en el frente",1930],["Fuego en el cuerpo",1981],["Capitán de mar y guerra",2003],["Lawrence de Arabia",1962],["El cuervo",1994],["El francotirador",1978],["Conan el Bárbaro",1982],["Nueve reinas",2000],["El secreto de sus ojos",2009],["Relatos salvajes",2014],["Juan Moreira",1973],["El hijo de la novia",2001],["Argentina, 1985",2022],["El clan",2015],["La historia oficial",1985],["La odisea de los giles",2019],["El robo del siglo",2020],["Manuelita",1999],["Patoruzito",2004],["Halloween",1978],["El nombre de la rosa",1986],["Doce del patíbulo",1967],["El proyecto de la bruja de Blair",1999],["Invasión",1997],["Highlander: El inmortal",1986],["Lock & Stock",1998],["Los Vengadores",2012],["The Avengers",2012],["El transportador 3",2008],["Transporter 3",2008],["Batman",1966],["Batman: la máscara del fantasma",1993],["Batman: año uno",2011],["Batman: bajo cero",1998],["Casablanca",1942],["Doce hombres en pugna",1957],["12 Angry Men",1957],["Al este del paraíso",1955],["El ocaso de una vida",1950],["Sunset Boulevard",1950],["Nido de ratas",1954],["Halloween II",1981],["Halloween: El inicio",2007]].map(([t,y])=>heroAudienceKey(t,y)));
const heroAudienceArt=new Map(Object.entries({"batman|2022":["https://static1.squarespace.com/static/5e9a1686f716835e61268f2a/t/622b88a1b2fd8c568b0ebaf4/1647020193768/Better%2Bbat%2B.png?format=1500w"],"the batman|2022":["https://static1.squarespace.com/static/5e9a1686f716835e61268f2a/t/622b88a1b2fd8c568b0ebaf4/1647020193768/Better%2Bbat%2B.png?format=1500w"],"thor ragnarok|2017":["https://hdqwalls.com/wallpapers/thor-ragnarok-hd-2.jpg","https://images.hdqwalls.com/download/thor-ragnarok-movie-2018-8o-3840x2160.jpg"],"fuego contra fuego|1995":["https://s.afisha.ru/mediastorage/10/fd/d982baeda9a847fcb1bd50a1fd10.jpg"],"heat|1995":["https://s.afisha.ru/mediastorage/10/fd/d982baeda9a847fcb1bd50a1fd10.jpg"]}));
function heroAudienceKeys(m){return [m.title,m.original,m.originalTitle,m.original_title].filter(Boolean).map(t=>heroAudienceKey(t,m.year))}
function heroAudienceMatch(m){
 const y=Number(m.year);
 if(!y||y<1980||m.channel||m.collectionPath)return false;
 const names=[m.title,m.original,m.originalTitle,m.original_title].map(normalize).join(' ');
 return heroAudienceKeys(m).some(k=>heroAudienceTitles.has(k))||/\b(batman|thor|avengers|vengadores|spider[ -]?man|hombre arana|superman|jurassic|terminator|predator|depredador|rocky|rambo|matrix|alien|robocop|harry potter|star wars|indiana jones|titanic|gladiador|volver al futuro|back to the future|mision imposible|mission impossible|rapidos y furiosos|fast and furious|toy story|shrek|rey leon|transformers|karate kid|john wick|mad max|duro de matar|die hard|mortal kombat|street fighter|transportador|transporter|piratas del caribe|senor de los anillos|nueve reinas|relatos salvajes|secreto de sus ojos)\b/.test(names);
}
function heroExtraArt(m){return [...new Set(heroAudienceKeys(m).flatMap(k=>heroAudienceArt.get(k)||[]))]}
let approvedHeroArt=new Map(),heroSelectionVersion=0;
const heroQualityCache=new Map();
function qualityHeroImage(raw,priority='low'){
 let url;try{url=new URL(raw,location.origin);if(url.protocol!=='https:'||url.username||url.password)return Promise.resolve(null)}catch{return Promise.resolve(null)}
 const key=url.href;if(heroQualityCache.has(key))return heroQualityCache.get(key);
 const task=new Promise(resolve=>{const image=new Image();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;resolve(ok?{url:key,width:image.naturalWidth,height:image.naturalHeight}:null)};const timer=setTimeout(()=>{finish(false);image.removeAttribute('src')},4500);image.onload=()=>{const w=image.naturalWidth,h=image.naturalHeight;finish(w>=HERO_MIN_WIDTH&&h>=HERO_MIN_HEIGHT&&w/h>=1.4&&w/h<=2.5)};image.onerror=()=>finish(false);image.decoding='async';image.fetchPriority=priority;image.src=key;if(image.complete&&image.naturalWidth)image.onload()});
 heroQualityCache.set(key,task);return task;
}
async function qualifyHero(m,priority='low'){
 const local=localOpeningArt(m);
 const candidates=[local?.wide?local.url:'',customWideArt(m),storedWideArt(m),...heroExtraArt(m),m.collectionPath?m.poster:''].filter(Boolean);
 for(const url of new Set(candidates)){const approved=await qualityHeroImage(url,priority);if(approved)return {movie:m,art:approved}}
 if(!m.collectionPath&&m.year&&!heroBackdropsDisabled){await requestHeroBackdrop(m);const source=heroBackdrops.get(heroArtKey(m));if(source){const approved=await qualityHeroImage(source,priority);if(approved)return {movie:m,art:approved}}}
 // If no panorama is available, an original high-resolution poster remains preferable to an unrelated title.
 const poster=heroImageSource(m.poster);
 if(poster){const approved=await new Promise(resolve=>{const img=new Image();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(ok?{url:poster,width:img.naturalWidth,height:img.naturalHeight,portrait:true}:null)};const timer=setTimeout(()=>finish(false),4000);img.onload=()=>finish(img.naturalWidth>=500&&img.naturalHeight>=700);img.onerror=()=>finish(false);img.src=poster});if(approved)return {movie:m,art:approved}}
 return null;
}
const openingBank=Array.isArray(window.CM_OPENING)?window.CM_OPENING.filter(m=>m&&m.id&&m.title&&/^\/opening\/[a-f0-9]{24}\.webp$/.test(m.art||'')).slice(0,20):[];
let openingPick=null,openingShownAt=0;
const openingsById=new Map();
for(const item of openingBank){
 const id=String(item.id);
 if(!openingsById.has(id))openingsById.set(id,[]);
 openingsById.get(id).push(item);
}
function localOpeningArt(m){
 const item=openingsById.get(String(m.id))?.find(x=>x.source===(x.wide?m.backdrop:m.poster));
 return item?{url:new URL(item.art,location.origin).href,wide:!!item.wide}:null;
}
function chosenHeroArt(m){return localOpeningArt(m)?.url||wideArt(m)||m.poster}
function showOpening(){
 if(!openingBank.length)return false;
 const preferred=openingBank.filter(m=>m.wide&&heroAudienceMatch(m));
 if(!preferred.length)return false;
 const choices=preferred;
 openingPick=choices[Math.floor(Math.random()*choices.length)];
 openingShownAt=0;
 const slide=$('heroSlide'),img=$('heroImage'),m=openingPick;
 $('heroTitle').textContent=m.title;
 $('heroMeta').textContent=[m.year,m.genre,m.duration?m.duration+' min':'',m.director].filter(Boolean).join(' · ');
 $('heroSynopsis').textContent=m.synopsis||'Disponible en la cartelera de CineMATE.';
 $('heroPlay').hidden=true;
 const url=new URL(m.art,location.origin).href;
 img.onerror=()=>{if(!catalogReady){openingPick=null;img.hidden=true;hero.dataset.state='loading';$('heroLoading').hidden=false}};
 img.onload=()=>{img.hidden=false;openingShownAt=Date.now()};
 if(m.wide)img.dataset.cmWide='1';else delete img.dataset.cmWide;
 img.fetchPriority='high';img.decoding='async';img.src=url;img.hidden=false;
 if(img.complete&&img.naturalWidth)openingShownAt=Date.now();
 hero.dataset.state='ready';hero.setAttribute('aria-busy','false');$('heroLoading').hidden=true;
 markTMDB();
 return true;
}
function heroImageSource(url){
 if(url==='/featured/feinmann.webp')return new URL(window.matchMedia('(max-width:600px)').matches?'/featured/feinmann-mobile.webp':url,location.origin).href;
 const u=https(url);if(!u)return '';
 if(u.hostname==='image.tmdb.org'&&/^\/t\/p\/w1280\//.test(u.pathname)&&window.matchMedia('(max-width:600px)').matches)u.pathname=u.pathname.replace('/w1280/','/w780/');
 return u.href;
}
function preparePoster(url,priority='auto'){
 url=heroImageSource(url);if(!url)return Promise.resolve(false);
 if(posterCache.has(url))return posterCache.get(url);
 const image=new Image();image.fetchPriority=priority;image.decoding='async';
 const ready=new Promise(resolve=>{
  let done=false,timer=0;
  const finish=ok=>{if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;if(ok)readyHeroImages.add(url);resolve(ok)};
  timer=setTimeout(()=>{finish(false);image.removeAttribute('src')},6000);
  const loaded=()=>{if(typeof image.decode==='function')image.decode().then(()=>finish(true),()=>finish(image.naturalWidth>0));else finish(true)};
  image.onload=loaded;image.onerror=()=>finish(false);image.src=url;if(image.complete){if(image.naturalWidth)loaded();else finish(false)}
 });
 posterCache.set(url,ready);return ready;
}
// Panoramic art is optional. Never wait for it before presenting or moving a slide.
const heroBackdrops=new Map(),heroBackdropRequests=new Map();let heroBackdropsDisabled=false;
function heroArtKey(m){return JSON.stringify([String(m.id),m.title,m.year,m.director])}
function storedWideArt(m){const u=https(m?.backdrop);return u&&u.hostname==='image.tmdb.org'&&/^\/t\/p\/w1280\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:''}
function customWideArt(m){if(m?.panelBackdrop&&https(m.panelBackdrop))return m.panelBackdrop;const expected={'editorial-isidro-velazquez-2010':'https://cinemateca.pages.dev/isidro-portada.webp','editorial-odessa-1974':"https://m.media-amazon.com/images/S/pv-target-images/3cec9681476ee963f694d54cc7da71faee8789606b91734d09c607a0dda5292c._SX1080_FMjpg_.jpg"}[m.id];return expected&&https(m.backdrop)?.href===expected?expected:''}
function wideArt(m){return customWideArt(m)||storedWideArt(m)||heroBackdrops.get(heroArtKey(m))||''}
function markTMDB(){const credits=$('tmdbCredits');if(credits)credits.hidden=false}
function creditCatalogArt(list){if(list.some(m=>https(m.poster)?.hostname==='image.tmdb.org'||storedWideArt(m)||movieCast(m).some(a=>a.photo)))markTMDB()}
function setHeroArt(img,m,wide=''){
 const fallback=heroImageSource(m.poster);wide=heroImageSource(wide);
 img.onerror=null;img.onload=null;img.hidden=true;img.removeAttribute('src');delete img.dataset.cmWide;
 img.dataset.cmHeroKey=heroArtKey(m);
 if(m.collectionPath&&Array.isArray(m.posterFallbacks)){
  const candidates=[m.poster,...m.posterFallbacks].map(heroImageSource).filter(Boolean);let index=0;
  const advance=()=>{if(++index>=candidates.length){img.hidden=true;img.onload=img.onerror=null;return}img.src=candidates[index]};
  img.onload=()=>{if(img.naturalWidth<300){advance();return}img.hidden=false};
  img.onerror=advance;
  if(candidates.length){img.src=candidates[0];if(img.complete&&img.naturalWidth>=300)img.hidden=false;}
  return;
 }
 const show=(url,isWide)=>{
  if(!url){img.hidden=true;return}
  if(isWide){img.dataset.cmWide='1';markTMDB()}else delete img.dataset.cmWide;
  img.onload=()=>{img.hidden=false};
  img.onerror=()=>{if(isWide&&fallback&&fallback!==url){show(fallback,false)}else img.hidden=true};
  img.src=url;if(img.complete&&img.naturalWidth)img.hidden=false;
 };
 const useWide=!!wide&&(readyHeroImages.has(wide)||!fallback||!readyHeroImages.has(fallback));
 show(useWide?wide:fallback,useWide);
}
function refreshHeroBackdrop(){
 if(heroMoving||heroDrag||heroTouch||heroPress)return;
 const m=heroMovies[heroIndex],slide=$('heroSlide');if(!m||!slide)return;
 const img=slide.querySelector('[id="heroImage"]'),wide=wideArt(m);
 // Never replace an approved panorama with an unverified fallback.
}
function requestHeroBackdrop(m){
 if(m.collectionPath||customWideArt(m))return;
 const key=heroArtKey(m);
 if(storedWideArt(m)||heroBackdropsDisabled)return;
 if(heroBackdropRequests.has(key))return heroBackdropRequests.get(key);
 const task=(async()=>{
  try{
   const url=new URL('/api/backdrop',location.origin);url.searchParams.set('id',String(m.id));url.searchParams.set('v',String(m.year||'')+'-'+String(m.title||''));
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
   if(!response.ok)return;
   const data=await response.json();if(data.enabled===false){heroBackdropsDisabled=true;return}
   const image=data.backdrop,source=https(image?.url);
   if(!source||source.hostname!=='image.tmdb.org'||!/^\/t\/p\/w1280\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(source.pathname))return;
   if(!await preparePoster(source.href))return;
   heroBackdrops.set(key,source.href);refreshHeroBackdrop();
  }catch{/* Keep the existing poster when the optional service is unavailable. */}
 })();
 heroBackdropRequests.set(key,task);return task;
}
function preloadNext(){
 if(phoneCatalog?.save||heroMovies.length<2)return;
 const upcoming=[heroMovies[(heroIndex+1)%heroMovies.length]];
 upcoming.forEach((m,i)=>{const art=approvedHeroArt.get(String(m.id));if(art)preparePoster(art.url,i===0?'high':'low')});
}

function fillHero(slide,m,keepOpening=false){
 slide.classList.toggle('hero-feinmann',m===PINNED_HERO);
 const at=id=>slide.querySelector('[id="'+id+'"]');
 at('heroTitle').textContent=m.title;
 at('heroMeta').textContent=[m.year,m.genre,m.duration?m.duration+' min':'',m.director].filter(Boolean).join(' · ');
 at('heroSynopsis').textContent=m.synopsis||'Disponible en la cartelera de CineMATE.';
 const button=at('heroPlay');button.hidden=false;button.textContent=m.collectionPath?'▶ Ver documental':'▶ Ver película';button.onclick=()=>{if(m.collectionPath){if(window.cmLeaveCatalog)return window.cmLeaveCatalog(m.collectionPath);location.href=m.collectionPath;return}play(m)};
 const img=at('heroImage'),art=approvedHeroArt.get(String(m.id));
 img.decoding='async';img.fetchPriority='high';img.onload=null;img.onerror=null;img.hidden=true;img.removeAttribute('src');
 if(art){if(art.portrait)delete img.dataset.cmWide;else img.dataset.cmWide='1';img.dataset.cmHeroKey=heroArtKey(m);img.onload=()=>{img.hidden=false};img.onerror=()=>{
  if(art.localUrl){delete art.localUrl;img.src=art.url;return}
  img.hidden=true;
 };img.src=art.localUrl||art.url;if(img.complete&&(art.portrait?img.naturalWidth>=500&&img.naturalHeight>=700:img.naturalWidth>=HERO_MIN_WIDTH&&img.naturalHeight>=HERO_MIN_HEIGHT))img.hidden=false;if(https(art.url)?.hostname==='image.tmdb.org')markTMDB()}
 return img;
}
function showHero(keepOpening=false){const m=heroMovies[heroIndex];if(!m)return null;const img=fillHero($('heroSlide'),m,keepOpening);syncDots();return img}
async function selectHero(index,manual=false,direction=1){
 if(heroMovies.length<2||heroMoving)return;
 const next=(index+heroMovies.length)%heroMovies.length;
 if(next===heroIndex){armHero();return}
 heroMoving=true;
 const m=heroMovies[next],old=$('heroSlide');
 try{
  if(!manual&&(heroPaused||heroHasKeyboardFocus()||heroTouch||heroDrag||heroPress||document.hidden))return;
  // Both complete slides move together, including the final-to-first wrap.
  const incoming=old.cloneNode(true);fillHero(incoming,m);
  const from='translate3d('+(direction*100)+'%,0,0)',to='translate3d('+(-direction*100)+'%,0,0)',center='translate3d(0,0,0)';
  old.removeAttribute('id');old.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
  old.setAttribute('aria-hidden','true');old.inert=true;old.classList.add('hero-slide-outgoing');
  incoming.setAttribute('aria-hidden','true');incoming.inert=true;incoming.classList.add('hero-slide-incoming');
  old.style.transform=center;incoming.style.transform=from;
  hero.append(incoming);
  // Flush the starting positions before attaching the transition.
  void incoming.offsetWidth;await heroFrame();await heroFrame();
  old.classList.add('hero-slide-css-motion');incoming.classList.add('hero-slide-css-motion');
  void incoming.offsetWidth;
  await heroWaitForMotion(incoming,()=>{old.style.transform=to;incoming.style.transform=center});
  old.remove();incoming.classList.remove('hero-slide-incoming','hero-slide-css-motion');incoming.style.transform='';
  incoming.inert=false;incoming.removeAttribute('aria-hidden');heroIndex=next;syncDots();preloadNext();
 }finally{heroMoving=false;armHero();refreshHeroBackdrop()}
}
function randomSample(list,limit){
 const shuffled=list.slice(),n=Math.min(limit,shuffled.length);
 for(let i=0;i<n;i++){const j=i+Math.floor(Math.random()*(shuffled.length-i));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
 return shuffled.slice(0,n);
}
function advanceHero(delta,manual=false){selectHero(heroIndex+delta,manual,delta<0?-1:1)}
// Retain one approved slide per visit. Resolve its movie against today's
// filtered list so obsolete titles and restricted content cannot reappear.
const homeSlideKey='cm-home-slide-v1';
async function saveHomePicture(art){
 // A single replaceable image. Only public sources that permit a local copy.
 const url=https(art.url);
 if(!url||!(url.origin===location.origin||url.hostname==='image.tmdb.org'))return;
 try{
  const cache=await caches.open('cm-browse-v1'),key='/__cm-home-slide';
  if((await cache.match(key))?.headers.get('X-CM-Art')===url.href)return;
  const image=await fetch(url.href,{cache:'force-cache',credentials:'omit',priority:'low',signal:AbortSignal.timeout(4500)});
  if(!image.ok||!image.headers.get('Content-Type')?.startsWith('image/')||/private|no-store/i.test(image.headers.get('Cache-Control')||''))return;
  const blob=await image.blob();
  if(blob.size&&blob.size<=4*1024*1024)await cache.put(key,new Response(blob,{headers:{'X-CM-Art':url.href}}));
 }catch{}
}
function rememberHomeSlide(m,art){
 if(!window.CineMATECache||movieCatalogPage||m.collectionPath||adultFilm(m))return;
 try{
  const visit=sessionStorage.getItem('cm-browse-v1-visit');
  if(!visit)return;
  if(!art.localUrl)saveHomePicture(art);
  const {url,width,height,portrait}=art;
  sessionStorage.setItem(homeSlideKey,JSON.stringify({visit,key:heroArtKey(m),art:{url,width,height,portrait},
   poster:m.poster,backdrop:m.backdrop,panel:m.panelBackdrop}));
 }catch{}
}
function previousHomeSlide(){
 if(!window.CineMATECache||movieCatalogPage)return null;
 try{
  const saved=JSON.parse(sessionStorage.getItem(homeSlideKey));
  if(!saved?.visit||saved.visit!==sessionStorage.getItem('cm-browse-v1-visit'))return null;
  const id=JSON.parse(saved.key)[0],m=movies.find(item=>String(item.id)===id);
  if(!m||heroArtKey(m)!==saved.key||!heroAudienceMatch(m)||adultFilm(m)||
     m.poster!==saved.poster||m.backdrop!==saved.backdrop||m.panelBackdrop!==saved.panel)return null;
  const url=https(saved.art.url);
  if(!url)return null;
  const known=[localOpeningArt(m)?.url,customWideArt(m),storedWideArt(m),heroImageSource(m.poster),...heroExtraArt(m)];
  if(!known.includes(url.href)&&!storedWideArt({backdrop:url.href}))return null;
  return {movie:m,art:saved.art};
 }catch{return null}
}
async function feature(){
 if(movieCatalogPage){hero.hidden=true;controls.hidden=true;hero.dataset.state='ready';hero.setAttribute('aria-busy','false');$('heroLoading').hidden=true;return;}
 const version=++heroSelectionVersion;stopHero();controls.hidden=true;hero.dataset.state='loading';
 const historyKey='cm-hero-rotation-v3',workKeys=new WeakMap();
 function work(m){
  if(!workKeys.has(m))workKeys.set(m,heroAudienceKey(m.original||m.originalTitle||m.original_title||m.title,m.year));
  return workKeys.get(m)
 }
 let recent=[];try{const saved=JSON.parse(localStorage.getItem(historyKey)||'[]');if(Array.isArray(saved))recent=saved.filter(x=>typeof x==='string').slice(-40)}catch{}
 const previous=new Set(recent.slice(-HERO_LIMIT)),seen=new Set(recent),acceptedWorks=new Set();
 let cursor=0,accepted=0;
 const restored=previousHomeSlide();
 if(restored){
  const picture=await Promise.race([window.cmHomePicture,new Promise(resolve=>setTimeout(resolve,150,null))]);
  delete window.cmHomePicture;
  if(version!==heroSelectionVersion)return;
  if(picture?.source===restored.art.url)restored.art.localUrl=URL.createObjectURL(picture.blob);
  accept(restored);
  // Paint the restored cover and shelves before selecting the remaining slides.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if(version!==heroSelectionVersion)return;
 }
 const artAvailability=new WeakMap();
 const pool=randomSample(distinctShelf([...movies,PINNED_HERO,PIGLIA_HERO]).filter(m=>heroAudienceMatch(m)&&(hasHeroArt(m)||m.year&&m.synopsis)),movies.length+2);
 function hasHeroArt(m){
  if(!artAvailability.has(m))artAvailability.set(m,!!(localOpeningArt(m)?.wide||customWideArt(m)||storedWideArt(m)||heroExtraArt(m).length||m.collectionPath));
  return artAvailability.get(m);
 }
 // Mix recognised films and the full eligible catalogue, with genre diversity.
 // Prefer unseen titles; only revisit old titles if the fresh selection cannot fill the carousel.
 const patterns=[/accion|aventura/,/comedia/,/drama|romance/,/terror|suspenso|thriller/,/ciencia ficcion/,/cine argentino/,/cine negro|noir/,/western|oeste/,/familiar|animacion|infantil/,/documental/,/musical/,/fantasia/,/belic/];
 function spread(list){
  const groups=new Map();
  for(const m of randomSample(list,list.length)){const genres=movieGenres(m).map(genreKey).join(' ');const keys=patterns.map((p,i)=>p.test(genres)?i:-1).filter(i=>i>=0);const key=keys.length?keys.reduce((a,b)=>(groups.get(a)?.length||0)<=(groups.get(b)?.length||0)?a:b):patterns.length;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(m)}
  const queues=randomSample([...groups.values()],groups.size),out=[];
  while(queues.some(q=>q.length))for(const q of queues)if(q.length)out.push(q.shift());
  return out;
 }
 const fresh=[],older=[],last=[];
 for(const m of pool){
  const key=work(m);
  if(previous.has(key))last.push(m);
  else if(seen.has(key))older.push(m);
  else fresh.push(m);
 }
 const candidates=[],queued=new Set();
 function enqueue(list){for(const m of spread(list)){const key=work(m);if(queued.has(key))continue;queued.add(key);candidates.push(m)}}
 // On phones, start with one locally hosted, verified panorama already present in the live catalog.
 // The remaining slides are still sampled from the entire catalog and keep their quality checks.
 if(phoneCatalog){
  const local=fresh.filter(m=>localOpeningArt(m)?.wide);
  const rank=window.CMDiscover?.rank;
  const localHits=rank?local.filter(m=>rank(m)<Infinity):[];
  if(localHits.length)enqueue(randomSample(localHits,1));
  else if(local.length&&!fresh.some(m=>rank&&rank(m)<Infinity&&hasHeroArt(m)))enqueue(randomSample(local,1));
 }
 if(window.CMDiscover?.rank){
  const rank=window.CMDiscover.rank;
  const picks=pool.filter(m=>rank(m)<Infinity&&hasHeroArt(m)).sort((a,b)=>Number(previous.has(work(a)))-Number(previous.has(work(b)))||rank(a)-rank(b));
  for(const m of picks.slice(0,Math.ceil(HERO_LIMIT/2)))enqueue([m]);
 }
 // Start the first panorama before grouping the remaining slides. Keep all quality checks.
 if(phoneCatalog&&!restored&&candidates.length){
  const m=candidates[0],local=localOpeningArt(m);
  const src=local?.wide?local.url:customWideArt(m)||storedWideArt(m);
  if(src)qualityHeroImage(src,'high').catch(()=>{})
 }
 enqueue(fresh.filter(hasHeroArt));enqueue(fresh.filter(m=>!hasHeroArt(m)));enqueue(older);enqueue(last);
 function remember(m){const key=work(m);recent=recent.filter(x=>x!==key);recent.push(key);recent=recent.slice(-40);try{localStorage.setItem(historyKey,JSON.stringify(recent))}catch{}}

 function accept(picked){
  if(!picked||version!==heroSelectionVersion||accepted>=HERO_LIMIT)return;
  const first=accepted===0,m=picked.movie,key=work(m);if(acceptedWorks.has(key))return;acceptedWorks.add(key);remember(m);
  if(first){approvedHeroArt=new Map();heroMovies=[];heroIndex=0;dots.replaceChildren();openingPick=null;}
  approvedHeroArt.set(String(m.id),picked.art);heroMovies.push(m);const i=accepted++;
  const button=el('button',null,'hero-dot');button.type='button';button.setAttribute('aria-label','Ver portada de '+m.title);button.onclick=()=>selectHero(i,true,i<heroIndex?-1:1);dots.append(button);
  if(first){rememberHomeSlide(m,picked.art);hero.hidden=false;showHero();hero.dataset.state='ready';hero.setAttribute('aria-busy','false');$('heroLoading').hidden=true;updatePause();armHero();}
  controls.hidden=heroMovies.length<2;syncDots();
 }
 async function worker(){while(version===heroSelectionVersion&&accepted<HERO_LIMIT&&cursor<candidates.length){const m=candidates[cursor++];if(acceptedWorks.has(work(m)))continue;try{accept(await qualifyHero(m,accepted?'low':'high'));}catch{}}}
 await Promise.all(Array.from({length:phoneCatalog?1:3},worker));
 if(version!==heroSelectionVersion)return;
 if(!accepted){heroMovies=[];hero.hidden=true;hero.setAttribute('aria-busy','false');$('heroLoading').hidden=true;controls.hidden=true;return;}
 preloadNext();
}
$('heroPause').onclick=()=>{heroPaused=!heroPaused;updatePause();armHero()};
for(const region of [hero,controls]){
 region.addEventListener('pointerdown',()=>{heroFocused=false});
 region.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')){heroFocused=true;stopHero()}});
 region.addEventListener('focusout',e=>{if(!hero.contains(e.relatedTarget)&&!controls.contains(e.relatedTarget)){heroFocused=false;armHero()}});
}
// Arrow keys also work when the desktop visitor has not focused a carousel dot.
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 if(document.body.classList.contains('film-detail')||document.body.classList.contains('catalog-filtered')||hero.hidden||hero.dataset.state!=='ready'||heroMovies.length<2)return;
 const target=e.target,inside=hero.contains(target)||controls.contains(target);
 if(target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')||(!inside&&target?.closest?.('button,a,[role="button"],.shelf-rail')))return;
 const rect=hero.getBoundingClientRect();if(!inside&&(!heroDesktop.matches||rect.bottom<=0||rect.top>=window.innerHeight))return;
 e.preventDefault();if(!e.repeat)advanceHero(e.key==='ArrowLeft'?-1:1,true);
});
hero.addEventListener('pointerdown',e=>{if(e.target.closest('button,a')){heroPress=true;stopHero()}});
window.addEventListener('pointerup',()=>{if(heroPress){heroPress=false;armHero()}});
window.addEventListener('pointercancel',()=>{heroPress=false;armHero()});
hero.addEventListener('touchstart',e=>{if(e.target.closest('button,a')||e.touches.length!==1)return;heroTouch={x:e.touches[0].clientX,y:e.touches[0].clientY};stopHero()},{passive:true});
hero.addEventListener('touchend',e=>{if(!heroTouch)return;const t=e.changedTouches[0],dx=t.clientX-heroTouch.x,dy=t.clientY-heroTouch.y;heroTouch=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4)advanceHero(dx<0?1:-1,true);else armHero()},{passive:true});
hero.addEventListener('touchcancel',()=>{heroTouch=null;armHero()},{passive:true});
hero.addEventListener('dragstart',e=>e.preventDefault());
hero.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button,a'))return;e.preventDefault();heroDrag={x:e.clientX,y:e.clientY,pointerId:e.pointerId};hero.classList.add('hero-mouse-dragging');try{hero.setPointerCapture(e.pointerId)}catch{}stopHero()});
window.addEventListener('pointerup',e=>{if(!heroDrag||e.pointerId!==heroDrag.pointerId)return;const dx=e.clientX-heroDrag.x,dy=e.clientY-heroDrag.y;heroDrag=null;hero.classList.remove('hero-mouse-dragging');if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.4)advanceHero(dx<0?1:-1,true);else armHero()});
window.addEventListener('pointercancel',()=>{heroDrag=null;hero.classList.remove('hero-mouse-dragging');armHero()});
window.addEventListener('blur',()=>{heroDrag=null;hero.classList.remove('hero-mouse-dragging');heroTouch=null;heroPress=false;heroFocused=false;armHero()});
document.addEventListener('visibilitychange',()=>{heroDrag=null;hero.classList.remove('hero-mouse-dragging');heroTouch=null;heroPress=false;armHero()});
// Only explicit publisher labels qualify. Unrated titles are not classified by synopsis.
function adultFilm(m){
 const tags=[m.genre,m.genres,m.ageRating,m.classification,m.rating].flat(2).map(x=>x?.name??x);
 return m.adult===true||Number(m.minAge)>=18||/(?:\+18|18\+|\badultos?\b|\badult\b|\bxxx\b|\bpornografia\b|\bsam\s*18\b|\bnc-17\b)/.test(normalize(tags.join(' ')));
}
let hasAdultFilms=false,showAdultFilms=false;
try{showAdultFilms=sessionStorage.getItem('cm-show-adult-films')==='yes'}catch{}
function listedFilms(items){
 hasAdultFilms=items.some(adultFilm);
 return hasAdultFilms&&!showAdultFilms?items.filter(m=>!adultFilm(m)):items;
}
function genres(){
 const all=genreGroups(movies),menu=$('genreMenu');menu.replaceChildren();
 function add(item){const b=el('button',item.label,'genre-choice');b.dataset.genre=item.key;b.type='button';b.setAttribute('aria-pressed',String(item.key===selectedGenre));b.onclick=()=>{showGenre(item.key);$('genreToggle').focus({preventScroll:true})};menu.append(b)}
 function group(label,items){if(!items.length)return;const heading=el('div',label,'genre-section-label');heading.style.cssText='padding:10px 14px 4px;color:var(--muted);font-size:12px;font-weight:600;letter-spacing:.045em;border-top:1px solid #414956';menu.append(heading);for(const item of items)add(item)}
 add({key:'',label:'Todas las películas'});
 if(hasAdultFilms){
  const toggle=el('button',showAdultFilms?'Ocultar películas +18':'Mostrar películas +18','genre-choice');
  toggle.type='button';
  toggle.onclick=()=>{
   try{sessionStorage.setItem('cm-show-adult-films',showAdultFilms?'no':'yes');location.reload()}
   catch{toggle.textContent='Activá el almacenamiento para cambiar el filtro'}
  };
  menu.append(toggle);
 }
 group('Explorar colecciones',[...curated].map(([key,g])=>({key,label:g.label})));
 group('Géneros',all.filter(item=>!curated.has('__cm_'+item.key)&&!collectionGenre(item.key)&&!formatGenre(item.key)&&item.key!=='__sin_genero'));
 group('Formatos',all.filter(item=>formatGenre(item.key)&&!(item.key==='anime'&&curated.has('__cm_anime'))));
 group('Colecciones de cine',all.filter(item=>collectionGenre(item.key)&&!decadeGenre(item.key)));
 group('Por décadas',all.filter(item=>decadeGenre(item.key)));
 for(const item of all.filter(item=>item.key==='__sin_genero'))add(item);
}
function closeGenreMenu(){ $('genreMenu').hidden=true;$('genreToggle').setAttribute('aria-expanded','false') }
function setSearchOpen(open,focus=true){
 if(!open)clearTimeout(searchInputTimer);
 const wasOpen=!$('searchPanel').hidden;
 $('searchPanel').hidden=!open;
 document.body.classList.toggle('cm-search-view',open);
 $('searchToggle').setAttribute('aria-expanded',String(open));
 $('searchToggle').setAttribute('aria-label',open?'Cerrar búsqueda':movieCatalogPage?'Buscar películas':'Buscar en todo CineMATE');
 if(open){closeGenreMenu();document.title='Buscar | CineMATE';if(focus&&!matchMedia('(pointer:coarse)').matches&&!isCineMobile)$('search').focus({preventScroll:true})}
 else if(wasOpen){
  document.body.classList.remove('catalog-filtered');
  $('search').value='';searchType='todo';
  if(!document.body.classList.contains('film-detail')){document.title='CineMATE';startHomeHero();render()}
 }
}
function browseHome(){if(movieCatalogPage){location.assign('/');return}restoreCatalog();leaveSearch();moviesOnly=false;selectedGenre='';closeGenreMenu();if(!heroMoving)applyPendingCatalog();startHomeHero();render()}
$('genreToggle').onclick=()=>{const open=$('genreMenu').hidden;if(open){$('genreMenu').hidden=false;$('genreToggle').setAttribute('aria-expanded','true')}else closeGenreMenu()};
$('searchToggle').onclick=()=>{
 if(window.cmLeaveCatalog)return window.cmLeaveCatalog(searchUrl('',movieCatalogPage?'peliculas':'todo'));
 if(movieCatalogPage){
  if(!$('searchPanel').hidden){closeFilmSearch();return}
  listHistory?.saveList();
  restoreCatalog(null);
  history.pushState({cmSearchPage:true},'',searchUrl('','peliculas'));
  syncSearchRoute(true);window.scrollTo({top:0,behavior:'instant'});return;
 }
 if(!$('searchPanel').hidden){if(phoneCatalog&&history.state?.cmSearchPage){history.back();return}browseHome();window.scrollTo({top:0,behavior:'instant'});return}
 if(phoneCatalog&&routeId()===null)phoneCatalog.saveList();
 restoreCatalog(null);history.pushState(phoneCatalog?{cmSearchPage:true}:null,'',searchUrl());syncSearchRoute(true);window.scrollTo({top:0,behavior:'instant'});
};
function closeFilmSearch(){
 if(history.state?.cmSearchPage){history.back();return}
 history.replaceState(null,'',movieCatalogUrl());
 syncRoute();$('searchToggle').focus({preventScroll:true});
}
function runSearch(){
 clearTimeout(searchInputTimer);
 if($('searchPanel').hidden)return;
 selectedGenre='';history.replaceState(phoneCatalog||movieCatalogPage?{...history.state,cmTopic:false}:null,'',searchUrl($('search').value,searchType));render();
}
let searchInputTimer=0;
$('search').addEventListener('input',e=>{clearTimeout(searchInputTimer);if(!e.isComposing)searchInputTimer=setTimeout(runSearch,120)});
$('search').addEventListener('compositionend',()=>{clearTimeout(searchInputTimer);searchInputTimer=setTimeout(runSearch,120)});
$('search').addEventListener('search',runSearch);
$('search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();runSearch()}});
$('searchTypes').addEventListener('click',e=>{const b=e.target.closest('button[data-type]');if(!b||!searchTypes.includes(b.dataset.type))return;if(movieCatalogPage&&b.dataset.type!=='peliculas'){location.assign(searchUrl($('search').value,b.dataset.type));return}searchType=b.dataset.type;runSearch()});
$('clearSearch').onclick=()=>{$('search').value='';runSearch();$('search').focus()};
$('searchBack').onclick=()=>{if(movieCatalogPage){closeFilmSearch();return}if(phoneCatalog&&history.state?.cmSearchPage){history.back();return}browseHome();window.scrollTo({top:0,behavior:'instant'});$('searchToggle').focus()};
$('backToBrowse').onclick=()=>{if(movieCatalogPage){location.assign(movieCatalogUrl());return}browseHome();$('cartelera').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'})};
// The logo on the mobile home already points to this document.
if(document.documentElement.classList.contains('cm-mobile-home')){
 document.querySelector('.masthead .logo')?.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0||!catalogReady||routeId()!==null||searchRoute())return;
  e.preventDefault();browseHome();window.scrollTo({top:0,behavior:'instant'});
 });
}
for(const link of document.querySelectorAll('[data-browse-home]'))link.addEventListener('click',event=>{
 if(window.CineMATECache&&!movieCatalogPage&&routeId()===null&&!searchRoute()&&!selectedGenre&&!moviesOnly&&
    !location.search&&(!location.hash||location.hash==='#hero')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
  event.preventDefault();window.scrollTo({top:0,behavior:'instant'});return;
 }
 browseHome();
});
for(const link of document.querySelectorAll('[data-browse-catalog]'))link.addEventListener('click',()=>{restoreCatalog();leaveSearch();moviesOnly=true;selectedGenre='';closeGenreMenu();if(!heroMoving)applyPendingCatalog();startHomeHero();render()});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.genre-menu'))closeGenreMenu()});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
 if(!$('genreMenu').hidden){closeGenreMenu();$('genreToggle').focus()}
 else if(!$('searchPanel').hidden){if(movieCatalogPage){closeFilmSearch();return}browseHome();$('searchToggle').focus()}
});
// Cache only the public catalog, never credentials or private administrative data.
const LOCAL_CATALOG_KEY='cinemate-public-catalog-v4',LOCAL_CATALOG_MAX_AGE=6*60*60*1000;
const MOBILE_CATALOG_FRESH=120000, isCineMobile=/CineMATE-Mobile\//.test(navigator.userAgent);
let catalogRequest=null;
let pendingCatalog=null,splashTimer=0;
function validatePublicCatalog(data){
 if(!data||!Array.isArray(data.movies))throw Error(data?.error||'Respuesta inválida');
 return {catalogVersion:typeof data.catalogVersion==='string'?data.catalogVersion:'',movies:data.movies.filter(valid).map(m=>m.id==='editorial-gallito-ciego-2001'||m.url==='https://www.youtube.com/watch?v=A3q7nlNE9_U'?{...m,poster:"https://m.media-amazon.com/images/M/MV5BZThkZjZlNzUtYzNkMS00YmRlLWFlNTYtZWFjMWFlNjRjOWZhXkEyXkFqcGc%40._V1_.jpg",posterFallbacks:["https://i.ytimg.com/vi/A3q7nlNE9_U/hqdefault.jpg"]}:m)};
}
const overflowName='cm-public-v4',overflowPath='/__cm-public-v4';
async function readLocalCatalog(){
 try{
  let saved;
  const raw=localStorage.getItem(LOCAL_CATALOG_KEY);
  if(raw==='{"overflow":true}'){
   const hit=await Promise.race([caches.open(overflowName).then(cache=>cache.match(overflowPath)),new Promise(resolve=>setTimeout(resolve,300))]);
   if(!hit)return null;
   saved=await hit.json();
  }else saved=JSON.parse(raw||'null');
  if(!saved||!Number.isFinite(saved.savedAt)||Date.now()-saved.savedAt<0||Date.now()-saved.savedAt>LOCAL_CATALOG_MAX_AGE)return null;
  const cached=validatePublicCatalog(saved.data);
  cached.savedAt=saved.savedAt;
  return cached;
 }catch{return null}
}
async function saveLocalCatalog(data){
 try{
  const savedAt=Date.now(),payload=JSON.stringify({savedAt,data});
  try{
   localStorage.setItem(LOCAL_CATALOG_KEY,payload);
  }catch(error){
   // The public catalog can exceed the browser's localStorage quota.
   if(error.name!=='QuotaExceededError'||!window.caches)return;
   const cache=await caches.open(overflowName);
   await cache.put(overflowPath,new Response(payload,{headers:{'Content-Type':'application/json'}}));
   localStorage.setItem(LOCAL_CATALOG_KEY,'{"overflow":true}');
  }
  try{sessionStorage.setItem('cm-catalog-written',String(savedAt))}catch{}
  if(isCineMobile){const version=/^[0-9]+\.[A-Z]{2}\.(?:verified|not-needed|unconfigured)\.[0-9]+$/.test(data.catalogVersion||'')?data.catalogVersion:'';document.cookie='cm_catalog_snapshot='+version+'; Path=/pelicula/; Max-Age='+(version?120:0)+'; SameSite=Strict; Secure'}}catch{}
}
function localCatalogFresh(cached){const age=Date.now()-cached.savedAt;return age>=0&&age<MOBILE_CATALOG_FRESH}
function fetchPublicCatalog(retry=false){
 if(catalogRequest)return catalogRequest;
 catalogRequest=requestPublicCatalog(retry).finally(()=>{catalogRequest=null});
 return catalogRequest;
}
async function requestPublicCatalog(retry=false){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const r=await (window.CineMATECache?.request||fetch)('/api/catalog',{cache:retry?'reload':'default',signal:controller.signal});
  const data=await (window.CineMATECache?.readJSON?.(r)??r.json());if(!r.ok)throw Error(data.error||'Respuesta inválida');
  const clean=validatePublicCatalog({...data,catalogVersion:r.headers.get('X-CineMATE-Catalog-Version')||''});if(!window.CineMATECache)saveLocalCatalog(clean);return clean;
 }finally{clearTimeout(timer)}
}
function showStartup(){
 const splash=$('startupSplash');clearTimeout(splashTimer);splash.classList.remove('startup-leaving');splash.hidden=false;
 // The lightweight icon is shown immediately; the large image replaces it when ready.
 // Use the existing lightweight icon; don't compete with catalog/hero downloads.
}
function hideStartup(){
 const splash=$('startupSplash');if(splash.hidden)return;clearTimeout(splashTimer);
 if(reducedMotion.matches){splash.hidden=true;return}
 splash.classList.add('startup-leaving');splashTimer=setTimeout(()=>{splash.hidden=true;splash.classList.remove('startup-leaving')},280);
}
function installCatalog(data){
 movies=listedFilms(data.movies);indexCollections();creditCatalogArt(movies);catalogReady=true;genres();
 if(routeId()!==null){render();syncRoute()}
 else if(searchRoute()){restoreCatalog(null);syncSearchRoute()}
 else{restoreCatalog(null);const rawGenre=new URLSearchParams(location.search).get('genero');const requestedGenre=['__recientes','__sin_genero'].includes(rawGenre)?rawGenre:genreKey(rawGenre);if(requestedGenre&&(curated.has(requestedGenre)||requestedGenre==='__recientes'||movies.some(m=>requestedGenre==='__sin_genero'?!movieGenres(m).length:movieGenres(m).some(g=>genreKey(g)===requestedGenre)))){selectedGenre=requestedGenre;moviesOnly=true;if(!movieCatalogPage)history.replaceState(history.state,'','/#cartelera')}heroStarted=true;hero.hidden=false;feature();render();if(requestedGenre&&selectedGenre===requestedGenre)requestAnimationFrame(()=>$('cartelera').scrollIntoView({block:'start',behavior:'instant'}))}
 phoneCatalog?.restoreList();
 window.dispatchEvent(new Event('cinemate:catalog'));
}
function applyPendingCatalog(){
 if(!pendingCatalog)return false;
 movies=listedFilms(pendingCatalog.movies);indexCollections();creditCatalogArt(movies);pendingCatalog=null;catalogReady=true;genres();hero.hidden=false;feature();return true;
}
async function refreshLocalCatalog(previous){
 try{
  const fresh=await fetchPublicCatalog();
  if(previous.catalogVersion&&previous.catalogVersion===fresh.catalogVersion)return;
  if(JSON.stringify(previous.movies)===JSON.stringify(fresh.movies))return;
  pendingCatalog=fresh;
  if(detailMovie)renderFilmCast(detailMovie);
  if(routeId()===null&&(selectedGenre||!$('searchPanel').hidden)){if(!phoneCatalog||window.scrollY<80)render();return}
  // Keep the active slideshow and gestures intact during a background refresh.
  // If a featured movie changed or disappeared, reconcile on explicit navigation home.
  const byId=new Map(fresh.movies.map(m=>[String(m.id),m]));
  const sameHero=heroMovies.every(m=>(m===PINNED_HERO||m===PIGLIA_HERO)||JSON.stringify(byId.get(String(m.id)))===JSON.stringify(m));
  if(sameHero&&routeId()===null&&!selectedGenre&&!$('search').value&&window.scrollY<80&&!heroMoving&&!heroTouch&&!heroDrag&&!heroPress&&!heroFocused&&$('searchPanel').hidden&&$('genreMenu').hidden&&!document.hidden){
   movies=listedFilms(fresh.movies);indexCollections();creditCatalogArt(movies);pendingCatalog=null;genres();render();
  }
 }catch{/* Keep the already usable catalog when the refresh fails. */}
}
async function init(retry=false){
 const legacyParams=new URLSearchParams(location.search);if(!movieCatalogPage&&location.pathname==='/'&&!legacyParams.has('buscar')&&(location.hash==='#cartelera'||legacyParams.has('genero'))){location.replace(movieCatalogUrl(legacyParams.get('genero')||''));return;}
 const deep=routeId()!==null,searching=searchRoute();if(deep){showStartup();setDetailMode(true)}if(searching)syncSearchRoute();
 hero.hidden=false;hero.dataset.state='loading';hero.setAttribute('aria-busy','true');$('heroLoading').hidden=false;controls.hidden=true;
 $('catalogState').hidden=false;$('retry').hidden=true;$('status').textContent='Cargando catálogo…';
 try{
  if(window.cmHomeRead&&window.CineMATECache&&!retry&&!deep&&!searching){
   const read=window.cmHomeRead;delete window.cmHomeRead;
   const data=await read;
   if(Array.isArray(data?.movies)&&data.movies.length){installCatalog(validatePublicCatalog(data));return}
  }
  const compact=$('filmDetail');
  if(compact&&!retry){
   const item=JSON.parse(compact.textContent);compact.remove();
   const saved=await readLocalCatalog();
   if(saved&&item.catalogVersion&&saved.catalogVersion===item.catalogVersion&&saved.movies.some(m=>String(m.id)===String(item.movie?.id))){installCatalog(saved);return}
   const data=await fetchPublicCatalog();installCatalog(data);return;
  }
  const embedded=$('filmCatalog');
  if(embedded&&!retry){const data=validatePublicCatalog(JSON.parse(embedded.textContent));embedded.remove();saveLocalCatalog(data);installCatalog(data);return}
  const cached=!window.CineMATECache&&!deep&&!retry?await readLocalCatalog():null;
  if(cached){installCatalog(cached);if((phoneCatalog||isCineMobile)?!localCatalogFresh(cached):Date.now()-cached.savedAt>=15000)refreshLocalCatalog(cached);return}


  const data=await fetchPublicCatalog(retry);installCatalog(data);
 }catch(e){
  if(routeId()!==null)detailError('No se pudo conectar con el catálogo. Volvé a cargar la página para reintentar.');
  hero.hidden=!openingPick;hero.setAttribute('aria-busy','false');$('heroLoading').hidden=true;controls.hidden=true;$('catalogState').hidden=false;
  $('status').textContent=e.name==='AbortError'?'La conexión está demorando más de lo habitual. Volvé a intentar.':'No se pudo cargar la cartelera. Intentá de nuevo.';$('retry').hidden=false;console.error(e);
 }finally{if(movieCatalogPage)$('status').removeAttribute('aria-busy');hideStartup()}
}
$('retry').onclick=()=>init(true);
function screenHasMoviePlayback(){return Boolean($('screen').querySelector(':scope > iframe:not([data-toky-preview]),:scope > video'))}
$('close').onclick=()=>{
 if(screenHasMoviePlayback()){
  window.CineMATEBack?.leave('movie-play');
  if(restoreMovieCover(detailMovie))return;
 }
 if(history.state?.cmSearchReturn||history.state?.cmFromCatalog&&history.length>1){history.back();return}
 restoreCatalog();
 $('cartelera').scrollIntoView();
};
$('shareFilm').onclick=shareCurrentFilm;
window.addEventListener('popstate',syncRoute);
// A single sticky shell reserves the full original header height. Its visible
// contents resize continuously with scroll; neither position nor DOM changes.
function smartHeader(){
 const header=document.querySelector('.masthead');if(!header)return;
 const root=document.body,nav=header.querySelector('.nav'),shell=document.createElement('div'),search=$('searchPanel');
 shell.className='cm-header-shell';header.before(shell);shell.append(header);
 header.classList.add('cm-smart-header');
 const border=()=>Math.max(0,header.offsetHeight-nav.offsetHeight);
 let fullHeight=nav.offsetHeight+border(),frame=0,lastY=Math.max(0,window.scrollY),direction=0,distance=0,progress=-1,width=document.documentElement.clientWidth;
 const currentY=()=>Math.max(0,window.scrollY);
 const setProgress=value=>{
  const next=Math.round(Math.max(0,Math.min(1,value))*1000)/1000;
  if(next===progress)return;progress=next;header.style.setProperty('--cm-header-progress',String(next));
 };
 const reserve=()=>{
  const extra=0;
  const height=Math.max(1,fullHeight+extra)+'px';
  if(shell.style.height!==height)shell.style.height=height;
 };
 const resetDirection=()=>{direction=0;distance=0};
 const show=()=>{header.classList.remove('cm-header-away');resetDirection()};
 const special=()=>root.classList.contains('film-detail')||root.classList.contains('cm-account-view')||root.classList.contains('cm-auth-view')||root.classList.contains('cm-search-view');
 const pinned=()=>root.classList.contains('cm-login-open')||!$('genreMenu').hidden||!search.hidden||!!header.querySelector('[aria-expanded="true"]')||!!header.querySelector(':focus-visible');
 const measure=()=>{
  // Only on startup / a true width change: measure the unanimated full size.
  header.classList.add('cm-header-measuring');
  const previous=progress;header.style.setProperty('--cm-header-progress','0');
  const height=nav.offsetHeight+border();if(height>0)fullHeight=height;
  header.style.setProperty('--cm-header-progress',String(Math.max(0,previous)));
  void header.offsetHeight;header.classList.remove('cm-header-measuring');reserve();
 };
 const update=()=>{
  frame=0;
  const y=currentY(),delta=y-lastY;lastY=y;
  const isSpecial=special();shell.classList.toggle('cm-header-static',isSpecial);
  if(isSpecial){setProgress(0);show();return}
  // Interpolate height and logo over a short, real scrolling distance.
  setProgress(y<=8?0:Math.min(1,(y-8)/Math.max(64,fullHeight-8)));
  reserve();
  if(y<=fullHeight+8||pinned()){show();return}
  if(!delta)return;
  const next=delta>0?1:-1;
  if(next!==direction){direction=next;distance=0}
  distance+=Math.abs(delta);
  if(next<0&&distance>=14){header.classList.remove('cm-header-away');distance=0}
  else if(next>0&&distance>=24){header.classList.add('cm-header-away');distance=0}
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
 setProgress(0);measure();
 window.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('resize',()=>{
  const nextWidth=document.documentElement.clientWidth;
  // Mobile address-bar height changes are not layout-width changes.
  if(nextWidth===width)return;
  width=nextWidth;measure();lastY=currentY();resetDirection();schedule();
 },{passive:true});
 header.addEventListener('focusin',show);
 header.addEventListener('pointerdown',show);
 window.addEventListener('cinemate:detail',()=>{lastY=currentY();show();schedule()});
 window.addEventListener('cinemate:scroll-adjusted',()=>{lastY=currentY();resetDirection()});
 window.addEventListener('popstate',()=>{lastY=currentY();show();schedule()});
 if(typeof MutationObserver==='function'){
  new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['class']});
  new MutationObserver(schedule).observe(search,{attributes:true,attributeFilter:['hidden']});
 }
 // The account avatar is added after app.js. Expand the reserved space if
 // it genuinely increases the original header height, never during shrinking.
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
  if(progress===0&&!special()){
   const height=nav.offsetHeight+border();
   if(height>fullHeight){fullHeight=height;reserve()}
  }
 }).observe(nav);
 schedule();
}
smartHeader();
init();
