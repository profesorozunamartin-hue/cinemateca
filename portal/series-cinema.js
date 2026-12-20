'use strict';
(() => {
  const series = Object.freeze({title:'El puntero',year:2011,genre:'Drama político',episodeCount:39,playlistId:'PL-4I35YERBxJyxPiusQ-cyhJiJtCRQY6w'});
  const el = id => document.getElementById(id);
  try{const root=el('hero'),copy=root.querySelector('.hero-content');const current={...series,slug:'el-puntero',castNames:['Julio Chávez','Rodrigo de la Serna']};const detail=window.CineMATETitleDetail?.layout(root,current,[],{copy,button:el('playSeries'),href:x=>'/serie.html?id='+encodeURIComponent(x.slug)+'&v=2'});if(detail)fetch('/api/series-index?v=2').then(r=>r.ok?r:fetch('/series-data.json')).catch(()=>fetch('/series-data.json')).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d?.series))detail.refresh(d.series)}).catch(()=>{});}catch(e){console.warn('Ficha de serie',e)}
  const progress=window.CineMATEProgress,seriesKey='series:el-puntero',last=progress?.get(seriesKey)?.episode;
  const initial=Number.isInteger(last)&&last>=0&&last<series.episodeCount?last:0;
  let player=null, ready=false, selected=initial, generation=0, ids=[];
  const list=el('episodeGrid'), buttons=[];
  const updateResume=()=>{const b=el('playSeries');if(Number.isInteger(progress?.get(seriesKey)?.episode))b.dataset.cmResume='Continuar episodio '+(selected+1);else delete b.dataset.cmResume};
  updateResume();
  const verifiedThumbs=["S6KQkxnvglw","uab-uPAQQSI","Y1Tla_Bdjks","hZWeQYPXww4","OOhFojrrrag","8OG15Rf2L3M","w2Y1zM72JoM","B_2AULlPiPw","raOqjc2JBqE","nXXI38yvzGY","JauyG9xY1Lk","yuK3_tlUfU0","C6F83dyZXQQ","v9YF3QHhUzk","ZqM29fep7A8","EqWT0bxzEpw","3Knj347fEwU","hBaAXNweRwU","_m-UIeceBrQ","3leEHWNM4hA","OQNhBzsFC8g","dJD7JJeCbJQ","F_JcZIX8rzQ","HYjT4T-N1eg",null,"ujcrtK1tEGI","tJA7rt_0DFA",null,"fMTTVmKU8ds",null,null,"OlnHBclr4r4",null,"FNyVxjD42Zk","WPX2S2kkJO0",null,"4pbotQkUz14",null,"SjVJ8FADurk"];
  const seriesPoster="https://www.eltrecetv.com.ar/resizer/v2/el-puntero-3NHJTBVVRFAIPOOBQ23DCBZ4ZQ.jpg?auth=12fd87f4b69a94f7fe25f1b928cc9a92f68dabdddb254a3cf6ce6c3d8fb94897&width=767";
  function addThumb(art,id){
    if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return;
    const previous=art.querySelector('.episode-thumb');
    if(previous?.dataset.videoId===id)return;
    if(previous)previous.remove();
    art.classList.remove('has-thumb');
    const img=document.createElement('img');img.className='episode-thumb';img.dataset.videoId=id;img.alt='';img.loading=art.dataset.priority==='1'?'eager':'lazy';img.fetchPriority=art.dataset.priority==='1'?'high':'auto';img.decoding='async';img.draggable=false;
    const variants=['maxresdefault.jpg','sddefault.jpg','hqdefault.jpg'];let attempt=0;
    const loadNext=()=>{if(!img.isConnected)return;if(++attempt>=variants.length){img.remove();art.classList.remove('has-thumb');return;}img.src='https://i.ytimg.com/vi/'+id+'/'+variants[attempt];};
    img.addEventListener('load',()=>{if(img.naturalWidth<(attempt===0?1280:attempt===1?640:300)||img.naturalHeight<(attempt===0?720:attempt===1?360:180)){loadNext();return;}art.classList.add('has-thumb');});
    img.addEventListener('error',loadNext);
    art.prepend(img);img.src='https://i.ytimg.com/vi/'+id+'/'+variants[0];
  }
  const durations=[57,54,56,52,51,52,50,49,56,53,54,52,51,50,49,51,50,52,48,50,51,51,48,49,47,49,48,47,47,49,47,50,46,50,49,47,51,54,48];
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
    const number=document.createElement('span'); number.className='episode-number'; number.textContent=String(i+1).padStart(2,'0');
    const play=document.createElement('span');play.className='episode-play';play.textContent='▶';play.setAttribute('aria-hidden','true');
    const cover=document.createElement('span');cover.className='episode-cover-title';cover.textContent=series.title;
    const mate=document.createElement('img');mate.className='episode-mate';mate.src='/mate-transparent-icon.webp';mate.alt='';mate.draggable=false;
    const fallback=document.createElement('img');fallback.className='episode-fallback-art';fallback.alt='';fallback.draggable=false;fallback.loading='lazy';
    fallback.addEventListener('error',()=>{fallback.remove();art.classList.remove('has-series-art');},{once:true});
    fallback.addEventListener('load',()=>art.classList.add('has-series-art'),{once:true});
    art.append(fallback,cover,number,mate,play);fallback.src=seriesPoster;
    if(verifiedThumbs[i])addThumb(art,verifiedThumbs[i]);
    const title=document.createElement('strong');title.textContent='Episodio '+(i+1);
    const meta=document.createElement('span');meta.className='episode-duration';meta.textContent=durations[i]+' min';
    button.append(art,title,meta);button.addEventListener('click',()=>openEpisode(i));list.append(button);buttons.push(button);
  }
  requestAnimationFrame(updateRail);window.CineMATEMask?.hide();
  function mark(i){
    if(i<0||i>=buttons.length)return;
    selected=i; updateResume(); buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    el('watchTitle').textContent=series.title+' · Episodio '+(i+1);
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
    if(window.YT&&window.YT.Player){resolve(true);return;}
    window.onYouTubeIframeAPIReady=()=>resolve(true);
    const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    script.onerror=()=>resolve(false);document.head.append(script);
    setTimeout(()=>resolve(Boolean(window.YT&&window.YT.Player)),10000);
  });

  // Preload only metadata, never start playback. Keep this separate from the visible player.
  let thumbProbe=null,thumbProbeFrame=null,thumbProbeTimer=null;
  const thumbSlug='el-puntero';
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
  if(!window.CineMATEMobileCatalog?.save&&!window.CineMATEMobileCatalog?.light)preloadThumbnails();
  function openEpisode(i,offset){
    if(!Number.isInteger(i)||i<0||i>=buttons.length)return;
    const progressKey=seriesKey+':episode:'+i;
    if(offset===undefined)offset=progress?.get(progressKey)?.time||0;
    progress?.put(seriesKey,0,i);
    window.CineMATEBack?.enter('episode',()=>el('close').click());
    stopThumbProbe();mark(i);el('hero').hidden=true;el('player').hidden=false;
    const screen=el('screen'),continuity=window.CineMATEContinuity,id=ids[i]||verifiedThumbs[i],individual=/^[\w-]{11}$/.test(id||'');
    continuity?.reset(screen,Boolean(continuity?.expanded(screen)));
    generation++;ready=false;if(player){try{player.destroy()}catch(_){}player=null}
    const frame=document.createElement('iframe'),url=new URL(individual?'https://www.youtube.com/embed/'+id:'https://www.youtube.com/embed/videoseries');
    if(!individual){url.searchParams.set('list',series.playlistId);url.searchParams.set('index',String(i))}
    url.searchParams.set('autoplay','1');url.searchParams.set('playsinline','1');if(individual&&offset>0)url.searchParams.set('start',String(Math.floor(offset)));frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');frame.src=url.href;frame.title=series.title+' · Episodio '+(i+1);
    frame.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    const trackable=individual&&Boolean(continuity?.prepare(frame));if(!individual&&continuity)continuity.prepareList(frame);
    continuity?.ownFullscreen(frame);if(window.CineMATEMask)window.CineMATEMask.playback(screen,frame,frame.title,seriesPoster,()=>openEpisode(i,offset));else screen.replaceChildren(frame);
    if(trackable)continuity.attach(screen,frame,{controls:el('close').parentElement,orderedQueue:true,playOnReady:true,offset,progressKey,onRetry:position=>openEpisode(i,position),next:()=>i+1<buttons.length&&!buttons[i+1].disabled?{title:series.title+' · Episodio '+(i+2),index:i+1}:null,onNext:n=>openEpisode(n.index)});
    else if(!individual&&continuity){const options={controls:el('close').parentElement,orderedQueue:true,onRetry:()=>openEpisode(i),next:()=>i+1<buttons.length&&!buttons[i+1].disabled?{title:series.title+' · Episodio '+(i+2),index:i+1}:null,onNext:n=>openEpisode(n.index)};const message=continuity.attachUntracked(screen,options);message('Identificando episodios…');continuity.resolveList(screen,frame,series.playlistId,i,values=>{if(!frame.isConnected)return;ids=values;applyThumbnailIds(values);openEpisode(i,offset)},()=>message('No se pudo identificar la lista. Usá Siguiente para continuar.'))}
    if(!continuity?.expanded(screen))el('player').scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});
  }
  el('playSeries').addEventListener('click',()=>openEpisode(selected));
  el('close').addEventListener('click',()=>{
    window.CineMATEBack?.leave('episode');
    window.CineMATEContinuity?.reset(el('screen'));generation++;ready=false;
    if(player){try{player.destroy();}catch(_){}player=null;}
    el('screen').replaceChildren();el('player').hidden=true;el('hero').hidden=false;
    el('hero').scrollIntoView({block:'start'});
  });
})();
