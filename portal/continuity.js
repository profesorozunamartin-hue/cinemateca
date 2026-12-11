'use strict';
(()=>{
 if(window.CineMATEContinuity)return;
 const states=new WeakMap(),full=new WeakMap();
 let serial=0,styleAdded=false;
 const videoId=id=>/^[\w-]{11}$/.test(id||'');
 const create=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 function css(){if(styleAdded)return;styleAdded=true;const style=create('style');style.textContent="      .cinema .cm-continuity-screen{position:relative;isolation:isolate;container-type:inline-size}\n      .cinema .cm-continuity-screen.cm-pilot-expanded{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;background:#000;box-sizing:border-box;padding-bottom:42px}\n      .cinema .cm-continuity-screen.cm-pilot-theater{position:fixed!important;inset:0!important;z-index:2147483646!important;width:100vw!important;height:100vh!important;height:100dvh!important}\n      html.cm-continuity-theater-open{overflow:hidden!important}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-pilot-exit{position:absolute;right:16px;bottom:2px;z-index:12;min-height:38px;padding:5px 12px;border:0;border-radius:5px;background:transparent;color:#fff;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}\n      .cinema .cm-continuity-screen.cm-pilot-expanded iframe{height:100%!important;width:100%!important}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(100px,16%,170px)}\n      .cinema .cm-next-episode{position:absolute;z-index:4;right:clamp(12px,3%,42px);bottom:clamp(60px,18%,130px);box-sizing:border-box;display:flex;align-items:center;gap:17px;width:min(720px,calc(100% - 32px));margin:0;padding:20px 22px;background:rgba(8,12,17,.38);border:0;border-radius:9px;color:#fff;text-shadow:0 1px 3px #000,0 0 9px #000;animation:cm-next-in .25s ease-out;pointer-events:none}\n      .cinema .cm-next-mate{width:64px;height:72px;object-fit:contain;flex:none;opacity:1;filter:drop-shadow(0 2px 4px #0008)}\n      .cinema .cm-next-info{flex:1;min-width:0}\n      .cinema .cm-next-top{display:flex;align-items:center;gap:12px;margin-bottom:7px;flex-wrap:wrap}\n      .cinema .cm-next-label{font-size:clamp(14px,2.1cqw,19px);font-weight:600;letter-spacing:.065em;text-transform:uppercase;color:#fff}\n      .cinema .cm-next-time{font-size:clamp(14px,2.1cqw,19px);font-variant-numeric:tabular-nums;color:#fff}\n      .cinema .cm-next-title{font-size:clamp(19px,3.1cqw,27px);line-height:1.27;font-weight:600;color:#fff;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}\n      .cinema .cm-next-actions{display:flex;gap:5px;align-items:center;flex:none}\n      .cinema .cm-next-actions button{pointer-events:auto;min-height:46px;box-sizing:border-box;border:0;border-radius:4px;background:transparent;color:#fff;font:600 clamp(15px,2.4cqw,21px)/1.2 system-ui,sans-serif;cursor:pointer;padding:8px 7px;text-shadow:0 1px 3px #000,0 0 8px #000}\n      .cinema .cm-next-actions button:hover{color:#e6c77d}\n      .cinema .cm-next-actions .cm-next-dismiss{font-size:32px;font-weight:400;padding:5px 9px}\n      .cinema .cm-next-actions button:focus-visible,.cinema .cm-pilot-tools button:focus-visible{outline:2px solid #e6c77d;outline-offset:2px}\n      .cinema .cm-pilot-tools{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:0;color:#aab3c0;font-size:12px}\n      .cinema .cm-pilot-tools button{background:transparent;color:#aab3c0;padding:7px 3px;border:0;cursor:pointer;font-size:12px}\n      .cinema .cm-pilot-tools button:disabled{opacity:.4;cursor:default}\n      .cinema .cm-pilot-tools span[hidden]{display:none!important}\n      @keyframes cm-next-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}\n      @container (max-width:650px){.cinema .cm-next-episode{width:calc(100% - 24px);right:12px;bottom:clamp(48px,16%,90px);padding:11px 12px;gap:9px;flex-wrap:wrap}.cinema .cm-next-mate{width:42px;height:48px}.cinema .cm-next-info{flex:1 1 calc(100% - 54px)}.cinema .cm-next-title{font-size:clamp(16px,3.7cqw,21px)}.cinema .cm-next-actions{margin-left:auto}.cinema .cm-next-actions button{min-height:36px;padding:4px 7px;font-size:15px}.cinema .cm-next-actions .cm-next-dismiss{font-size:27px}.cinema .cm-next-label,.cinema .cm-next-time{font-size:12px}}\n      @container (max-width:380px){.cinema .cm-next-episode{padding:8px 9px;gap:6px;bottom:42px}.cinema .cm-next-mate{width:34px;height:39px}.cinema .cm-next-info{flex-basis:calc(100% - 44px)}.cinema .cm-next-title{font-size:15px}.cinema .cm-next-top{gap:7px;margin-bottom:3px}}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(94px,16%,170px)}\n      @media(prefers-reduced-motion:reduce){.cinema .cm-next-episode{animation:none}}\n";document.head.append(style);}
 function nativeFull(){return document.fullscreenElement||document.webkitFullscreenElement||null}
 function expanded(screen){return nativeFull()===screen||screen.classList.contains('cm-pilot-theater')}
 function fullSync(screen){
  const f=full.get(screen);if(!f)return;
  const on=expanded(screen);screen.classList.toggle('cm-pilot-expanded',on);
  f.button.textContent=on?'Salir de pantalla completa':'⛶ Pantalla completa';f.button.setAttribute('aria-pressed',String(on));
  if(on&&!screen.contains(f.exit))screen.append(f.exit);if(!on)f.exit.remove();
 }
 function theater(screen,on){screen.classList.toggle('cm-pilot-theater',on);document.documentElement.classList.toggle('cm-continuity-theater-open',on);fullSync(screen)}
 async function toggleFull(screen){
  if(expanded(screen)){
   if(screen.classList.contains('cm-pilot-theater')){theater(screen,false);return}
   try{await (document.exitFullscreen||document.webkitExitFullscreen)?.call(document)}catch(_){}
   fullSync(screen);return;
  }
  try{const fn=screen.requestFullscreen||screen.webkitRequestFullscreen;if(!fn)throw Error();await fn.call(screen);fullSync(screen)}catch(_){theater(screen,true)}
 }
 function ensureFull(screen,tools){
  css();screen.classList.add('cm-continuity-screen');
  let f=full.get(screen);
  if(!f){
   const button=create('button','cm-pilot-fullscreen','⛶ Pantalla completa'),exit=create('button','cm-pilot-exit','⛶ Salir de pantalla completa');
   button.type=exit.type='button';button.onclick=exit.onclick=()=>toggleFull(screen);
   const sync=()=>fullSync(screen),escape=e=>{if(e.key==='Escape'&&screen.classList.contains('cm-pilot-theater'))theater(screen,false)};
   document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);document.addEventListener('keydown',escape);
   f={button,exit,sync,escape};full.set(screen,f);
  }
  tools.append(f.button);fullSync(screen);
 }
 function closeFull(screen){
  const f=full.get(screen);if(!f)return;
  if(screen.classList.contains('cm-pilot-theater'))theater(screen,false);
  if(nativeFull()===screen){try{Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen)?.call(document)).catch(()=>{})}catch(_){}}
  document.removeEventListener('fullscreenchange',f.sync);document.removeEventListener('webkitfullscreenchange',f.sync);document.removeEventListener('keydown',f.escape);
  f.exit.remove();f.button.remove();full.delete(screen);screen.classList.remove('cm-pilot-expanded','cm-continuity-screen');
 }
 function reset(screen,keepFullscreen=false){
  const old=states.get(screen);if(old){old.stop();states.delete(screen)}
  if(!keepFullscreen)closeFull(screen);
 }
 function prepare(media){
  if(media.tagName==='VIDEO')return true;
  if(media.tagName!=='IFRAME')return false;
  try{const u=new URL(media.src);if(!['www.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)||!/^\/embed\/[\w-]{11}$/.test(u.pathname))return false;
   u.searchParams.set('enablejsapi','1');u.searchParams.set('origin',location.origin);u.searchParams.set('playsinline','1');u.searchParams.set('fs','0');media.src=u.href;
   media.id='cm-continuity-'+(++serial);media.allowFullscreen=false;media.allow=(media.allow||'autoplay; encrypted-media; picture-in-picture').replace(/;?\s*fullscreen(?:\s+[^;]+)?/g,'')+"; fullscreen 'none'";return true;
  }catch(_){return false}
 }
 let loading=false;
 function loadYT(){if(window.YT?.Player||loading)return;loading=true;if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const script=create('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>{loading=false;script.remove()};document.head.append(script)}}
 function attach(screen,media,options){
  reset(screen,true);css();
  let alive=true,ended=false,dismissed=false,panel=null,status=null,chosen=null,poll=null,wait=null,yt=null,observer=null;
  let auto=true;try{auto=localStorage.getItem('cm-next-episode')!=='off'}catch(_){}
  const tools=create('div','cm-pilot-tools'),autoButton=create('button','',''),manual=create('button','','Siguiente ›');
  autoButton.type=manual.type='button';
  function syncAuto(){autoButton.textContent='Auto: '+(auto?'sí':'no');autoButton.setAttribute('aria-pressed',String(auto))}
  syncAuto();tools.append(autoButton);ensureFull(screen,tools);tools.append(manual);
  if(options.controls)options.controls.append(tools);else screen.after(tools);
  function candidate(){if(!chosen)chosen=options.next?.()||null;return chosen}
  function hide(){panel?.remove();panel=null;status=null}
  function go(){const n=candidate();if(alive&&n){ended=true;hide();options.onNext(n)}}
  function updateManual(){manual.disabled=!candidate()}
  function show(mode,seconds){
   const n=candidate();if(dismissed||(!n&&(mode==='preview'||!options.orderedQueue))){hide();return;}
   const msg=mode==='preview'?'En '+Math.max(1,seconds)+' s':mode==='error'?'Elegí cómo continuar.':n?'Listo para reproducir':'';
   if(panel?.dataset.mode===mode){if(status&&status.textContent!==msg)status.textContent=msg;return}
   hide();panel=create('section','cm-next-episode');panel.dataset.mode=mode;panel.setAttribute('aria-label','A continuación');
   const mate=create('img','cm-next-mate');mate.src='/mate-transparent-icon.webp';mate.alt='';
   const info=create('div','cm-next-info'),top=create('div','cm-next-top'),label=create('div','cm-next-label',mode==='error'?'Contenido no disponible':n?'A continuación':'Fin del programa');
   status=create('span','cm-next-time',msg);top.append(label,status);
   const heading=n?.title||(mode==='error'?'No se pudo reproducir':'Llegaste al último episodio');const title=create('div','cm-next-title',heading);title.title=heading;info.append(top,title);
   const actions=create('div','cm-next-actions'),play=create('button','cm-next-play','▶ Reproducir'),close=create('button','cm-next-dismiss','×');
   play.type=close.type='button';play.onclick=go;close.onclick=()=>{dismissed=true;hide()};close.setAttribute('aria-label','Cerrar y cancelar la reproducción automática');
   if(n)actions.append(play);if((mode==='error'||!n)&&options.onRetry){const retry=create('button','cm-next-secondary','Reintentar');retry.type='button';retry.onclick=()=>options.onRetry();actions.append(retry)}actions.append(close);panel.append(mate,info,actions);screen.append(panel);
  }
  function finish(failed=false){
   if(!alive||ended)return;ended=true;clearInterval(poll);clearTimeout(wait);
   if(!failed&&auto&&!dismissed&&!document.hidden&&candidate()){go();return}
   if(!dismissed)show(failed?'error':'ended',0);
  }
  function tick(target){
   if(!alive||ended||!media.isConnected)return;
   try{
    const state=media.tagName==='VIDEO'?(media.ended?0:media.paused?2:1):target.getPlayerState();
    if(state===0){finish();return}
    const duration=media.tagName==='VIDEO'?media.duration:target.getDuration(),time=media.tagName==='VIDEO'?media.currentTime:target.getCurrentTime(),remaining=Number(duration)-Number(time);
    if(Number.isFinite(duration)&&duration>0&&remaining>0&&remaining<=20&&[1,2,3].includes(state)&&auto&&!dismissed)show('preview',Math.ceil(remaining));
    else if([1,2,3].includes(state))hide();
   }catch(_){}
  }
  autoButton.onclick=()=>{auto=!auto;try{localStorage.setItem('cm-next-episode',auto?'on':'off')}catch(_){}syncAuto();if(!auto&&!ended)hide();else if(!ended)tick(yt||media)};
  manual.onclick=go;updateManual();
  const time=()=>tick(media),end=()=>finish(),error=()=>finish(true);
  function stop(){alive=false;clearInterval(poll);clearTimeout(wait);observer?.disconnect();hide();tools.remove();media.removeEventListener('timeupdate',time);media.removeEventListener('ended',end);media.removeEventListener('error',error)}
  states.set(screen,{stop});
  observer=new MutationObserver(()=>{if(!media.isConnected&&states.get(screen)?.stop===stop)reset(screen)});observer.observe(screen,{childList:true});
  if(media.tagName==='VIDEO'){
   media.addEventListener('timeupdate',time);media.addEventListener('ended',end);media.addEventListener('error',error);
  }else{
   loadYT();const started=Date.now();
   function connect(){
    if(!alive||!media.isConnected)return;
    if(!window.YT?.Player){if(Date.now()-started<15000)wait=setTimeout(connect,250);return}
    try{yt=new window.YT.Player(media.id,{events:{onReady:e=>{if(!alive)return;poll=setInterval(()=>tick(e.target),500);if(options.playOnReady){try{e.target.playVideo()}catch(_){}}},onStateChange:e=>{if(!alive)return;if(e.data===0)finish();else tick(e.target)},onError:()=>finish(true)}})}catch(_){}
   }connect();
  }
  fullSync(screen);
 }
 function resolveList(screen,frame,playlist,index,onResolved,onUnavailable){
  loadYT();let live=true,player=null,timer=null,wait=null,observer=null;
  const start=Date.now(),stop=()=>{live=false;clearInterval(timer);clearTimeout(wait);observer?.disconnect()};
  function fallback(){if(!live)return;stop();onUnavailable?.();try{if(player){player.playVideoAt(index);return}}catch(_){}if(frame.isConnected){const u=new URL(frame.src);u.searchParams.set('autoplay','1');frame.src=u.href}}
  function check(target){if(!live||!frame.isConnected)return;try{const values=target.getPlaylist();if(Array.isArray(values)&&values.length&&videoId(values[index])){stop();onResolved(values)}}catch(_){}}
  observer=new MutationObserver(()=>{if(!frame.isConnected)stop()});observer.observe(screen,{childList:true});
  function connect(){
   if(!live||!frame.isConnected)return;
   if(!window.YT?.Player){if(Date.now()-start<10000)wait=setTimeout(connect,250);else fallback();return}
   try{player=new window.YT.Player(frame.id,{events:{onReady:e=>{if(!live)return;check(e.target);if(!live)return;try{e.target.cuePlaylist({listType:'playlist',list:playlist,index})}catch(_){}timer=setInterval(()=>check(e.target),300)},onStateChange:e=>check(e.target),onError:()=>fallback()}});wait=setTimeout(fallback,7000)}catch(_){fallback()}
  }connect();return stop;
 }
 function prepareList(frame){const u=new URL(frame.src);u.searchParams.set('enablejsapi','1');u.searchParams.set('origin',location.origin);u.searchParams.set('autoplay','0');frame.src=u.href;frame.id='cm-continuity-list-'+(++serial)}
 function attachUntracked(screen,options){
  reset(screen,true);css();
  const tools=create('div','cm-pilot-tools'),status=create('span','',''),manual=create('button','','Siguiente ›');
  status.setAttribute('role','status');status.hidden=true;manual.type='button';manual.disabled=!options.next?.();manual.onclick=()=>{const n=options.next?.();if(n)options.onNext(n)};
  tools.append(status);ensureFull(screen,tools);tools.append(manual);
  if(options.controls)options.controls.append(tools);else screen.after(tools);
  states.set(screen,{stop:()=>tools.remove()});
  return message=>{status.textContent=message;status.hidden=!message};
 }
 window.CineMATEContinuity={prepare,attach,reset,expanded,resolveList,prepareList,attachUntracked};
})();


/* Keep the original player and controls; only lock the viewing viewport. */
(function(){
 'use strict';
 if(window.CineMATEFixedViewport)return;
 window.CineMATEFixedViewport=true;
 const style=document.createElement('style');
 style.textContent=`
 html.cm-view-lock,html.cm-view-lock body{overflow:hidden!important;overscroll-behavior:none!important}
 .cinema #player.cm-view-panel{position:fixed!important;inset:0!important;z-index:2147483000!important;width:100%!important;max-width:none!important;height:100vh!important;height:100dvh!important;max-height:none!important;margin:0!important;box-sizing:border-box!important;border:0!important;border-radius:0!important;padding:0!important;display:flex!important;flex-direction:column;overflow:hidden;background:#000!important}
 .cinema #player.cm-view-panel[hidden]{display:none!important}
 .cinema #player.cm-view-panel>.head{flex:0 0 auto;margin:0!important;padding:8px max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left));background:#191c22;gap:8px;min-width:0}
 .cinema #player.cm-view-panel>.head h2{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:clamp(15px,2vw,22px)}
 .cinema #player.cm-view-panel>#screen{flex:1 1 0;min-height:0!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important;margin:0!important;border-radius:0!important;background:#000!important}
 .cinema #player.cm-view-panel>:not(.head):not(#screen){display:none!important}
 .cinema .collection-screen.cm-view-collection:not([hidden]):not(.cm-pilot-expanded){position:fixed!important;inset:var(--cm-view-top,52px) 0 0!important;z-index:2147483000!important;width:100%!important;height:auto!important;max-height:none!important;max-width:none!important;aspect-ratio:auto!important;margin:0!important;border-radius:0!important;background:#000!important}
 .cinema .cm-view-panel #screen:not(.cm-pilot-expanded)>iframe,.cinema .cm-view-panel #screen:not(.cm-pilot-expanded)>video,.cinema .cm-view-collection:not(.cm-pilot-expanded)>iframe,.cinema .cm-view-collection:not(.cm-pilot-expanded)>video{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;display:block;object-fit:contain;border:0}
 .cinema .cm-view-collection-tools{position:fixed!important;top:0;left:0;right:0;z-index:2147483001!important;min-height:48px;box-sizing:border-box;padding:4px 12px!important;background:#191c22;display:flex!important;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:8px}
 .cinema .cm-view-collection-tools .cm-view-back{min-height:38px;background:transparent;color:#eee;border:1px solid #454b57;border-radius:30px;padding:6px 12px;cursor:pointer}
 .cinema #player.cm-view-panel #screen.cm-pilot-theater,.cinema .collection-screen.cm-view-collection.cm-pilot-theater{z-index:2147483646!important;inset:0!important;height:100dvh!important}
 `;
 document.head.append(style);
 let active=null,panel=null,tools=null,back=null,ownTools=false,resize=null,queued=false;
 const root=document.documentElement;
 function clean(){
  resize?.disconnect();resize=null;back?.remove();back=null;
  if(tools){tools.classList.remove('cm-view-collection-tools');if(ownTools)tools.remove()}
  tools=null;ownTools=false;
  active?.classList.remove('cm-view-collection');panel?.classList.remove('cm-view-panel');
  active=null;panel=null;root.classList.remove('cm-view-lock');root.style.removeProperty('--cm-view-top');
 }
 function collectionTools(screen){
  let t=screen.nextElementSibling;
  if(!t?.classList.contains('cm-pilot-tools'))t=null;
  if(t===tools&&tools?.isConnected)return;
  if(tools){resize?.disconnect();back?.remove();tools.classList.remove('cm-view-collection-tools');if(ownTools)tools.remove()}
  ownTools=!t;
  if(!t){t=document.createElement('div');t.className='cm-pilot-tools';screen.after(t)}
  tools=t;t.classList.add('cm-view-collection-tools');
  back=document.createElement('button');back.type='button';back.className='cm-view-back';back.textContent='Volver';back.onclick=()=>{window.CineMATEContinuity?.reset(screen);screen.replaceChildren();screen.hidden=true;clean()};
  t.prepend(back);
  const measure=()=>{if(tools===t)root.style.setProperty('--cm-view-top',Math.ceil(t.getBoundingClientRect().height)+'px')};
  measure();if(window.ResizeObserver){resize=new ResizeObserver(measure);resize.observe(t)}
 }
 function sync(){
  queued=false;
  const candidates=[...document.querySelectorAll('body.cinema #player:not([hidden]) #screen,body.cinema .collection-screen:not([hidden])')];
  const screen=candidates.find(s=>!s.hidden&&s.querySelector(':scope > iframe,:scope > video')&&!s.closest('[hidden]'));
  if(!screen){if(active)clean();return}
  if(active!==screen){clean();active=screen;panel=screen.closest('#player');root.classList.add('cm-view-lock');if(panel)panel.classList.add('cm-view-panel');else screen.classList.add('cm-view-collection')}
  if(!panel)collectionTools(screen);
 }
 function schedule(){if(!queued){queued=true;queueMicrotask(sync)}}
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active&&!document.fullscreenElement&&!active.classList.contains('cm-pilot-theater')&&!e.defaultPrevented){if(panel)panel.querySelector('#close')?.click();else back?.click()}});
 schedule();
})();


