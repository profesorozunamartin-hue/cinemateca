'use strict';
(async () => {
  const slug=new URLSearchParams(location.search).get('id')||'';
  const title=document.getElementById('seriesTitle'),summary=document.getElementById('seriesSummary');
  let data,family=null,catalog;
  try{
    if(!/^[a-z0-9-]{1,150}$/i.test(slug))throw Error('Serie no encontrada');
    let response;try{response=await fetch('/api/series-index?id='+encodeURIComponent(slug),{signal:AbortSignal.timeout(8000)})}catch(_){}
    if(!response?.ok)response=await fetch('/series-data.json',{cache:'default'});
    if(!response.ok)throw Error('No se pudo cargar la serie.');
    catalog=await response.json();data=catalog.series.find(item=>item.slug===slug);if(data?.hidden===true){location.replace('/canal/'+encodeURIComponent(data.channel||'angel-24-7'));return;}family=window.CineMATESeasons?.families(catalog.series.filter(item=>item.hidden!==true)).get(slug)||null;
    if(!data||!data.title||(!data.playlist&&!(data.directEpisodes===true&&Array.isArray(data.episodes)&&data.episodes.length===data.count&&data.episodes.every(e=>data.provider==='okru'?/^\d{1,20}$/.test(e?.id||''):data.provider==='drive'?/^[\w-]{20,100}$/.test(e?.id||''):/^[\w-]{11}$/.test(e?.id||''))))||!Number.isInteger(data.count)||data.count<1||data.count>2000)throw Error('Serie no disponible.');
  }catch(e){title.textContent='Serie no disponible';summary.textContent=e.message;window.CineMATEMask?.hide();return;}
  const direct=data.directEpisodes===true&&!data.playlist;
  const okru=direct&&data.provider==='okru';
  const drive=direct&&data.provider==='drive';
  const countLabel=data.compiled?data.count+(data.count===1?' video':' videos'):drive&&Number.isInteger(data.totalEpisodes)?data.count+' de '+data.totalEpisodes+' episodios disponibles':data.count+' episodios';
  const episodeLabel=i=>direct?(data.episodes[i].title||'Episodio '+(i+1)):'Episodio '+(i+1);
  const progress=window.CineMATEProgress,seriesKey='series:'+slug;
  const episodeKey=i=>seriesKey+':episode:'+String(direct?data.episodes[i]?.id:i);
  const last=progress?.get(seriesKey)?.episode;
  const initial=Number.isInteger(last)&&last>=0&&last<data.count?last:0;
  const series=Object.freeze({title:family?.title||data.title,episodeCount:data.count,playlistId:data.playlist});
  summary.textContent=data.synopsis||'';summary.hidden=!summary.textContent;title.textContent=series.title;document.title=series.title+' | CineMATE';
  // A local editorial synopsis takes priority. TMDB is queried only if needed.
  async function loadSynopsis(){
    if(summary.textContent.trim())return;
    const read=async url=>{const response=await fetch(url,{signal:AbortSignal.timeout(15000)});return response.ok?response.json():null;};
    let description='';
    try{const local=await read('/series-synopses.json');if(typeof local?.[slug]==='string')description=local[slug];}catch(_){}
    if(!description){try{const info=await read('/api/series-summary?id='+encodeURIComponent(slug));if(typeof info?.synopsis==='string')description=info.synopsis;}catch(_){}}
    if(description.trim()){summary.textContent=description.trim();summary.hidden=false;}
  }
  loadSynopsis();
  document.getElementById('seriesMeta').textContent=[data.genre,data.year,data.language,data.publisher,countLabel].filter(Boolean).join(' · ');
  document.getElementById('episodeCount').textContent=countLabel+(slug==='angel-temporada-1'&&(!Number.isInteger(data.totalEpisodes)||data.count<data.totalEpisodes)?' · La serie puede no estar completa':'');
  if(family){
    const nav=document.getElementById('seasonSelector'),links=document.getElementById('seasonLinks'),current=family.entries.find(e=>e.item.slug===slug);
    for(const entry of family.entries){
      const link=document.createElement('a');link.className='season-choice';link.href='/serie.html?id='+encodeURIComponent(entry.item.slug)+'#temporadas';
      link.textContent=entry.label;link.setAttribute('aria-label',entry.label+' · '+entry.item.count+' episodios');
      if(entry.item.slug===slug)link.setAttribute('aria-current','page');
      links.append(link);
    }
    nav.hidden=false;
    document.getElementById('episodeHeading').textContent='Episodios · '+current.label;
    document.getElementById('seriesMeta').textContent=[data.genre,data.publisher,current.label,data.count+' episodios'].filter(Boolean).join(' · ');
    if(location.hash==='#temporadas')requestAnimationFrame(()=>nav.scrollIntoView({block:'start'}));
  }
  if(data.poster||data.backdrop){const img=document.getElementById('seriesHeroImage');img.hidden=false;window.CineMATEArt.set(img,data.backdrop||data.poster,data.backdrop&&data.poster?[data.poster]:[],()=>{},()=>{img.hidden=true});}
  document.getElementById('playSeries').disabled=false;
  try{const root=document.getElementById('hero');window.CineMATETitleDetail?.layout(root,{...data,title:series.title},catalog.series,{copy:root.querySelector('.hero-content'),button:document.getElementById('playSeries'),summary,href:x=>'/serie.html?id='+encodeURIComponent(x.slug)+'&v=2'});}catch(e){console.warn('Ficha de serie',e)}
  const el = id => document.getElementById(id);
  let player=null, ready=false, selected=initial, generation=0, ids=[];
  const list=el('episodeGrid'), buttons=[];
  const updateResume=()=>{const b=el('playSeries');if(Number.isInteger(progress?.get(seriesKey)?.episode))b.dataset.cmResume=data.compiled?'Continuar · '+episodeLabel(selected):'Continuar episodio '+(selected+1);else delete b.dataset.cmResume};
  updateResume();
  function addThumb(art,id){
    if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return;
    const previous=art.querySelector('.episode-thumb');
    if(previous?.dataset.videoId===id)return;
    if(previous)previous.remove();
    art.classList.remove('has-thumb');
    const img=document.createElement('img');img.className='episode-thumb';img.dataset.videoId=id;img.alt='';img.loading=art.dataset.priority==='1'?'eager':'lazy';img.fetchPriority=art.dataset.priority==='1'?'high':'auto';img.decoding='async';img.draggable=false;
    const variants=window.CineMATEMobileCatalog?['hqdefault.jpg']:['maxresdefault.jpg','sddefault.jpg','hqdefault.jpg'];let attempt=0;
    const loadNext=()=>{if(!img.isConnected)return;if(++attempt>=variants.length){img.remove();art.classList.remove('has-thumb');return;}img.src='https://i.ytimg.com/vi/'+id+'/'+variants[attempt];};
    img.addEventListener('load',()=>{if(img.naturalWidth<(variants[attempt]==='maxresdefault.jpg'?1280:variants[attempt]==='sddefault.jpg'?640:300)||img.naturalHeight<(variants[attempt]==='maxresdefault.jpg'?720:variants[attempt]==='sddefault.jpg'?360:180)){loadNext();return;}art.classList.add('has-thumb');});
    img.addEventListener('error',loadNext);
    art.prepend(img);img.src='https://i.ytimg.com/vi/'+id+'/'+variants[0];
  }
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prev=el('episodePrev'),next=el('episodeNext');
  function updateRail(){const max=list.scrollWidth-list.clientWidth;prev.hidden=list.scrollLeft<=2;next.hidden=max<=2||list.scrollLeft>=max-2;}
  function shift(dir){const c=list.firstElementChild;if(!c)return;const step=c.getBoundingClientRect().width+(parseFloat(getComputedStyle(list).columnGap)||0);window.CineMATESlideShelf(list,dir*step*Math.max(1,Math.floor(list.clientWidth/step)));}
  prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);
  list.addEventListener('scroll',updateRail,{passive:true});
  list.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();shift(e.key==='ArrowLeft'?-1:1);}});
  let drag=null,suppressClick=false;
  list.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;suppressClick=false;drag={id:e.pointerId,x:e.clientX,left:list.scrollLeft,moved:false};});
  list.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;if(!drag.moved&&Math.abs(dx)<7)return;if(!drag.moved){drag.moved=true;list.classList.add('episode-dragging');try{list.setPointerCapture(e.pointerId);}catch(_){}}e.preventDefault();list.scrollLeft=drag.left-dx;});
  function endDrag(e){if(!drag||e.pointerId!==drag.id)return;suppressClick=drag.moved;drag=null;list.classList.remove('episode-dragging');if(list.hasPointerCapture(e.pointerId))list.releasePointerCapture(e.pointerId);}
  list.addEventListener('pointerup',endDrag);list.addEventListener('pointercancel',endDrag);list.addEventListener('lostpointercapture',endDrag);
  list.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)drag=null;});
  list.addEventListener('click',e=>{if(suppressClick&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;}},true);
  list.addEventListener('dragstart',e=>e.preventDefault());
  window.addEventListener('resize',updateRail);
  for(let i=0;i<series.episodeCount;i++){
    const button=document.createElement('button');
    button.type='button'; button.className='episode-card'; button.setAttribute('aria-pressed',String(i===initial));
    const art=document.createElement('span'); art.className='episode-art';art.dataset.priority=i<8?'1':'0';
    const number=document.createElement('span'); number.className='episode-number'; number.textContent=String(direct?(data.episodes[i].number||i+1):i+1).padStart(2,'0');
    const play=document.createElement('span');play.className='episode-play';play.textContent='▶';play.setAttribute('aria-hidden','true');
    const cover=document.createElement('span');cover.className='episode-cover-title';cover.textContent=series.title;
    const mate=document.createElement('img');mate.className='episode-mate';mate.src='/mate-transparent-icon.webp';mate.alt='';mate.draggable=false;
    art.append(cover,number,mate,play);
    if(!drive&&!okru&&data.episodes?.[i]?.id)addThumb(art,data.episodes[i].id);
    const title=document.createElement('strong');title.textContent=episodeLabel(i);
    button.append(art,title);
    if(Number.isFinite(data.episodes?.[i]?.minutes)){const meta=document.createElement('span');meta.className='episode-duration';meta.textContent=data.episodes[i].minutes+' min';button.append(meta);}button.addEventListener('click',()=>openEpisode(i));list.append(button);buttons.push(button);
  }
  requestAnimationFrame(updateRail);window.CineMATEMask?.hide();
  function mark(i){
    if(i<0||i>=buttons.length)return;
    selected=i; updateResume(); buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    el('watchTitle').textContent=series.title+(family?' · '+family.entries.find(e=>e.item.slug===slug).label:'')+' · '+episodeLabel(i);
  }
  function sync(){
    if(!ready||!player)return;
    try {
      const playlist=player.getPlaylist();
      if(Array.isArray(playlist)&&playlist.length){
        ids=playlist;
        ids.slice(0,buttons.length).forEach((id,i)=>{
          if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;
          const art=buttons[i].querySelector('.episode-art');
          addThumb(art,id);
        });
        buttons.forEach((b,i)=>{b.disabled=i>=ids.length;});
      }
      const i=player.getPlaylistIndex();if(Number.isInteger(i)&&i>=0)mark(i);
    } catch (_) {}
  }
  const apiReady=new Promise(resolve=>{
    if(drive||okru||direct){resolve(false);return;}
    if(window.YT&&window.YT.Player){resolve(true);return;}
    window.onYouTubeIframeAPIReady=()=>resolve(true);
    const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    script.onerror=()=>resolve(false);document.head.append(script);
    setTimeout(()=>resolve(Boolean(window.YT&&window.YT.Player)),10000);
  });

  // Preload only metadata, never start playback. Keep this separate from the visible player.
  let thumbProbe=null,thumbProbeFrame=null,thumbProbeTimer=null;
  const thumbSlug=slug;
  function applyThumbnailIds(values){
    if(!Array.isArray(values))return;
    if(values.length&&values.every(id=>/^[\w-]{11}$/.test(id||'')))ids=values.slice(0,buttons.length);
    values.slice(0,buttons.length).forEach((id,i)=>{
      if(/^[A-Za-z0-9_-]{11}$/.test(id||''))addThumb(buttons[i].querySelector('.episode-art'),id);
    });
  }
  function stopThumbProbe(){
    clearTimeout(thumbProbeTimer);
    if(thumbProbe){try{thumbProbe.destroy();}catch(_){}thumbProbe=null;}
    if(thumbProbeFrame){thumbProbeFrame.remove();thumbProbeFrame=null;}
  }
  async function preloadThumbnails(){
    let saved=null;
    try{
      const response=await fetch('/episode-thumbs/'+encodeURIComponent(thumbSlug)+'.json',{cache:'no-cache'});
      if(response.ok){
        const entry=await response.json();
        if(entry.playlist===series.playlistId&&Array.isArray(entry.ids)&&entry.ids.length===buttons.length){saved=entry.ids;applyThumbnailIds(saved);}
      }
    }catch(_){}
    if(generation||player||buttons.every(b=>b.querySelector('.episode-thumb')))return;
    const ok=await apiReady;if(!ok||generation||player)return;
    if(buttons.every(b=>b.querySelector('.episode-thumb')))return;
    const frame=document.createElement('iframe');
    const url=new URL('https://www.youtube.com/embed/videoseries');
    url.searchParams.set('list',series.playlistId);
    url.searchParams.set('autoplay','0');
    url.searchParams.set('playsinline','1');
    url.searchParams.set('enablejsapi','1');
    url.searchParams.set('origin',location.origin);
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');frame.src=url.href;frame.title='Metadatos de episodios';
    frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
    frame.referrerPolicy='strict-origin-when-cross-origin';
    frame.style.cssText='position:absolute;width:200px;height:200px;left:-10000px;top:0;pointer-events:none;border:0;';
    thumbProbeFrame=frame;document.body.append(frame);
    const check=target=>{
      if(thumbProbeFrame!==frame)return;
      try{
        const playlist=target.getPlaylist();
        if(Array.isArray(playlist)&&playlist.length){applyThumbnailIds(playlist);if(playlist.length>=buttons.length)stopThumbProbe();}
      }catch(_){}
    };
    try{
      thumbProbe=new YT.Player(frame,{events:{
        onReady:e=>{if(thumbProbeFrame!==frame)return;try{e.target.cuePlaylist({listType:'playlist',list:series.playlistId,index:0});}catch(_){}check(e.target);},
        onStateChange:e=>check(e.target),
        onError:()=>{if(thumbProbeFrame===frame)stopThumbProbe();}
      }});
      thumbProbeTimer=setTimeout(()=>{if(thumbProbe){check(thumbProbe);stopThumbProbe();}},12000);
    }catch(_){stopThumbProbe();}
  }
  if(!direct&&!window.CineMATEMobileCatalog?.save&&!window.CineMATEMobileCatalog?.light)preloadThumbnails();

  // All episodic collections use the shared CineMATE ordered-queue player.
  const continuity=window.CineMATEContinuity,screen=el('screen'),controls=el('close').parentElement;
  let stopList=()=>{};
  function resolvedEpisode(i){const id=direct?data.episodes[i]?.id:ids[i]||data.episodes?.[i]?.id;return /^[\w-]{11}$/.test(id||'')?id:null;}
  function nextEpisode(i){const next=i+1;return next<buttons.length&&!buttons[next].disabled?{title:episodeLabel(next),index:next}:null;}
  function openEpisode(i,offset){
    if(!Number.isInteger(i)||i<0||i>=buttons.length||buttons[i].disabled)return;
    const progressKey=episodeKey(i);
    if(offset===undefined)offset=progress?.get(progressKey)?.time||0;
    progress?.put(seriesKey,0,i);
    window.CineMATEBack?.enter('episode',()=>el('close').click());
    stopThumbProbe();stopList();stopList=()=>{};
    continuity?.reset(screen,true);generation++;const token=generation;
    mark(i);el('hero').hidden=true;el('player').hidden=false;
    const id=resolvedEpisode(i),frame=document.createElement('iframe');
    const art=el('seriesHeroImage');
    const coverArt=(!art?.hidden&&art?.currentSrc)||data.poster||(id&&!okru&&!drive?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':'');
    if(okru){
      frame.src='https://ok.ru/videoembed/'+data.episodes[i].id+'?autoplay=1';
      frame.title=series.title+' · '+episodeLabel(i);
      frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';frame.referrerPolicy='no-referrer';
      continuity?.ownFullscreen(frame);
      if(window.CineMATEMask)window.CineMATEMask.playback(screen,frame,frame.title,coverArt,()=>openEpisode(i,offset));else screen.replaceChildren(frame);
      const options={controls,orderedQueue:true,offset,progressKey,next:()=>nextEpisode(i),onNext:n=>openEpisode(n.index),onRetry:position=>openEpisode(i,position)};
      if(!continuity?.attachOk?.(screen,frame,options))continuity?.attachUntracked(screen,options);
      return;
    }
    if(drive){
      const fileId=data.episodes[i].id;
      if(slug.startsWith('batman-1966-temporada-')||slug.startsWith('la-doctora-quinn-temporada-')||slug.startsWith('cuentos-de-la-cripta-temporada-')||slug==='casper-y-sus-amigos'||slug==='historias-asombrosas-1985'||slug==='la-mujer-maravilla-1975'||slug==='la-pantera-rosa-clasica'||slug==='le-temes-a-la-oscuridad-1992'||slug==='lobo-del-aire-1984'||slug==='power-rangers-alien-1996'||slug==='los-deslizadores-1995'||slug==='starsky-y-hutch-1975'||slug==='superman-1941'||slug==='tarzan-1966'||slug==='el-tunel-del-tiempo-1966'||slug.startsWith('xena-1995-temporada-')||slug==='galactica-1980'||slug.startsWith('friends-1994-temporada-')||slug==='escalofrios-1995'||slug.startsWith('el-zorro-1990-temporada-')||slug.startsWith('el-zorro-1957-temporada-')||slug.startsWith('el-increible-hulk-1977-temporada-')||slug.startsWith('el-hombre-nuclear-1974-temporada-')||slug.startsWith('el-gran-heroe-americano-1981-temporada-')||['matrimonio-con-hijos-1987','misterios-sin-resolver-1987','tres-por-tres-1987','shogun','star-trek-1966','viajeros-1982','cinco-en-familia-1994','academia-espacial-1977','automan-1983','el-avispon-verde-1966','v-invasion-extraterrestre','el-auto-fantastico-1982'].some(prefix=>slug===prefix||slug.startsWith(prefix+'-temporada-')))frame.setAttribute('sandbox','allow-scripts allow-same-origin');
      frame.src='https://drive.google.com/file/d/'+encodeURIComponent(fileId)+'/preview';
      frame.title=series.title+' · '+episodeLabel(i);
      frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
      continuity?.ownFullscreen(frame);
      if(window.CineMATEMask)window.CineMATEMask.playback(screen,frame,frame.title,data.poster);else screen.replaceChildren(frame);
      continuity?.attachUntracked(screen,{controls,orderedQueue:true,next:()=>nextEpisode(i),onNext:n=>openEpisode(n.index)});
      if(!continuity?.expanded(screen))el('player').scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
      return;
    }
    const url=new URL(id?'https://www.youtube.com/embed/'+id:'https://www.youtube.com/embed/videoseries');
    if(!id){url.searchParams.set('list',series.playlistId);url.searchParams.set('index',String(i))}
    url.searchParams.set('autoplay','1');url.searchParams.set('playsinline','1');if(id&&offset>0)url.searchParams.set('start',String(Math.floor(offset)));
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');frame.src=url.href;frame.title=series.title+' · '+episodeLabel(i);
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
    frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    const trackable=id&&Boolean(continuity?.prepare(frame));
    if(!id&&continuity)continuity.prepareList(frame);
    continuity?.ownFullscreen(frame);if(window.CineMATEMask)window.CineMATEMask.playback(screen,frame,frame.title,coverArt,()=>openEpisode(i,offset));
    else screen.replaceChildren(frame);
    const options={controls,orderedQueue:true,playOnReady:true,offset,progressKey,next:()=>nextEpisode(i),onNext:n=>openEpisode(n.index),onRetry:position=>openEpisode(i,position)};
    if(trackable)continuity.attach(screen,frame,options);
    else if(!id&&continuity){
      const message=continuity.attachUntracked(screen,options);
      message('Identificando episodios…');
      stopList=continuity.resolveList(screen,frame,series.playlistId,i,values=>{
        if(token!==generation||!frame.isConnected)return;
        ids=values.slice(0,buttons.length);applyThumbnailIds(values);
        buttons.forEach((b,j)=>{b.disabled=j>=ids.length});
        if(resolvedEpisode(i))openEpisode(i,offset);
      },()=>message('No se pudo identificar la lista. Usá Siguiente para continuar.'));
    }
    if(!continuity?.expanded(screen))el('player').scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
  }
  el('playSeries').addEventListener('click',()=>openEpisode(selected));
  el('close').addEventListener('click',()=>{
    window.CineMATEBack?.leave('episode');
    stopList();stopList=()=>{};continuity?.reset(screen);generation++;
    screen.replaceChildren();el('player').hidden=true;el('hero').hidden=false;
    el('hero').scrollIntoView({block:'start'});
  });
})();
