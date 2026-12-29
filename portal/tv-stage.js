'use strict';
(()=>{
 const root=document.documentElement;
 const find=selector=>document.querySelector(selector);
 const movie=location.pathname.startsWith('/pelicula/');
 const robocop2=movie&&location.pathname.endsWith('--drive-1ikr2EoLF7NLEZvcN07Zv2Hz03krBf4dw');
 const series=/^\/serie(?:\.html)?$/.test(location.pathname);
 const params=new URLSearchParams(location.search);
 const anime=/^\/infantil(?:\.html)?$/.test(location.pathname)&&params.get('serieTV')==='1';
 const live=location.pathname.startsWith('/canal/');
 let channelNumber='',highlight=null;
 let started=false,leaving=false,installed=false;
 const startedAt=Date.now();
 // This file is injected only for cmSala playback in the TV WebView.
 // The installed remote and the web player each have their own older hide timer.
 // Keep the actual controls interactive until this playback window expires.
 const HOLD=6000;
 const documentaries=/^\/documentales(?:\.html)?$/.test(location.pathname);
 const vod=movie||series||documentaries;
 // Warm only the expected player origin, without requesting a second video.
 if(vod&&!navigator.connection?.saveData){
  const origin=robocop2||series||/--editorial-ok-\d+$/.test(location.pathname)?'https://ok.ru':
   documentaries?'https://www.youtube-nocookie.com':'';
  if(origin&&!find('link[rel="preconnect"][href="'+origin+'"]')){
   const link=document.createElement('link');
   link.rel='preconnect';link.href=origin;document.head.append(link)
  }
 }
 let qualityPending=false;
 let editing=null;
 let host=null,media=null,source='',state='idle',until=0,sleep=0,watchdog=0,covered=false;
 let stopNested=()=>{},stopped=false,art='',menuOpen=false;
 const now=()=>performance.now();
 const menu=()=>find('#centralGuide:not([hidden]),.tv-sidebar.is-open,.tv-mobile-grid.is-open,dialog[open]');
 // Let the TV header follow the existing hide deadline without changing playback or focus.
 const hintStyle=document.createElement('style');
 hintStyle.textContent=`
  .cm-tv-playing:not(.cm-tv-asleep)>:is(.cm-captain-header,.cm-web-title,.cm-native-player-title,.cm-tv-branded-head)::after,
  #tvTheater:not(.cm-tv-asleep):not(.tv-controls-hidden) #tvScreen>.cm-tv-topbar::after{
   content:var(--cm-tv-countdown,none);margin-left:auto;padding-left:1.6vw;flex:none;
   white-space:nowrap;pointer-events:none;color:#e8c778;
   font:600 clamp(13px,1.55vw,28px)/1.25 system-ui,sans-serif;font-variant-numeric:tabular-nums;
  }
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-captain-header>.cm-film-heading,
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-web-title>span:last-child{
   display:block!important;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis
  }
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-tv-branded-head{
   padding-bottom:calc(1.7vw + 10px)!important;min-width:44vw;max-width:70vw!important
  }
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-tv-branded-head::before{
   position:absolute;bottom:7px;left:14px
  }
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-captain-header>.cm-film-heading::after,
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-web-title>span:last-child::after,
  .cm-tv-playing[data-cm-auto-quality]:not(.cm-tv-asleep)>.cm-tv-branded-head::before{
   content:"La calidad de imagen se ajusta automáticamente a tu conexión.";
   display:block;white-space:nowrap;pointer-events:none;color:rgba(255,255,255,.8);
   font:400 clamp(10px,1.32vw,23px)/1.35 system-ui,sans-serif;
  }`;
 document.head.append(hintStyle);
 let hintTimer=0;
 function clearHint(){
  clearTimeout(hintTimer);
  if(vod)host?.removeAttribute('data-cm-auto-quality');
  host?.style.removeProperty('--cm-tv-countdown')
 }
 function countdown(){
  clearTimeout(hintTimer);
  const left=until-now();
  if(!host||stopped||leaving||covered||state!=='playing'||menu()||left<=0)return clearHint();
  if(qualityPending){
   qualityPending=false;
   host.setAttribute('data-cm-auto-quality','')
  }
  const seconds=Math.ceil(left/1000);
  host.style.setProperty('--cm-tv-countdown','"Pantalla completa en '+seconds+' s"');
  hintTimer=setTimeout(countdown,Math.ceil(left-(seconds-1)*1000))
 }
 function show(){
  if(!host)return;
  host.classList.remove('cm-tv-asleep','tv-controls-hidden');
 }
 function enforce(){
  if(!host||stopped||leaving)return;
  countdown();
  clearTimeout(sleep);
  const left=until-now();
  if(state!=='playing'||covered||menu()||left>0){
   if(host.classList.contains('cm-tv-asleep')||host.classList.contains('tv-controls-hidden'))show();
   if(state==='playing'&&!covered&&left>0)sleep=setTimeout(enforce,Math.ceil(left));
   return
  }
  host.classList.add('cm-tv-asleep');
  if(live)host.classList.add('tv-controls-hidden');
 }
 function activity(){
  if(!host||stopped||leaving)return;
  until=state==='playing'&&!covered?now()+HOLD:0;
  show();enforce()
 }
 // The APK hold and the web cover run underneath the same TV launch card.
 function reveal(){
  if(!root.classList.contains('cm-launching')||!root.classList.contains('tvReady'))return;
  if(host?.classList.contains('cm-stage-manual')||
     (!covered&&(state==='playing'||state==='paused')&&!host?.classList.contains('cm-stage-loading'))||
     host?.querySelector('.cm-next-episode[data-mode="error"]'))window.cmLaunch?.clear()
 }
 function updateCover(){
  const image=!live&&host?.querySelector('.cm-tv-cover-art,.player-cover-art,.cm-episode-mask-art');
  if(image?.src&&art!==image.src&&/^https?:/.test(image.src)){
   art=image.src;
   host.style.setProperty('--cm-stage-art','url('+JSON.stringify(art)+')')
  }
  const masked=movie&&host?.classList.contains('cm-stage-loading')&&!host.classList.contains('cm-stage-manual');
  const next=!!host&&!live&&(masked||!!host.querySelector(':scope > .cm-tv-hold,:scope > .player-cover,:scope > .cm-episode-mask'));
  if(covered!==next){covered=next;activity()}
  reveal();
 }
 // Only a confirmed playback event counts toward recommendations.
 let playback=null;
 try{
  const saved=JSON.parse(sessionStorage.getItem('cm-tv-play'));
  if(saved?.path===location.pathname)playback=saved
 }catch{}
 function recordView(){
  if(!playback?.profile||!(movie||series))return;
  try{
   if(localStorage.getItem('cm-progress-profile-v1')!==playback.profile)return;
   const key='cm-tv-seen:'+playback.profile;
   const rows=JSON.parse(localStorage.getItem(key)||'[]');
   localStorage.setItem(key,JSON.stringify([playback.id,...rows.filter(id=>id!==playback.id)].slice(0,50)))
  }catch{}
 }
 function nextCopy(){
  if(!movie||leaving||stopped||menu()||!playback?.copies?.length)return;
  const path=playback.copies.shift();
  if(!/^\/pelicula\/[a-z0-9-]+--[a-z0-9_%.-]+$/i.test(path)||path===location.pathname)return;
  try{
   const id=decodeURIComponent(path.split('--').pop());
   const progress=window.CineMATEProgress;
   if(playback.profile&&progress?.scope()===playback.profile){
    const time=progress.get('movie:'+playback.id.slice(10))?.time;
    if(time>=10)progress.put('movie:'+id,time)
   }
   playback.path=path;playback.id='peliculas:'+id;
   sessionStorage.setItem('cm-tv-play',JSON.stringify(playback));
   leaving=true;root.classList.remove('tvReady','tvFailed');location.replace(path+'?cmSala=1')
  }catch{}
 }
 // Keep playback events and the six-second controls timer independent of the cover.
 let coverTimer=0;
 let initialPlayback=false, startupRetryTimers=[];
 function clearStartupRetry(){
  for(const timer of startupRetryTimers)clearTimeout(timer);
  startupRetryTimers=[];
 }
 function recoverRobocopStart(){
  if(!robocop2||initialPlayback||!/^https:\/\/ok\.ru\/videoembed\/\d+(?:[?#]|$)/.test(source))return;
  const target=media,initialSource=source;
  const pending=()=>!leaving&&!stopped&&!initialPlayback&&state==='loading'&&media===target&&target?.isConnected&&target.src===initialSource;
  // Retry the initial autoplay request for this title only, with no second iframe.
  startupRetryTimers.push(setTimeout(()=>{
   if(pending())target.contentWindow?.postMessage({action:'play'},'https://ok.ru');
  },8000));
  startupRetryTimers.push(setTimeout(()=>{
   if(pending())target.src=initialSource;
  },18000));
 }
 function paintCover(next){
  clearTimeout(coverTimer);
  const loading=next==='loading';
  const paint=()=>host.classList.toggle('cm-stage-loading',loading);
  if(live||state==='idle'||next==='paused'||host.classList.contains('cm-stage-manual'))return paint();
  if(host.classList.contains('cm-stage-loading')===loading)return;
  // Let the first frame settle and ignore short buffering pulses.
  coverTimer=setTimeout(paint,loading?250:160)
 }
 function transition(next){
  if(!host||state===next||leaving||stopped)return;
  paintCover(next);state=next;clearTimeout(watchdog);
  if(next==='playing'){initialPlayback=true;clearStartupRetry();recordView()}
  if(next==='loading'){
   recoverRobocopStart();
   // A timeout is not evidence of playback. Leave the cover and the Back action available.
   watchdog=setTimeout(()=>{if(state==='loading'){host.classList.add('cm-stage-slow');window.cmLaunch?.clear()}},30000)
  }else host.classList.remove('cm-stage-slow');
  updateCover();activity()
 }
 let docStarted=false,docWaitSince=null,docRetried=false;
 let lastStall=null,refillUntil=0,refillUsed=false;
 function bufferedSeconds(player){
  const duration=player.getDuration?.(),fraction=player.getVideoLoadedFraction?.();
  if(!(duration>0&&fraction>0&&fraction<=1))return NaN;
  return duration*fraction-player.getCurrentTime()
 }
 function refillDocumentary(player,status){
  if(refillUntil){
   if(status!==2&&status!==3){refillUntil=0;return}
   if(now()<refillUntil&&!(bufferedSeconds(player)>=8))return;
   refillUntil=0;
   if(media.isConnected)player.playVideo();
   return
  }
  if(refillUsed||!docStarted||status!==3||docWaitSince===null||now()-docWaitSince<700)return;
  if(lastStall===docWaitSince)return;
  const repeated=lastStall!==null&&docWaitSince-lastStall<30000;
  lastStall=docWaitSince;
  if(!repeated||!media.isConnected)return;
  const ahead=bufferedSeconds(player);
  if(!(ahead>=0&&ahead<3)||player.getDuration()-player.getCurrentTime()<10)return;
  // One bounded refill during an existing stall. Never seek or replace the iframe.
  refillUsed=true;refillUntil=now()+6000;
  player.pauseVideo()
 }
 function sampleDocumentary(player,status){
  if(status===1)docStarted=true;
  if(document.hidden||navigator.onLine===false){
   lastStall=null;docWaitSince=null;return
  }
  if(docStarted&&status===3&&docWaitSince===null)docWaitSince=now();
  if(source.includes('/embed/TbJp91Z_wd0'))refillDocumentary(player,status);
  if(!docStarted||status!==3){
   docWaitSince=null;return
  }
  // Request the stalled position once, without rebuilding the iframe or forcing play.
  if(docRetried||now()-docWaitSince<12000||!media.isConnected)return;
  const position=player.getCurrentTime();
  if(!Number.isFinite(position)||position<=0)return;
  docRetried=true;
  player.seekTo(position,true)
 }
 function youtube(value){
  if(documentaries&&docStarted){
   if(value===3){
    if(docWaitSince===null||now()-docWaitSince<2000)return
   }else if(typeof value==='number'){
    docWaitSince=null;
    if(value===2)return transition('paused')
   }
  }
  if(value===1)transition('playing');
  else if(value===3||value===-1||value===0)transition('loading');
  else if(value===2&&state==='playing')transition('paused')
 }
 function providerMessage(e,frame){
  if(!frame||e.source!==frame.contentWindow)return;
  let d=e.data;
  if(e.origin==='https://ok.ru'||e.origin==='https://www.ok.ru'){
   if(robocop2&&typeof d==='string'){try{d=JSON.parse(d)}catch{return}}
   if(d?.event==='error')nextCopy();
   if(['started','playing','resumed'].includes(d?.event))transition('playing');
   else if(['buffering','waiting','ended'].includes(d?.event))transition('loading');
   else if(d?.event==='paused'&&state==='playing')transition('paused')
  }else if(/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(e.origin)){
   if(typeof d==='string'){try{d=JSON.parse(d)}catch{return}}
   if(d?.event==='onError'&&[2,5,100,101,150].includes(Number(d.info)))nextCopy();
   youtube(d?.event==='onStateChange'?d.info:d?.info?.playerState)
  }
 }
 function nestedFrame(){
  try{return media?.contentDocument?.querySelector('#media iframe,#media video')}catch{return null}
 }
 function bindCentral(frame){
  stopNested();
  const child=frame.contentWindow;
  const notify=e=>{if(media===frame)providerMessage(e,nestedFrame())};
  const change=e=>{if(media===frame&&e.target===nestedFrame())videoEvent(e.type)};
  try{
   child.addEventListener('message',notify);
   for(const type of videoEvents)child.addEventListener(type,change,true)
  }catch{return}
  stopNested=()=>{try{
   child.removeEventListener('message',notify);
   for(const type of videoEvents)child.removeEventListener(type,change,true)
  }catch{}}
 }
 function message(e){
  if(!media||media.tagName!=='IFRAME'||e.source!==media.contentWindow)return;
  if(live&&e.origin===location.origin&&e.data?.type==='central-status'){
   const inner=nestedFrame();
   if(e.data.ready===false){transition('loading');bindCentral(media)}
   // The themed OK.ru channel reports iframe load as ready. Wait for the inner player.
   if(e.data.ready===true&&!inner?.src?.startsWith('https://ok.ru/'))transition('playing');
   if(e.data.activity)activity();
  }else providerMessage(e,media)
 }
 const videoEvents=['playing','waiting','seeking','emptied','pause','ended','error'];
 function videoEvent(type){
  if(type==='error')nextCopy();
  if(type==='playing')transition('playing');
  else if(type==='pause'){if(state==='playing')transition('paused')}
  else transition('loading')
 }
 function nativeEvent(e){if(e.target===media&&media.tagName==='VIDEO')videoEvent(e.type)}
 function reset(){
  clearStartupRetry();initialPlayback=false;
  lastStall=null;refillUntil=0;refillUsed=false;
  docStarted=false;docWaitSince=null;docRetried=false;
  clearHint();
  stopEditing();
  clearTimeout(coverTimer);
  stopNested();stopNested=()=>{};clearTimeout(sleep);clearTimeout(watchdog);
  if(art)host?.style.removeProperty('--cm-stage-art');
  art='';menuOpen=false;
  host?.classList.remove('cm-stage-loading','cm-stage-slow','cm-stage-manual');
  host=media=null;source='';state='idle';covered=false;until=0
 }
 let gapTimer=0;
 function endGap(){
  clearTimeout(gapTimer);gapTimer=0;
  if(!leaving&&!stopped){window.cmLaunch?.clear();root.classList.add('tvReady')}
 }
 function sync(){
  if(leaving||stopped)return;
  const p=find(live?'#tvTheater.tv-expanded':'.cm-tv-playing');
  const m=p?.querySelector(live?'#tvMedia > iframe,#tvMedia > video':':scope > iframe:not([data-toky-preview]),:scope > video');
  const src=m?.tagName==='IFRAME'?m.src:'';
  if(gapTimer&&(p||find('#screen>iframe[data-toky-preview]')))endGap();
  if(host!==p||media!==(m||null)||src!==source){
   if(!live&&host&&!p&&root.classList.contains('tvReady')&&!find('#screen>iframe[data-toky-preview]')){
    // Bound the mask so a stopped player can still show its error or end screen.
    gapTimer=setTimeout(endGap,500);
    root.classList.remove('tvReady')
   }
   reset();
   if(!p)return;
   host=p;media=m||null;source=src;
   // Embedded players manage their own adaptive bitrate. Never reload or pin a level.
   qualityPending=vod&&/^https:\/\/(?:www\.)?(?:ok\.ru\/videoembed|youtube(?:-nocookie)?\.com\/embed)\//.test(src);
   if(vod&&media?.tagName==='VIDEO'&&!navigator.connection?.saveData&&media.preload!=='auto'){
    media.preload='auto'
   }
   transition('loading');
   if(media?.tagName==='VIDEO'&&!media.paused&&!media.seeking&&media.readyState>=3)transition('playing');
   if(src.startsWith(location.origin+'/central.html'))bindCentral(media);
   if(src&&!/^https:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com|ok\.ru)\//.test(src)&&!src.startsWith(location.origin+'/')){
    // Providers without a playback API need direct interaction. Retain both edge masks.
    host.classList.add('cm-stage-manual')
   }
  }
  if(!host)return;
  if(movie&&host.querySelector('.cm-next-episode[data-mode="error"]'))nextCopy();
  const open=!!menu();
  if(open!==menuOpen){
   menuOpen=open;activity();
  }
  if(live){
   const list=channelList();
   if(!list){
    highlight?.classList.remove('cm-tv-remote-focus');
    highlight=null;channelNumber=''
   }else if(!highlight?.isConnected){
    // Metadata refresh can rebuild every row while the viewer is scrolling.
    const previous=!!channelNumber?Array.from(list.querySelectorAll('.tv-number')).find(n=>n.textContent===channelNumber):null;
    focusChannel(previous?.closest('.tv-tune')||list.querySelector('.active .tv-tune')||list.querySelector('.tv-tune'))
   }
  }
  updateCover();
  if(editing){
   if(!host.contains(editing)||editing.disabled)stopEditing();
   else if(!menu()&&host.classList.contains('cm-tv-asleep')){show();focusMovie(editing)}
  }
  if((state!=='playing'||covered||until>now()||menu())&&(host.classList.contains('cm-tv-asleep')||host.classList.contains('tv-controls-hidden')))show()
 }
 // A player can be ready before the WebView injects its remote (older Android TVs).
 // Read only the current player; never use an iframe load as a playing event.
 function sample(){
  if(!host||!media||stopped||leaving)return;
  try{
   const nested=source.startsWith(location.origin+'/central.html');
   const frame=nested?nestedFrame():media;
   const context=nested?media.contentWindow:window;
   if(frame?.tagName==='VIDEO'){
    if(!frame.paused&&!frame.ended&&!frame.seeking&&frame.readyState>=3&&state!=='playing')transition('playing');
   }else if(frame?.id&&/youtube(?:-nocookie)?[.]com\//.test(frame.src)){
    const player=context.YT?.get?.(frame.id);
    if(player?.getIframe?.()===frame){
     const status=player.getPlayerState();
     if(documentaries)sampleDocumentary(player,status);
     youtube(status)
    }
   }
  }catch{}
 }
 const poll=setInterval(sample,350);
 const observer=new MutationObserver(sync);
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','src','hidden']});
 window.addEventListener('message',message);
 for(const type of videoEvents)document.addEventListener(type,nativeEvent,true);
 for(const type of ['pointerdown','keydown','cinemate:mobileactivity'])document.addEventListener(type,activity,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)docWaitSince=null;else activity()});
 window.addEventListener('pagehide',()=>{stopped=true;clearInterval(poll);observer.disconnect();reset()});
 sync();

 function leave(){
  if(leaving)return true;
  leaving=true;
  // Keep the last frame visible until the catalog takes over.
  // Back through the local player states, keeping the catalog entry and scroll position.
  const ref=new URL(document.referrer||'/',location.origin);
  if(ref.origin===location.origin&&/^\/sala-tv(?:\.html)?\/?$/.test(ref.pathname)){
   history.back();
  }else location.replace('/sala-tv');
  return true;
 }
 window.addEventListener('popstate',()=>{if(leaving)history.back()});
 // The installed APK wakes the bars by clicking tvReveal every six seconds.
 // Let its target handler run, but do not let the document treat it as an outside click.
 if(live){
  find('#tvReveal')?.addEventListener('click',e=>{
   if(!e.isTrusted&&channelList())e.stopPropagation()
  });
  const full=find('#tvFullscreen');
  if(full){full.hidden=true;full.tabIndex=-1}
  const next=find('#tvNext'),prev=find('#tvPrevious');
  if(next&&prev&&next.closest('.tv-remote')){
   const stack=document.createElement('div');
   stack.id='cmChannelStep';
   next.before(stack);stack.append(next,prev);
   next.querySelector('path')?.setAttribute('d','M5 16l7-8 7 8');
   prev.querySelector('path')?.setAttribute('d','M5 8l7 8 7-8');
  }
 }
 // Keep the remote inside the open live channel list, even over an iframe.
 function channelList(){return live&&find('.tv-sidebar.is-open #tvChannels')}
 function focusChannel(button){
  if(!button)return;
  const previous=highlight;highlight=button;
  channelNumber=button.querySelector('.tv-number')?.textContent||'';
  if(previous!==button)previous?.classList.remove('cm-tv-remote-focus');
  button.classList.add('cm-tv-remote-focus');
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function channelKey(k,repeat){
  if(k==='channelUp')k='up';
  if(k==='channelDown')k='down';
  const list=channelList();
  if(!list||find('dialog[open],#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])'))return false;
  if(!['up','down','ok'].includes(k))return true;
  const current=highlight?.isConnected?highlight:list.querySelector('.active .tv-tune')||list.querySelector('.tv-tune');
  if(!current)return true;
  if(k==='ok'){
   if(!repeat){
    current.click();
    if(channelList())find('#tvMobileClose')?.click()
   }
  }else{
   const row=current.parentElement;
   const next=k==='up'?row.previousElementSibling:row.nextElementSibling;
   focusChannel(next?.querySelector('.tv-tune')||current)
  }
  activity();return true
 }
 // Series use the same CineMATE toolbar and range events as movies.
 const toolbar=movie||series||anime;
 if(toolbar){
  const style=document.createElement('style');
  style.textContent=`
   :is(#screen,.collection-screen) .cm-captain-controls input.cm-tv-adjusting{outline:3px solid #e6bd7b!important;outline-offset:2px}
   #screen .cm-captain-controls button.cm-tv-remote-focus{background-image:var(--glyph,none)!important;background-position:center!important;background-repeat:no-repeat!important;background-size:50%!important}
  `;
  document.head.append(style)
 }
 function focusMovie(control){
  host.querySelectorAll('.cm-tv-remote-focus').forEach(x=>x.classList.remove('cm-tv-remote-focus'));
  control.focus({preventScroll:true});
  control.classList.add('cm-tv-remote-focus')
 }
 function stopEditing(){
  editing?.classList.remove('cm-tv-adjusting');
  editing=null
 }
 function movieKey(k,repeat){
  if(!toolbar||!host||covered||menu()||leaving||stopped||
     find('.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden]),.cm-intro-overlay'))return false;
  const bar=host.querySelector(':scope > .cm-captain-controls');
  if(!bar)return false;
  const toggle=bar.querySelector('.cm-captain-toggle');
  const volume=bar.querySelector('.cm-captain-volume:enabled');
  const controls=[...bar.querySelectorAll('button:enabled,input[type=range]:enabled')]
   .filter(el=>el.getClientRects().length&&!el.closest('[hidden],[inert],[aria-hidden=true]')&&
    !(el.matches('.cm-captain-mute')&&volume?.getClientRects().length));
  if(!controls.includes(toggle))return false;
  if(editing&&!controls.includes(editing))stopEditing();
  if(editing&&['left','right','up','down','ok'].includes(k)){
   if(k==='left'||k==='right'){
    const range=editing,step=range===volume?5:10;
    // Range clamps at both ends. The portal commits seeks on change and volume on input.
    range.valueAsNumber+=k==='left'?-step:step;
    range.dispatchEvent(new Event('input',{bubbles:true}));
    range.dispatchEvent(new Event('change',{bubbles:true}))
   }
   return true
  }
  if(!['left','right','ok','playPause','play','pause'].includes(k))return false;
  if(repeat&&!['left','right'].includes(k))return true;
  const asleep=host.classList.contains('cm-tv-asleep');
  show();
  if(asleep&&['left','right','ok'].includes(k)){focusMovie(toggle);return true}
  const active=document.activeElement;
  const selected=active?.matches('.cm-captain-mute')&&volume?volume:controls.includes(active)?active:toggle;
  if(k==='left'||k==='right'){
   focusMovie(controls[controls.indexOf(selected)+(k==='left'?-1:1)]||selected);
   return true
  }
  if(k==='ok'){
   focusMovie(selected);
   if(selected.matches('.cm-captain-volume,.cm-captain-seek')){
    editing=selected;editing.classList.add('cm-tv-adjusting');return true
   }
   if(selected!==toggle){selected.click();return true}
  }
  // Read the provider's actual state, including buffering. Its events update the icon.
  const player=media?.id&&window.YT?.get?.(media.id);
  if(player&&player.getIframe?.()===media){
   const status=player.getPlayerState();
   if(status===1||status===3){if(k!=='play')player.pauseVideo();return true}
   if(status===2){if(k!=='pause')player.playVideo();return true}
  }
  if(k==='play'||k==='pause')return false;
  toggle.click();return true
 }
 function install(){
  if(installed||typeof window.cmAndroidTVBack!=='function')return;
  const key=window.cmAndroidTVKey;
  if(typeof key==='function')window.cmAndroidTVKey=function(k,action='down',repeat=false){
   if(documentaries&&action==='down'&&['play','pause','playPause','ok','rewind','forward'].includes(k)){
    lastStall=null;
    if(refillUntil){
     refillUntil=0;
     if(k==='pause')return true
    }
   }
   if(live&&action==='down'&&channelKey(k,repeat))return true;
   if(live&&host&&action==='down'&&(k==='up'||k==='down')&&!menu()&&
      !find('.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden]),input:focus,select:focus')){
    const tune=find(k==='up'?'#tvNext':'#tvPrevious');
    if(tune&&!tune.disabled){
     if(!repeat){tune.click();sync();activity()}
     return true
    }
   }
   if(action==='down'&&host?.classList.contains('cm-stage-manual')&&k==='ok'&&!host.querySelector('.cm-tv-remote-focus')){
    media?.focus({preventScroll:true});return 'native'
   }
   if(toolbar&&action==='down'&&movieKey(k,repeat)){
    activity();
    host.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media}}));
    return true
   }
   const result=key.call(this,k,action,repeat);
   if(action==='down'){sync();activity()}
   return result
  };
  const back=window.cmAndroidTVBack;
  window.cmAndroidTVBack=()=>{
   if(channelList()&&find('#tvMobileClose')&&!find('dialog[open],#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])')){
    find('#tvMobileClose').click();activity();return true
   }
   if(find('dialog[open],.tv-sidebar.is-open,#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])')){const result=back();activity();return result}
   if(editing){
    const range=editing;stopEditing();activity();
    if(host?.contains(range))focusMovie(range);
    return true
   }
   if(toolbar&&state==='playing'&&!covered&&host?.classList.contains('cm-tv-asleep')){
    // Reveal only CineMATE's controls. Leave the provider and playback untouched.
    host.classList.remove('cm-tv-asleep');
    until=now()+HOLD;
    enforce();
    host.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media}}));
    return true
   }
   return leave();
  };
  installed=true;
 }
 function check(){
  if(leaving)return;
  install();
  const player=find(live?'#tvTheater.tv-expanded':'.cm-tv-playing');
  const manual=movie&&find('#screen>iframe[data-toky-preview]');
  if((player||manual)&&installed){
   root.classList.add('tvReady');
   if(manual){window.cmLaunch?.clear();manual.focus()}else reveal();
   root.classList.remove('tvFailed');
   clearInterval(timer);
   return;
  }
  if(!started&&(movie||series||anime)){
   const episode=params.get('episodio'),season=params.get('temporada');
   let go;
   if(movie)go=find('.player-cover-play:enabled');
   else if(anime&&/^\d{1,12}$/.test(episode)){
    if(season!==null&&/^\d+$/.test(season)){
     const tab=find('.collection-episodes button[data-season="'+season+'"]');
     if(tab&&tab.getAttribute('aria-pressed')!=='true')tab.click();
     go=find('.collection-episode-card[data-episode="'+episode+'"]:enabled')
    }else if(season===null)go=find('.collection-episode-card[data-episode="'+(Number(episode)-1)+'"]:enabled')
   }else if(series){
    if(!episode)go=find('#playSeries:enabled');
    else if(/^[1-9]\d{0,3}$/.test(episode))go=document.querySelectorAll('#episodeGrid .episode-card')[Number(episode)-1]
   }
   if(go&&!go.disabled&&go.getClientRects().length){
    window.cmLaunch?.complete(go.closest('.player-cover'));
    started=true;go.click()
   }
  }
  if(Date.now()-startedAt>22000&&!root.classList.contains('tvFailed')){
   window.cmLaunch?.clear();root.classList.add('tvFailed');
   if(!installed)window.cmAndroidTVBack=leave;
  }
 }
 const timer=setInterval(check,80);
 window.addEventListener('pagehide',()=>clearInterval(timer));
 window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('/sala-tv')});
})();
