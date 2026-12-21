'use strict';
(()=>{
 const root=document.documentElement;
 const find=selector=>document.querySelector(selector);
 const movie=location.pathname.startsWith('/pelicula/');
 const series=/^\/serie(?:\.html)?$/.test(location.pathname);
 const live=location.pathname.startsWith('/canal/');
 let started=false,leaving=false,installed=false;
 const startedAt=Date.now();
 // This file is injected only for cmSala playback in the TV WebView.
 // The installed remote and the web player each have their own older hide timer.
 // Keep the actual controls interactive until this playback window expires.
 const HOLD=6000;
 let host=null,media=null,source='',state='idle',until=0,sleep=0,watchdog=0,covered=false;
 let stopNested=()=>{},stopped=false,art='',menuOpen=false;
 const now=()=>performance.now();
 const menu=()=>find('#centralGuide:not([hidden]),.tv-sidebar.is-open,.tv-mobile-grid.is-open,dialog[open]');
 const drive=()=>media?.tagName==='IFRAME'&&media.src.startsWith('https://drive.google.com/');
 function show(){
  if(!host)return;
  host.classList.remove('cm-tv-asleep','tv-controls-hidden');
  if(drive())media.contentWindow?.postMessage({cmQuiet:false},'https://drive.google.com');
 }
 function enforce(){
  if(!host||stopped||leaving)return;
  clearTimeout(sleep);
  const left=until-now();
  if(state!=='playing'||covered||menu()||left>0){
   if(host.classList.contains('cm-tv-asleep')||host.classList.contains('tv-controls-hidden'))show();
   if(state==='playing'&&!covered&&left>0)sleep=setTimeout(enforce,Math.ceil(left));
   return
  }
  host.classList.add('cm-tv-asleep');
  if(live)host.classList.add('tv-controls-hidden');
  if(drive())media.contentWindow?.postMessage({cmQuiet:true},'https://drive.google.com');
 }
 function activity(){
  if(!host||stopped||leaving)return;
  until=state==='playing'&&!covered?now()+HOLD:0;
  show();enforce()
 }
 function updateCover(){
  const image=!live&&host?.querySelector('.cm-tv-cover-art,.player-cover-art,.cm-episode-mask-art');
  if(image?.src&&art!==image.src&&/^https?:/.test(image.src)){
   art=image.src;
   host.style.setProperty('--cm-stage-art','url('+JSON.stringify(art)+')')
  }
  const next=!!host&&!live&&!!host.querySelector(':scope > .cm-tv-hold,:scope > .player-cover,:scope > .cm-episode-mask');
  if(covered!==next){covered=next;activity()}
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
   leaving=true;location.replace(path+'?cmSala=1')
  }catch{}
 }
 function transition(next){
  if(!host||state===next||leaving||stopped)return;
  state=next;clearTimeout(watchdog);
  if(next==='playing')recordView();
  host.classList.toggle('cm-stage-loading',next==='loading');

  if(next==='loading'){
   // A timeout is not evidence of playback. Leave the cover and the Back action available.
   watchdog=setTimeout(()=>{if(state==='loading')host.classList.add('cm-stage-slow')},30000)
  }else host.classList.remove('cm-stage-slow');
  updateCover();activity()
 }
 function youtube(value){
  if(value===1)transition('playing');
  else if(value===3||value===-1||value===0)transition('loading');
  else if(value===2&&state==='playing')transition('paused')
 }
 function providerMessage(e,frame){
  if(!frame||e.source!==frame.contentWindow)return;
  let d=e.data;
  if(e.origin==='https://drive.google.com'&&drive()){
   if(d?.cmDrivePaused===false)transition('playing');
   else if(d?.cmDrivePaused===true&&state==='playing')transition('paused');
  }else if(e.origin==='https://ok.ru'||e.origin==='https://www.ok.ru'){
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
  stopNested();stopNested=()=>{};clearTimeout(sleep);clearTimeout(watchdog);
  if(art)host?.style.removeProperty('--cm-stage-art');
  art='';menuOpen=false;
  host?.classList.remove('cm-stage-loading','cm-stage-slow','cm-stage-manual');
  host=media=null;source='';state='idle';covered=false;until=0
 }
 function sync(){
  if(leaving||stopped)return;
  const p=find(live?'#tvTheater.tv-expanded':'.cm-tv-playing');
  const m=p?.querySelector(live?'#tvMedia > iframe,#tvMedia > video':':scope > iframe:not([data-toky-preview]),:scope > video');
  const src=m?.tagName==='IFRAME'?m.src:'';
  if(host!==p||media!==(m||null)||src!==source){
   reset();
   if(!p)return;
   host=p;media=m||null;source=src;
   transition('loading');
   if(media?.tagName==='VIDEO'&&!media.paused&&!media.seeking&&media.readyState>=3)transition('playing');
   if(src.startsWith(location.origin+'/central.html'))bindCentral(media);
   if(drive())media.contentWindow?.postMessage({cmQuiet:false},'https://drive.google.com');
   if(src&&!/^https:\/\/(?:www\.)?(?:youtube(?:-nocookie)?\.com|ok\.ru|drive\.google\.com)\//.test(src)&&!src.startsWith(location.origin+'/')){
    // Providers without a playback API need direct interaction. Retain both edge masks.
    host.classList.add('cm-stage-manual')
   }
  }
  if(!host)return;
  if(movie&&host.querySelector('.cm-next-episode[data-mode="error"]'))nextCopy();
  const open=!!menu();
  if(open!==menuOpen){
   menuOpen=open;activity();
   if(live){
    const list=channelList();
    if(list)focusChannel(list.querySelector('.active .tv-tune')||list.querySelector('.tv-tune'));
    else find('#tvChannels .cm-tv-remote-focus')?.classList.remove('cm-tv-remote-focus')
   }
  }
  updateCover();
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
    if(player?.getIframe?.()===frame)youtube(player.getPlayerState())
   }
  }catch{}
 }
 const poll=setInterval(sample,350);
 const observer=new MutationObserver(sync);
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','src','hidden']});
 window.addEventListener('message',message);
 for(const type of videoEvents)document.addEventListener(type,nativeEvent,true);
 for(const type of ['pointerdown','keydown','cinemate:mobileactivity'])document.addEventListener(type,activity,true);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)activity()});
 window.addEventListener('pagehide',()=>{stopped=true;clearInterval(poll);observer.disconnect();reset()});
 sync();

 function leave(){
  if(leaving)return true;
  leaving=true;
  root.classList.remove('tvReady','tvFailed');
  // Back through the local player states, keeping the catalog entry and scroll position.
  const ref=new URL(document.referrer||'/',location.origin);
  if(ref.origin===location.origin&&/^\/sala-tv(?:\.html)?\/?$/.test(ref.pathname)){
   history.back();
  }else location.replace('/sala-tv');
  return true;
 }
 window.addEventListener('popstate',()=>{if(leaving)history.back()});
 // Keep the remote inside the open live channel list, even over an iframe.
 function channelList(){return live&&find('.tv-sidebar.is-open #tvChannels')}
 function focusChannel(button){
  if(!button)return;
  const previous=find('#tvChannels .cm-tv-remote-focus');
  if(previous!==button)previous?.classList.remove('cm-tv-remote-focus');
  button.classList.add('cm-tv-remote-focus');
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function channelKey(k,repeat){
  if(!['up','down','ok'].includes(k))return false;
  const list=channelList();
  if(!list||find('dialog[open],#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])'))return false;
  const current=list.querySelector('.tv-tune:focus,.tv-tune.cm-tv-remote-focus')||list.querySelector('.active .tv-tune')||list.querySelector('.tv-tune');
  if(!current)return false;
  if(k==='ok'){
   if(!repeat)current.click();
  }else{
   const row=current.parentElement;
   const next=k==='up'?row.previousElementSibling:row.nextElementSibling;
   focusChannel(next?.querySelector('.tv-tune')||current)
  }
  activity();return true
 }
 function install(){
  if(installed||typeof window.cmAndroidTVBack!=='function')return;
  const key=window.cmAndroidTVKey;
  if(typeof key==='function')window.cmAndroidTVKey=function(k,action='down',repeat=false){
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
   const result=key.call(this,k,action,repeat);
   if(action==='down'){sync();activity()}
   return result
  };
  const back=window.cmAndroidTVBack;
  window.cmAndroidTVBack=()=>{
   if(find('dialog[open],.tv-sidebar.is-open,#centralGuide:not([hidden]),.cm-web-shield:not([hidden]),.cm-app-lock-shield:not([hidden])')){const result=back();activity();return result}
   if(movie&&state==='playing'&&!covered&&host?.classList.contains('cm-tv-asleep')){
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
   if(manual)manual.focus();
   root.classList.remove('tvFailed');
   clearInterval(timer);
   return;
  }
  if(!started&&(movie||series)){
   const go=find(movie?'.player-cover-play:enabled':'#playSeries:enabled');
   if(go&&go.getClientRects().length){started=true;go.click()}
  }
  if(Date.now()-startedAt>22000&&!root.classList.contains('tvFailed')){
   root.classList.add('tvFailed');
   if(!installed)window.cmAndroidTVBack=leave;
  }
 }
 const timer=setInterval(check,80);
 window.addEventListener('pagehide',()=>clearInterval(timer));
 window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('/sala-tv')});
})();
