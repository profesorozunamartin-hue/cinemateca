'use strict';
(()=>{
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const splash=document.getElementById('cmSectionSplash');
 let timer=0,closed=false;
 function hide(){
  if(!splash||closed)return;
  closed=true;clearTimeout(timer);
  splash.classList.add('startup-leaving');
  if(reduced())splash.hidden=true;
  else setTimeout(()=>{splash.hidden=true},280);
 }
 if(splash)timer=setTimeout(hide,18000);
 function node(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n}
 const active=new WeakMap();
 function playback(screen,frame,title,poster){
  active.get(screen)?.();
  const cover=node('div','player-cover cm-episode-mask');
  if(poster){const art=node('img','player-cover-art');art.src=poster;art.alt='';art.onerror=()=>art.remove();cover.append(art)}
  const mate=node('img','player-cover-mate');mate.src='/mate-transparent-icon.webp';mate.alt='';
  const brand=node('div','player-cover-brand','CineMATE'),loading=node('div','player-cover-loading','Cargando'),dots=node('span','player-cover-loading-dots');
  for(let i=0;i<3;i++)dots.append(node('span','player-cover-loading-dot','.'));
  loading.append(dots);loading.setAttribute('role','status');
  const info=node('div','player-cover-details');info.append(node('h3','',title));
  cover.append(mate,brand,loading,info);
  let done=false,timeout,watcher=null;
  const release=()=>{if(done)return;done=true;clearTimeout(timeout);watcher?.disconnect();frame.removeEventListener('load',release);frame.removeEventListener('error',release);if(active.get(screen)===release)active.delete(screen);cover.classList.add('cm-episode-mask-leaving');if(reduced())cover.remove();else setTimeout(()=>cover.remove(),280)};
  active.set(screen,release);

  screen.classList.add('cm-masked-screen');screen.replaceChildren(frame,cover);
  if(window.CineMATEContinuity?.sectionPlayback?.(screen,frame,release))return release;
  frame.addEventListener('load',release,{once:true});frame.addEventListener('error',release,{once:true});
  watcher=new MutationObserver(()=>{if(!frame.isConnected)release()});watcher.observe(screen,{childList:true});if(!done)timeout=setTimeout(release,6000);
  return release;
 }
 window.CineMATEMask={hide,playback};
})();
