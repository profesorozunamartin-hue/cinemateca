'use strict';
(async () => {
  const slug=new URLSearchParams(location.search).get('id')||'';
  const title=document.getElementById('seriesTitle'),summary=document.getElementById('seriesSummary');
  let data,family=null;
  try{
    if(!/^[a-z0-9-]{1,150}$/i.test(slug))throw Error('Serie no encontrada');
    const response=await fetch('/series-data.json',{cache:'no-cache'});
    if(!response.ok)throw Error('No se pudo cargar la serie.');
    const catalog=await response.json();data=catalog.series.find(item=>item.slug===slug);family=window.CineMATESeasons?.families(catalog.series).get(slug)||null;
    if(!data||!data.title||(!data.playlist&&!(data.directEpisodes===true&&Array.isArray(data.episodes)&&data.episodes.length===data.count&&data.episodes.every(e=>/^[\w-]{11}$/.test(e?.id||''))))||!Number.isInteger(data.count)||data.count<1||data.count>2000)throw Error('Serie no disponible.');
  }catch(e){title.textContent='Serie no disponible';summary.textContent=e.message;window.CineMATEMask?.hide();return;}
  const direct=data.directEpisodes===true&&!data.playlist;
  const episodeLabel=i=>direct?(data.episodes[i].title||'Episodio '+(i+1)):'Episodio '+(i+1);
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
  document.getElementById('seriesMeta').textContent=[data.genre,data.publisher,data.count+' episodios'].filter(Boolean).join(' · ');
  document.getElementById('episodeCount').textContent=data.count+' episodios';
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
  if(data.poster){const img=document.getElementById('seriesHeroImage');img.src=data.poster;img.hidden=false;img.onerror=()=>{img.hidden=true;};}
  document.getElementById('playSeries').disabled=false;
  const el = id => document.getElementById(id);
  let player=null, ready=false, selected=0, generation=0, ids=[];
  const list=el('episodeGrid'), buttons=[];
  function addThumb(art,id){
    if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return;
    const previous=art.querySelector('.episode-thumb');
    if(previous?.dataset.videoId===id)return;
    if(previous)previous.remove();
    art.classList.remove('has-thumb');
    const img=document.createElement('img');img.className='episode-thumb';img.dataset.videoId=id;img.alt='';img.loading=art.dataset.priority==='1'?'eager':'lazy';img.fetchPriority=art.dataset.priority==='1'?'high':'auto';img.decoding='async';img.draggable=false;
    const variants=slug==='street-fighter-1995'?['maxresdefault.jpg','sddefault.jpg','hqdefault.jpg']:['hqdefault.jpg','sddefault.jpg','maxresdefault.jpg'];let attempt=0;
    const loadNext=()=>{if(!img.isConnected)return;if(++attempt>=variants.length){img.remove();art.classList.remove('has-thumb');return;}img.src='https://i.ytimg.com/vi/'+id+'/'+variants[attempt];};
    img.addEventListener('load',()=>{if(img.naturalWidth<300){loadNext();return;}art.classList.add('has-thumb');});
    img.addEventListener('error',loadNext);
    art.prepend(img);img.src='https://i.ytimg.com/vi/'+id+'/'+variants[0];
  }
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prev=el('episodePrev'),next=el('episodeNext');
  function updateRail(){const max=list.scrollWidth-list.clientWidth;prev.hidden=list.scrollLeft<=2;next.hidden=max<=2||list.scrollLeft>=max-2;}
  function shift(dir){const c=list.firstElementChild;if(!c)return;const step=c.getBoundingClientRect().width+(parseFloat(getComputedStyle(list).columnGap)||0);list.scrollBy({left:dir*step*Math.max(1,Math.floor(list.clientWidth/step)),behavior:reduced()?'instant':'smooth'});}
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
    button.type='button'; button.className='episode-card'; button.setAttribute('aria-pressed',String(i===0));
    const art=document.createElement('span'); art.className='episode-art';art.dataset.priority=i<8?'1':'0';
    const number=document.createElement('span'); number.className='episode-number'; number.textContent=String(direct?(data.episodes[i].number||i+1):i+1).padStart(2,'0');
    const play=document.createElement('span');play.className='episode-play';play.textContent='▶';play.setAttribute('aria-hidden','true');
    const cover=document.createElement('span');cover.className='episode-cover-title';cover.textContent=series.title;
    const mate=document.createElement('img');mate.className='episode-mate';mate.src='/mate-transparent-icon.webp';mate.alt='';mate.draggable=false;
    art.append(cover,number,mate,play);
    if(data.episodes?.[i]?.id)addThumb(art,data.episodes[i].id);
    const title=document.createElement('strong');title.textContent=episodeLabel(i);
    button.append(art,title);
    if(Number.isFinite(data.episodes?.[i]?.minutes)){const meta=document.createElement('span');meta.className='episode-duration';meta.textContent=data.episodes[i].minutes+' min';button.append(meta);}button.addEventListener('click',()=>openEpisode(i));list.append(button);buttons.push(button);
  }
  requestAnimationFrame(updateRail);window.CineMATEMask?.hide();
  function mark(i){
    if(i<0||i>=buttons.length)return;
    selected=i; buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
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
    frame.src=url.href;frame.title='Metadatos de episodios';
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
  if(!direct)preloadThumbnails();

  // Opt-in pilot: do not alter any other series or playlist player.
  const continuousPilot=Boolean(direct||series.playlistId);
  let transitionPanel=null,transitionAuto=true,pilotPoll=null,pilotWait=null,pilotStatus=null,pilotControls=null;
  let pilotDismissed=false,pilotEnded=false,transitionStatus=null;
  let pilotFullscreenButton=null,pilotExitButton=null;
  if(continuousPilot){try{transitionAuto=localStorage.getItem('cm-next-episode')!=='off';}catch(_){}}
  function clearTransition(){
    if(transitionPanel){transitionPanel.remove();transitionPanel=null;transitionStatus=null;}
  }
  function disposePilotPlayer(){
    clearInterval(pilotPoll);pilotPoll=null;clearTimeout(pilotWait);pilotWait=null;
    generation++;ready=false;
    if(player){try{player.destroy();}catch(_){}player=null;}
  }
  function pilotMessage(message){if(pilotStatus){pilotStatus.textContent=message;pilotStatus.hidden=!message;}}
  function pilotNativeFullscreen(){return document.fullscreenElement||document.webkitFullscreenElement||null;}
  function pilotIsFullscreen(){const screen=el('screen');return pilotNativeFullscreen()===screen||screen.classList.contains('cm-pilot-theater');}
  function syncPilotFullscreen(){
    if(!continuousPilot)return;
    const screen=el('screen'),active=pilotIsFullscreen();
    screen.classList.toggle('cm-pilot-expanded',active);
    if(pilotFullscreenButton){pilotFullscreenButton.textContent=active?'Salir de pantalla completa':'⛶ Pantalla completa';pilotFullscreenButton.setAttribute('aria-pressed',String(active));}
    if(active&&pilotExitButton&&!screen.contains(pilotExitButton))screen.append(pilotExitButton);
    if(!active&&pilotExitButton)pilotExitButton.remove();
  }
  function pilotTheater(on){
    el('screen').classList.toggle('cm-pilot-theater',on);
    document.documentElement.classList.toggle('cm-pilot-theater-open',on);
    syncPilotFullscreen();
  }
  async function togglePilotFullscreen(){
    if(!continuousPilot||el('player').hidden)return;
    const screen=el('screen');
    if(pilotIsFullscreen()){
      if(screen.classList.contains('cm-pilot-theater')){pilotTheater(false);return;}
      try{const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);}catch(_){}
      syncPilotFullscreen();return;
    }
    try{
      const request=screen.requestFullscreen||screen.webkitRequestFullscreen;
      if(!request)throw Error('Fullscreen unavailable');
      await request.call(screen);
      syncPilotFullscreen();
    }catch(_){pilotTheater(true);}
  }
  function closePilotFullscreen(){
    if(!continuousPilot)return;
    if(el('screen').classList.contains('cm-pilot-theater'))pilotTheater(false);
    if(pilotNativeFullscreen()===el('screen')){try{const exit=document.exitFullscreen||document.webkitExitFullscreen;Promise.resolve(exit?.call(document)).catch(()=>{});}catch(_){}}
  }
  function renderNextCard(i,mode,seconds=0){
    const following=i+1<buttons.length?i+1:null;
    if(mode==='preview'&&(following===null||pilotDismissed||!transitionAuto)){clearTransition();return;}
    const label=mode==='error'?'Episodio no disponible':following===null?'Fin del programa':'A continuación';
    const heading=following===null?(mode==='error'?'No se pudo reproducir':'Llegaste al último episodio'):episodeLabel(following);
    const message=mode==='preview'?'En '+Math.max(1,seconds)+' s':mode==='error'?'Elegí cómo continuar.':following===null?'':'Listo para reproducir';
    if(transitionPanel&&transitionPanel.dataset.mode===mode){
      if(transitionStatus&&transitionStatus.textContent!==message)transitionStatus.textContent=message;
      return;
    }
    clearTransition();
    const panel=document.createElement('section');transitionPanel=panel;
    panel.className='cm-next-episode';panel.dataset.mode=mode;panel.setAttribute('aria-label',label);
    const node=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt)n.textContent=txt;return n;};
    const mate=node('img','cm-next-mate');mate.src='/mate-transparent-icon.webp';mate.alt='';mate.draggable=false;
    const info=node('div','cm-next-info');const eyebrow=node('div','cm-next-label',label);
    transitionStatus=node('span','cm-next-time',message);
    const top=node('div','cm-next-top');top.append(eyebrow,transitionStatus);
    const title=node('div','cm-next-title',heading);title.title=heading;info.append(top,title);
    const actions=node('div','cm-next-actions');
    function button(txt,cls,fn){const b=node('button',cls,txt);b.type='button';b.onclick=fn;actions.append(b);return b;}
    if(following!==null)button('▶ Reproducir','cm-next-play',()=>openEpisode(following));
    if(mode==='error'||following===null)button('Reintentar','cm-next-secondary',()=>openEpisode(i));
    const dismiss=button('×','cm-next-dismiss',()=>{pilotDismissed=true;clearTransition();});
    dismiss.setAttribute('aria-label','Cerrar y cancelar el siguiente episodio');dismiss.title='Cancelar';
    panel.append(mate,info,actions);
    el('screen').append(panel);
  }
  function inspectPilot(target,i,token){
    if(!continuousPilot||token!==generation||i!==selected||pilotEnded||el('player').hidden)return;
    try{
      const state=target.getPlayerState();
      if(state===0){showEpisodeTransition(i,token);return;}
      const duration=Number(target.getDuration()),position=Number(target.getCurrentTime());
      const remaining=duration-position;
      if(duration>0&&Number.isFinite(remaining)&&remaining>0&&remaining<=20&&(state===1||state===2||state===3)){
        renderNextCard(i,'preview',Math.ceil(remaining));
      }else if(state===1||state===2||state===3){clearTransition();}
    }catch(_){}
  }
  function showEpisodeTransition(i,token,failed=false){
    if(!continuousPilot||token!==generation||i!==selected||pilotEnded||el('player').hidden)return;
    pilotEnded=true;
    clearInterval(pilotPoll);pilotPoll=null;clearTimeout(pilotWait);pilotWait=null;
    if(failed){pilotMessage('Episodio no disponible');renderNextCard(i,'error');return;}
    pilotMessage('');
    const following=i+1<buttons.length?i+1:null;
    // Only a confirmed ENDED state can advance automatically; seeking or pausing cannot.
    if(following!==null&&transitionAuto&&!pilotDismissed&&!document.hidden){
      openEpisode(following);return;
    }
    clearTransition();
    if(!pilotDismissed)renderNextCard(i,'ended');
  }
  if(continuousPilot){
    const style=document.createElement('style');
    style.textContent=`
      .cinema #screen.cm-pilot-screen{position:relative;isolation:isolate;container-type:inline-size}
      .cinema #screen.cm-pilot-screen.cm-pilot-expanded{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;background:#000;box-sizing:border-box;padding-bottom:42px}
      .cinema #screen.cm-pilot-screen.cm-pilot-theater{position:fixed!important;inset:0!important;z-index:2147483646!important;width:100vw!important;height:100vh!important;height:100dvh!important}
      html.cm-pilot-theater-open{overflow:hidden!important}
      .cinema #screen.cm-pilot-expanded .cm-pilot-exit{position:absolute;right:16px;bottom:2px;z-index:12;min-height:38px;padding:5px 12px;border:0;border-radius:5px;background:transparent;color:#fff;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}
      .cinema #screen.cm-pilot-expanded iframe{height:100%!important;width:100%!important}
      .cinema #screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(100px,16%,170px)}
      .cinema .cm-next-episode{position:absolute;z-index:4;right:clamp(12px,3%,42px);bottom:clamp(60px,18%,130px);box-sizing:border-box;display:flex;align-items:center;gap:17px;width:min(720px,calc(100% - 32px));margin:0;padding:20px 22px;background:rgba(8,12,17,.38);border:0;border-radius:9px;color:#fff;text-shadow:0 1px 3px #000,0 0 9px #000;animation:cm-next-in .25s ease-out;pointer-events:none}
      .cinema .cm-next-mate{width:64px;height:72px;object-fit:contain;flex:none;opacity:1;filter:drop-shadow(0 2px 4px #0008)}
      .cinema .cm-next-info{flex:1;min-width:0}
      .cinema .cm-next-top{display:flex;align-items:center;gap:12px;margin-bottom:7px;flex-wrap:wrap}
      .cinema .cm-next-label{font-size:clamp(14px,2.1cqw,19px);font-weight:600;letter-spacing:.065em;text-transform:uppercase;color:#fff}
      .cinema .cm-next-time{font-size:clamp(14px,2.1cqw,19px);font-variant-numeric:tabular-nums;color:#fff}
      .cinema .cm-next-title{font-size:clamp(19px,3.1cqw,27px);line-height:1.27;font-weight:600;color:#fff;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}
      .cinema .cm-next-actions{display:flex;gap:5px;align-items:center;flex:none}
      .cinema .cm-next-actions button{pointer-events:auto;min-height:46px;box-sizing:border-box;border:0;border-radius:4px;background:transparent;color:#fff;font:600 clamp(15px,2.4cqw,21px)/1.2 system-ui,sans-serif;cursor:pointer;padding:8px 7px;text-shadow:0 1px 3px #000,0 0 8px #000}
      .cinema .cm-next-actions button:hover{color:#e6c77d}
      .cinema .cm-next-actions .cm-next-dismiss{font-size:32px;font-weight:400;padding:5px 9px}
      .cinema .cm-next-actions button:focus-visible,.cinema .cm-pilot-tools button:focus-visible{outline:2px solid #e6c77d;outline-offset:2px}
      .cinema .cm-pilot-tools{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:0;color:#aab3c0;font-size:12px}
      .cinema .cm-pilot-tools button{background:transparent;color:#aab3c0;padding:7px 3px;border:0;cursor:pointer;font-size:12px}
      .cinema .cm-pilot-tools button:disabled{opacity:.4;cursor:default}
      .cinema .cm-pilot-tools span[hidden]{display:none!important}
      @keyframes cm-next-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
      @container (max-width:650px){.cinema .cm-next-episode{width:calc(100% - 24px);right:12px;bottom:clamp(48px,16%,90px);padding:11px 12px;gap:9px;flex-wrap:wrap}.cinema .cm-next-mate{width:42px;height:48px}.cinema .cm-next-info{flex:1 1 calc(100% - 54px)}.cinema .cm-next-title{font-size:clamp(16px,3.7cqw,21px)}.cinema .cm-next-actions{margin-left:auto}.cinema .cm-next-actions button{min-height:36px;padding:4px 7px;font-size:15px}.cinema .cm-next-actions .cm-next-dismiss{font-size:27px}.cinema .cm-next-label,.cinema .cm-next-time{font-size:12px}}
      @container (max-width:380px){.cinema .cm-next-episode{padding:8px 9px;gap:6px;bottom:42px}.cinema .cm-next-mate{width:34px;height:39px}.cinema .cm-next-info{flex-basis:calc(100% - 44px)}.cinema .cm-next-title{font-size:15px}.cinema .cm-next-top{gap:7px;margin-bottom:3px}}
      .cinema #screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(94px,16%,170px)}
      @media(prefers-reduced-motion:reduce){.cinema .cm-next-episode{animation:none}}
    `;
    document.head.append(style);
    el('screen').classList.add('cm-pilot-screen');
    pilotControls=document.createElement('div');pilotControls.className='cm-pilot-tools';
    pilotStatus=document.createElement('span');pilotStatus.setAttribute('role','status');pilotStatus.hidden=true;
    const auto=document.createElement('button');auto.type='button';
    function syncAuto(){auto.textContent='Auto: '+(transitionAuto?'sí':'no');auto.setAttribute('aria-pressed',String(transitionAuto));}
    auto.title='Reproducción automática del siguiente episodio';syncAuto();
    auto.onclick=()=>{transitionAuto=!transitionAuto;try{localStorage.setItem('cm-next-episode',transitionAuto?'on':'off');}catch(_){}syncAuto();if(!transitionAuto&&!pilotEnded)clearTransition();else if(transitionAuto&&!pilotEnded&&player)inspectPilot(player,selected,generation);};
    const advance=document.createElement('button');advance.type='button';advance.textContent='Siguiente ›';
    advance.onclick=()=>{if(selected+1<buttons.length)openEpisode(selected+1);};
    pilotFullscreenButton=document.createElement('button');pilotFullscreenButton.type='button';pilotFullscreenButton.className='cm-pilot-fullscreen';pilotFullscreenButton.title='Pantalla completa de CineMATE: incluye el aviso del próximo episodio';pilotFullscreenButton.onclick=togglePilotFullscreen;
    pilotFullscreenButton.style.cssText='font-size:14px;font-weight:600;color:#f2f2f2;padding:9px 8px;min-height:40px';
    pilotExitButton=document.createElement('button');pilotExitButton.type='button';pilotExitButton.className='cm-pilot-exit';pilotExitButton.textContent='⛶ Salir de pantalla completa';pilotExitButton.onclick=togglePilotFullscreen;
    pilotControls.append(pilotStatus,auto,pilotFullscreenButton,advance);el('close').before(pilotControls);
    document.addEventListener('fullscreenchange',syncPilotFullscreen);document.addEventListener('webkitfullscreenchange',syncPilotFullscreen);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('screen').classList.contains('cm-pilot-theater'))pilotTheater(false);});
    syncPilotFullscreen();
  }
  function attachPilot(frame,i,token,videoId){
    // Wait for the API itself, not for a promise that may already have timed out.
    const started=Date.now();
    function connect(){
      if(token!==generation||!frame.isConnected)return;
      if(!window.YT?.Player){
        if(Date.now()-started<15000){pilotWait=setTimeout(connect,250);return;}
        pilotMessage('Continuidad automática no disponible. Podés avanzar manualmente.');
        try{frame.src=frame.src.replace('autoplay=0','autoplay=1');}catch(_){}
        return;
      }
      const failed=()=>{if(token===generation){pilotMessage('No se pudo conectar la continuidad. Usá el botón Siguiente episodio.');}};
      try{
        player=new window.YT.Player(frame.id,{events:{
          onReady:e=>{
            if(token!==generation)return;
            clearTimeout(pilotWait);pilotWait=null;ready=true;
            pilotMessage('');
            // Use actual playback position, including seeks and pauses.
            pilotPoll=setInterval(()=>inspectPilot(e.target,i,token),500);
            try{e.target.playVideo();}catch(_){}
          },
          onStateChange:e=>{
            if(token!==generation)return;
            if(e.data===0){showEpisodeTransition(i,token);return;}
            if(e.data===1)pilotMessage('');
            inspectPilot(e.target,i,token);
          },
          onError:()=>{if(token===generation)showEpisodeTransition(i,token,true);},
          onAutoplayBlocked:()=>{if(token===generation)pilotMessage('Presioná reproducir en el video para comenzar.');}
        }});
        pilotWait=setTimeout(()=>{if(token===generation&&!ready){failed();try{player?.destroy();}catch(_){}player=null;const fallback=document.createElement('iframe');fallback.src='https://www.youtube.com/embed/'+videoId+'?autoplay=1&playsinline=1&fs=0';fallback.title=series.title+' · '+episodeLabel(i);fallback.allow=frame.allow;fallback.allowFullscreen=false;fallback.referrerPolicy='strict-origin-when-cross-origin';generation++;el('screen').replaceChildren(fallback);syncPilotFullscreen();}},12000);
      }catch(_){failed();frame.src=frame.src.replace('autoplay=0','autoplay=1');}
    }
    pilotMessage('Conectando reproducción continua…');
    connect();
  }
  function resolvedEpisode(i){const id=direct?data.episodes[i]?.id:ids[i]||data.episodes?.[i]?.id;return /^[\w-]{11}$/.test(id||'')?id:null;}
  function openEpisode(i){
    if(!Number.isInteger(i)||i<0||i>=buttons.length)return;
    stopThumbProbe();
    if(continuousPilot){clearTransition();disposePilotPlayer();pilotDismissed=false;pilotEnded=false;pilotControls.lastElementChild.disabled=i+1>=buttons.length;}
    mark(i);
    el('hero').hidden=true;el('player').hidden=false;
    const individual=resolvedEpisode(i);
    if(individual){
      const frame=document.createElement('iframe'),id=individual;
      if(continuousPilot)frame.id='cm-pilot-player-'+generation;
      frame.src='https://www.youtube.com/embed/'+id+'?autoplay='+(continuousPilot?'0':'1')+'&playsinline=1'+(continuousPilot?'&fs=0&enablejsapi=1&origin='+encodeURIComponent(location.origin):'');
      frame.title=series.title+' · '+episodeLabel(i);
      frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      frame.allowFullscreen=!continuousPilot;if(continuousPilot)frame.allow=frame.allow.replace(/; fullscreen$/,"; fullscreen 'none'");frame.referrerPolicy='strict-origin-when-cross-origin';
      if(window.CineMATEMask)window.CineMATEMask.playback(el('screen'),frame,frame.title,'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg');else el('screen').replaceChildren(frame);
      if(continuousPilot){syncPilotFullscreen();attachPilot(frame,i,generation,id);}
      if(!continuousPilot||!pilotIsFullscreen())el('player').scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});return;
    }
    if(ready&&player){
      try{player.playVideoAt(i);el('player').scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'});return;}catch(_){}
    }
    const token=++generation;
    if(player){try{player.destroy();}catch(_){}player=null;ready=false;}
    const frame=document.createElement('iframe');
    const url=new URL('https://www.youtube.com/embed/videoseries');
    url.searchParams.set('list',series.playlistId);
    url.searchParams.set('index',String(i));
    url.searchParams.set('autoplay','0');url.searchParams.set('playsinline','1');url.searchParams.set('fs','0');
    url.searchParams.set('enablejsapi','1');url.searchParams.set('origin',location.origin);
    frame.id='ytSeriesPlayer';frame.src=url.href;frame.title=series.title+' — Episodio '+(i+1);
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
    frame.allowFullscreen=false;frame.allow=frame.allow.replace(/; fullscreen$/,"; fullscreen 'none'");frame.referrerPolicy='strict-origin-when-cross-origin';
    if(window.CineMATEMask)window.CineMATEMask.playback(el('screen'),frame,series.title+' · Episodio '+(i+1),data.poster);else el('screen').replaceChildren(frame);
    syncPilotFullscreen();if(!pilotIsFullscreen())el('player').scrollIntoView({block:'start',behavior:'smooth'});
    // A playlist can advance by itself; resolve its real video IDs before enabling our countdown.
    // If unavailable, preserve the original playlist player rather than guessing a video or its duration.
    let resolved=false,fallback=false;
    function resolvePlaylist(target){
      if(token!==generation||resolved||fallback||!frame.isConnected)return;
      try{
        const values=target.getPlaylist();
        if(!Array.isArray(values)||!values.length)return;
        applyThumbnailIds(values);
        if(resolvedEpisode(i)){resolved=true;openEpisode(i);}
      }catch(_){}
    }
    function fallbackPlayback(target){
      if(token!==generation||resolved||fallback)return;
      fallback=true;clearInterval(pilotPoll);pilotPoll=null;clearTimeout(pilotWait);pilotWait=null;
      pilotMessage('Continuidad de esta lista no disponible; podés elegir el siguiente episodio.');
      try{if(target){target.playVideoAt(i);return;}}catch(_){}
      const u=new URL(frame.src);u.searchParams.set('autoplay','1');frame.src=u.href;
    }
    apiReady.then(ok=>{
      if(token!==generation||!frame.isConnected)return;
      if(!ok&&!window.YT?.Player){fallbackPlayback(null);return;}
      try{player=new YT.Player(frame.id,{events:{
        onReady:event=>{if(token!==generation)return;ready=true;resolvePlaylist(event.target);if(resolved)return;try{event.target.cuePlaylist({listType:'playlist',list:series.playlistId,index:i});}catch(_){}pilotPoll=setInterval(()=>resolvePlaylist(event.target),300);},
        onStateChange:event=>{if(token!==generation)return;if(fallback){sync();return;}resolvePlaylist(event.target);},
        onError:()=>{if(token===generation)fallbackPlayback(null);}
      }});pilotWait=setTimeout(()=>fallbackPlayback(ready?player:null),7000);}catch(_){fallbackPlayback(null);}
    });
  }
  el('playSeries').addEventListener('click',()=>openEpisode(selected));
  el('close').addEventListener('click',()=>{
    if(continuousPilot){closePilotFullscreen();clearTransition();clearInterval(pilotPoll);pilotPoll=null;clearTimeout(pilotWait);pilotWait=null;}
    generation++;ready=false;
    if(player){try{player.destroy();}catch(_){}player=null;}
    el('screen').replaceChildren();el('player').hidden=true;el('hero').hidden=false;
    el('hero').scrollIntoView({block:'start'});
  });
})();