/* CineMATE VOD: independent, non-interactive, four-second brand panel.
   Provider frames retain their native controls; TV is never targeted. */
(function(){
 'use strict';
 if(window.CineMATEVodBrand||!document.body.classList.contains('cinema')||document.body.classList.contains('cm-tv'))return;
 window.CineMATEVodBrand=true;
 const style=document.createElement('style');
 style.textContent=String.raw`
 .cinema .cm-vod-brand{position:absolute;right:2%;bottom:6px;z-index:3;box-sizing:border-box;max-width:76%;height:clamp(32px,4vw,48px);display:flex;align-items:center;gap:clamp(6px,1vw,16px);padding:3px clamp(8px,1.1vw,18px);border:1px solid #d8ad52;border-radius:9px;background:linear-gradient(115deg,#10171e,#0a2535 58%,#10171e);color:#f7f3eb;box-shadow:inset 0 1px 8px #82a5b426;white-space:nowrap;overflow:hidden;pointer-events:none!important;user-select:none;opacity:0;visibility:hidden;transform:translateY(9px);transition:opacity .18s,transform .18s,visibility 0s linear .18s}
 .cinema .cm-vod-brand.is-visible{opacity:1;visibility:visible;transform:none;transition-delay:0s}
 .cinema .cm-vod-brand img{height:100%;width:auto;max-width:36px;object-fit:contain;flex:none}
 .cinema .cm-vod-brand-name{font:700 clamp(16px,2.1vw,30px)/1 Georgia,serif;flex:none}
 .cinema .cm-vod-brand-name b{color:#e2bb75}
 .cinema .cm-vod-brand-divider{height:70%;width:1px;background:#d8ad52;flex:none}
 .cinema .cm-vod-brand-message{font:italic 600 clamp(11px,1.45vw,21px)/1.1 Georgia,serif;overflow:hidden;text-overflow:ellipsis}
 .cinema .cm-vod-brand:not([data-provider="youtube"]){bottom:68px}
 .cinema .cm-pilot-expanded>.cm-vod-brand{bottom:48px}
 .cinema .cm-pilot-expanded>.cm-vod-brand:not([data-provider="youtube"]){bottom:110px}
 .cinema :has(>.player-cover:not(.player-cover-fading),>.cm-episode-mask:not(.cm-episode-mask-leaving))>.cm-vod-brand{visibility:hidden;opacity:0}
 @media(max-width:700px),(pointer:coarse){.cinema .cm-vod-brand{height:34px;right:8px;bottom:84px;max-width:calc(100% - 16px);gap:7px}.cinema .cm-pilot-expanded>.cm-vod-brand{bottom:126px}.cinema .cm-vod-brand-name{font-size:18px}.cinema .cm-vod-brand-message{font-size:13px}}
 @media(prefers-reduced-motion:reduce){.cinema .cm-vod-brand{transition:none;transform:none}}
 `;
 document.head.append(style);
 const selector='#player:not([hidden]) #screen,.collection-screen:not([hidden])';
 let screen=null,media=null,banner=null,timer=0,queued=false;
 function hide(){clearTimeout(timer);timer=0;banner?.classList.remove('is-visible')}
 function show(){
  if(!screen?.isConnected||!media?.isConnected||!banner?.isConnected||screen.closest('[hidden]')||document.hidden)return;
  if(screen.querySelector(':scope > .player-cover:not(.player-cover-fading),:scope > .cm-episode-mask:not(.cm-episode-mask-leaving)'))return;
  banner.classList.add('is-visible');clearTimeout(timer);timer=setTimeout(hide,5000);
 }
 function detach(){hide();media?.removeEventListener('pointerenter',show);screen?.removeEventListener('pointerenter',show);banner?.remove();screen=media=banner=null}
 function provider(m){try{return m.tagName==='IFRAME'&&['www.youtube.com','www.youtube-nocookie.com','youtube.com'].includes(new URL(m.src).hostname)?'youtube':'other'}catch(_){return 'other'}}
 function sync(){
  queued=false;
  const next=[...document.querySelectorAll(selector)].find(s=>!s.closest('[hidden]')&&s.querySelector(':scope > iframe,:scope > video'));
  const item=next?.querySelector(':scope > iframe,:scope > video');
  if(next===screen&&item===media&&banner?.isConnected)return;
  detach();if(!next||!item)return;
  screen=next;media=item;
  banner=document.createElement('div');banner.className='cm-vod-brand';banner.dataset.provider=provider(media);banner.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.src='/mate-transparent-icon.webp';img.alt='';img.draggable=false;
  const name=document.createElement('span');name.className='cm-vod-brand-name';name.append('Cine');const gold=document.createElement('b');gold.textContent='MATE';name.append(gold);
  const divider=document.createElement('span');divider.className='cm-vod-brand-divider';
  const message=document.createElement('span');message.className='cm-vod-brand-message';message.textContent='Seguí disfrutando de CineMATE';
  banner.append(img,name,divider,message);screen.append(banner);
  screen.addEventListener('pointerenter',show,{passive:true});media.addEventListener('pointerenter',show,{passive:true});
 }
 function schedule(){if(!queued){queued=true;queueMicrotask(sync)}}
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','src']});
 document.addEventListener('pointermove',e=>{if(screen&&e.pointerType==='mouse')show()},{passive:true});
 document.addEventListener('pointerdown',()=>{if(screen)show()},{passive:true});
 window.addEventListener('blur',()=>setTimeout(()=>{if(media?.tagName==='IFRAME'&&document.activeElement===media&&!document.hidden)show()},0));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});
 document.addEventListener('fullscreenchange',hide);
 schedule();
})();
