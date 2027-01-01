'use strict';
(()=>{
 if(window.CineMATEContinuity)return;
 const states=new WeakMap(),full=new WeakMap(),nativePlayers=new WeakMap();
 let serial=0,styleAdded=false;
 const videoId=id=>/^[\w-]{11}$/.test(id||'');
 const create=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
 function css(){if(styleAdded)return;styleAdded=true;const style=create('style');style.textContent="      .cinema .cm-continuity-screen{position:relative;isolation:isolate;container-type:inline-size}\n      .cinema .cm-continuity-screen.cm-pilot-expanded{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;background:#000;box-sizing:border-box;padding-bottom:42px}\n      .cinema .cm-continuity-screen.cm-pilot-theater{position:fixed!important;inset:0!important;z-index:2147483646!important;width:100vw!important;height:100vh!important;height:100dvh!important}\n      html.cm-continuity-theater-open{overflow:hidden!important}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-pilot-exit{position:absolute;right:16px;bottom:2px;z-index:12;min-height:38px;padding:5px 12px;border:0;border-radius:5px;background:transparent;color:#fff;font:600 14px/1.2 system-ui,sans-serif;cursor:pointer}\n      .cinema .cm-continuity-screen.cm-pilot-expanded iframe{height:100%!important;width:100%!important}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(100px,16%,170px)}\n      .cinema .cm-next-episode{position:absolute;z-index:4;right:clamp(12px,3%,42px);bottom:clamp(60px,18%,130px);box-sizing:border-box;display:flex;align-items:center;gap:17px;width:min(720px,calc(100% - 32px));margin:0;padding:20px 22px;background:rgba(8,12,17,.38);border:0;border-radius:9px;color:#fff;text-shadow:0 1px 3px #000,0 0 9px #000;animation:cm-next-in .25s ease-out;pointer-events:none}\n      .cinema .cm-next-mate{width:64px;height:72px;object-fit:contain;flex:none;opacity:1;filter:drop-shadow(0 2px 4px #0008)}\n      .cinema .cm-next-info{flex:1;min-width:0}\n      .cinema .cm-next-top{display:flex;align-items:center;gap:12px;margin-bottom:7px;flex-wrap:wrap}\n      .cinema .cm-next-label{font-size:clamp(14px,2.1cqw,19px);font-weight:600;letter-spacing:.065em;text-transform:uppercase;color:#fff}\n      .cinema .cm-next-time{font-size:clamp(14px,2.1cqw,19px);font-variant-numeric:tabular-nums;color:#fff}\n      .cinema .cm-next-title{font-size:clamp(19px,3.1cqw,27px);line-height:1.27;font-weight:600;color:#fff;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}\n      .cinema .cm-next-actions{display:flex;gap:5px;align-items:center;flex:none}\n      .cinema .cm-next-actions button{pointer-events:auto;min-height:46px;box-sizing:border-box;border:0;border-radius:4px;background:transparent;color:#fff;font:600 clamp(15px,2.4cqw,21px)/1.2 system-ui,sans-serif;cursor:pointer;padding:8px 7px;text-shadow:0 1px 3px #000,0 0 8px #000}\n      .cinema .cm-next-actions button:hover{color:#e6c77d}\n      .cinema .cm-next-actions .cm-next-dismiss{font-size:32px;font-weight:400;padding:5px 9px}\n      .cinema .cm-next-actions button:focus-visible,.cinema .cm-pilot-tools button:focus-visible{outline:2px solid #e6c77d;outline-offset:2px}\n      .cinema .cm-pilot-tools{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:0;color:#aab3c0;font-size:12px}\n      .cinema .cm-pilot-tools button{background:transparent;color:#aab3c0;padding:7px 3px;border:0;cursor:pointer;font-size:12px}\n      .cinema .cm-pilot-tools button:disabled{opacity:.4;cursor:default}\n      .cinema .cm-pilot-tools span[hidden]{display:none!important}\n      @keyframes cm-next-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}\n      @container (max-width:650px){.cinema .cm-next-episode{width:calc(100% - 24px);right:12px;bottom:clamp(48px,16%,90px);padding:11px 12px;gap:9px;flex-wrap:wrap}.cinema .cm-next-mate{width:42px;height:48px}.cinema .cm-next-info{flex:1 1 calc(100% - 54px)}.cinema .cm-next-title{font-size:clamp(16px,3.7cqw,21px)}.cinema .cm-next-actions{margin-left:auto}.cinema .cm-next-actions button{min-height:36px;padding:4px 7px;font-size:15px}.cinema .cm-next-actions .cm-next-dismiss{font-size:27px}.cinema .cm-next-label,.cinema .cm-next-time{font-size:12px}}\n      @container (max-width:380px){.cinema .cm-next-episode{padding:8px 9px;gap:6px;bottom:42px}.cinema .cm-next-mate{width:34px;height:39px}.cinema .cm-next-info{flex-basis:calc(100% - 44px)}.cinema .cm-next-title{font-size:15px}.cinema .cm-next-top{gap:7px;margin-bottom:3px}}\n      .cinema .cm-continuity-screen.cm-pilot-expanded .cm-next-episode{bottom:clamp(94px,16%,170px)}\n      @media(prefers-reduced-motion:reduce){.cinema .cm-next-episode{animation:none}}\n";document.head.append(style);}
 // Mobile browser only: include home-screen launches, exclude the native Android WebView and TV.
 function isPhoneBrowser(ua,standalone){return !/(?:;\s*wv\b|\bWebView\b|Version\/4\.0|Android TV|GoogleTV|SmartTV|CineMATE)/i.test(ua)&&(/Android/i.test(ua)&&/Mobile/i.test(ua)||/iPhone|iPod/i.test(ua)&&(standalone||/Safari|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)))}
 const nativeMobile=/\bCineMATE-Mobile\//.test(navigator.userAgent||'');
 const phoneBrowser=nativeMobile||isPhoneBrowser(navigator.userAgent||'',navigator.standalone===true||matchMedia('(display-mode: standalone)').matches);
 if(nativeMobile)document.documentElement.classList.add('cm-native-mobile');
 const webVod=phoneBrowser&&!nativeMobile&&!document.body.classList.contains('cm-tv');
 // Device-local progress. The existing login identifies the active profile; never send minutes to the API.
 const progressScope='cm-progress-profile-v1';
 function progressStore(){
  try{
   const profile=localStorage.getItem(progressScope);
   if(!profile)return null;
   const key='cm-progress-v1:'+profile;
   const rows=JSON.parse(localStorage.getItem(key)||'[]');
   return {key,rows:Array.isArray(rows)?rows.filter(x=>x&&typeof x.key==='string'):[]};
  }catch(_){return null}
 }
 const progress={
  get(key){const row=progressStore()?.rows.find(x=>x.key===key);return row&&Number.isFinite(row.time)&&row.time>=0?row:null},
  put(key,time,episode=null){
   if(!key||!Number.isFinite(time)||time<0)return;
   const data=progressStore();if(!data)return;
   try{const rows=data.rows.filter(x=>x.key!==key);rows.push({key,time:Math.floor(time),episode});localStorage.setItem(data.key,JSON.stringify(rows.slice(-250)))}catch(_){}
  },
  remove(key){const data=progressStore();if(data)try{localStorage.setItem(data.key,JSON.stringify(data.rows.filter(x=>x.key!==key)))}catch(_){}},
  scope(){try{return localStorage.getItem(progressScope)}catch(_){return null}}
 };
 if(!nativeMobile)window.CineMATEProgress=progress;
 if(webVod)document.documentElement.classList.add('cm-phone-vod');
 let webPlayback=null;
 // Fullscreen and rotation can finish in different frames on Android.
 // Size the VOD surface to the visible viewport, including the rotated fallback.
 function phoneBounds(){
  const vv=window.visualViewport;
  const zoomed=vv&&Math.abs(vv.scale-1)>.02;
  const width=Math.floor(Math.min(window.innerWidth,!zoomed&&vv?.width||window.innerWidth));
  const height=Math.floor(Math.min(window.innerHeight,!zoomed&&vv?.height||window.innerHeight));
  if(width>0&&height>0){
   const style=document.documentElement.style;
   style.setProperty('--cm-phone-w',width+'px');
   style.setProperty('--cm-phone-h',height+'px');
  }
 }
 if(webVod){
  let frame=0,settle=0;
  function measure(){
   if(!frame)frame=requestAnimationFrame(()=>{frame=0;phoneBounds()});
   clearTimeout(settle);settle=setTimeout(phoneBounds,350);
  }
  phoneBounds();
  for(const name of ['resize','orientationchange','pageshow'])window.addEventListener(name,measure,{passive:true});
  for(const name of ['fullscreenchange','webkitfullscreenchange','cinemate:viewportchange'])document.addEventListener(name,measure);
  window.visualViewport?.addEventListener('resize',measure,{passive:true});
 }
 let mobileScreen=null,mobileHint=null,mobileReveal=null,orientationOwner=null,orientationPending=null;
 function removeMobileDock(){mobileReveal?.remove();mobileReveal=null}
 function syncMobileDock(screen){
  if(!phoneBrowser||mobileScreen!==screen||!expanded(screen)){removeMobileDock();return}
  if(mobileReveal?.isConnected)return;
  removeMobileDock();const reveal=create('button','cm-mobile-reveal');
  reveal.type='button';reveal.setAttribute('aria-label','Mostrar controles de CineMATE');
  reveal.onclick=()=>screen.dispatchEvent(new CustomEvent('cinemate:mobileactivity',{bubbles:true}));
  mobileReveal=reveal;screen.append(reveal);
 }
 function mobileBack(screen){
  if(nativeMobile&&history.state?.cmLocalView?.keys?.length){history.back();return}
  const button=screen.closest('#player')?.querySelector('#close')||screen.nextElementSibling?.querySelector('.cm-view-back');
  if(button)button.click();else if(!webVod)toggleFull(screen);
 }
 function mobileExit(screen){if(nativeMobile){mobileBack(screen);return}if(expanded(screen))toggleFull(screen)}
 function unlockOrientation(screen){if(orientationOwner!==screen&&orientationPending!==screen)return;orientationOwner=null;orientationPending=null;try{window.screen.orientation?.unlock?.()}catch(_){}}
 function hasPlayback(screen){return !!screen.querySelector(':scope > iframe:not([data-toky-preview]),:scope > video')}
 function requestLandscape(screen){
  if(nativeMobile||!phoneBrowser||mobileScreen!==screen||nativeFull()!==screen||orientationOwner===screen||orientationPending===screen||(webVod&&!hasPlayback(screen)))return;
  const orientation=window.screen.orientation;if(typeof orientation?.lock!=='function')return;
  orientationPending=screen;
  Promise.resolve().then(()=>{if(mobileScreen===screen&&nativeFull()===screen&&(!webVod||hasPlayback(screen)))return orientation.lock('landscape');throw Error('inactive')}).then(()=>{if(mobileScreen===screen&&nativeFull()===screen&&(!webVod||hasPlayback(screen))){orientationOwner=screen}else if(!orientationOwner&&!orientationPending){try{orientation.unlock?.()}catch(_){}}}).catch(()=>{}).finally(()=>{if(orientationPending===screen)orientationPending=null});
 }
 function mobileFullChanged(screen,on){if(!phoneBrowser||screen!==mobileScreen)return;if(on){if(nativeFull()===screen)requestLandscape(screen);syncMobileDock(screen)}else{unlockOrientation(screen);removeMobileDock()}}
 function mobileLeave(screen){if(!phoneBrowser||mobileScreen!==screen)return;unlockOrientation(screen);removeMobileDock();mobileHint?.remove();mobileHint=null;screen.classList.remove('cm-phone-browser-view');mobileScreen=null;webPlayback=null}
 function mobileEnter(screen){
  if(!phoneBrowser||!screen?.isConnected||screen.closest('[hidden]'))return;
  const fresh=mobileScreen!==screen;
  if(fresh){if(mobileScreen)mobileLeave(mobileScreen);mobileScreen=screen;screen.classList.add('cm-phone-browser-view')}
  if(!full.has(screen)){const toolbar=screen.closest('#player')?.querySelector('.head')||screen.nextElementSibling;ensureFull(screen,toolbar)}
  if(nativeMobile){
   if(!expanded(screen))theater(screen,true);
   syncMobileDock(screen);return;
  }
  const item=screen.querySelector(':scope > iframe:not([data-toky-preview]),:scope > video');
  if(!item){webPlayback=null;return}
  if(expanded(screen)){webPlayback=item;syncMobileDock(screen);return}
  if(item===webPlayback)return;
  webPlayback=item;
  if(navigator.userActivation?.isActive===true)void toggleFull(screen);
  else theater(screen,true);
 }
 if(phoneBrowser){
  const style=create('style');style.textContent=
   '.cm-phone-browser-view>.cm-mobile-rotate{position:absolute;z-index:14;top:12px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:6px 12px;padding:9px 12px;border:1px solid #b89a61;border-radius:10px;background:#141a21eb;color:#fff;font:600 13px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none}.cm-phone-browser-view>.cm-mobile-rotate button{pointer-events:auto;color:#fff;background:transparent;border:1px solid #b89a61;border-radius:999px;padding:6px 10px;font:600 12px system-ui}.cm-phone-browser-view.cm-pilot-expanded>.cm-mobile-rotate button{display:none}@media(orientation:landscape){.cm-phone-browser-view>.cm-mobile-rotate{display:none}}';
  style.textContent+=`

 html.cm-phone-vod .cinema :is(#screen,.collection-screen)>.player-cover:is(.player-cover-transition,.cm-episode-mask){
  position:absolute!important;inset:0!important;height:100%!important;width:100%!important;z-index:60!important;
  background-color:#101114!important;opacity:1!important;transition:none!important;pointer-events:auto!important
 }
 /* Stable viewer geometry, like desktop: no reflow when controls appear. */
 .cinema .cm-phone-browser-view.cm-pilot-expanded{--cm-mobile-edge:24px;padding:0!important;min-height:0!important;height:100%!important}
 .cinema .cm-phone-browser-view.cm-pilot-theater{height:100dvh!important}
 .cinema .cm-phone-browser-view.cm-pilot-expanded>iframe,.cinema .cm-phone-browser-view.cm-pilot-expanded>video{display:block!important;width:100%!important;height:calc(100% - var(--cm-mobile-edge))!important;max-width:none!important;max-height:none!important;object-fit:contain;border:0;position:absolute!important;inset:0 0 auto!important}
 .cinema .cm-phone-browser-view.cm-pilot-expanded>.player-cover{height:calc(100% - var(--cm-mobile-edge))!important}
 .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>.cm-mobile-reveal)>.cm-pilot-exit{display:none!important}
 .cinema .cm-phone-browser-view>.cm-mobile-reveal{position:absolute;inset:auto 0 0;height:var(--cm-mobile-edge);width:100%;z-index:13;border:0;padding:0;margin:0;background:transparent;box-shadow:none;cursor:pointer;touch-action:manipulation}
 .cinema .cm-phone-browser-view>.cm-mobile-reveal:focus-visible{outline:2px solid #d8ad52;outline-offset:-3px}
 .cinema .cm-phone-browser-view>.cm-vod-brand{height:46px!important;gap:7px!important;padding:5px 9px!important;left:auto!important;right:max(8px,env(safe-area-inset-right))!important;width:min(288px,calc(100% - 16px))!important;max-width:calc(100% - 16px)!important}
 .cinema .cm-phone-browser-view>.cm-vod-brand .cm-vod-brand-name{font-size:16px!important}
 .cinema .cm-phone-browser-view>.cm-vod-brand .cm-vod-brand-message{font-size:12px!important;flex:1 1 auto;min-width:0;text-align:center;white-space:normal;line-height:1.15}
 .cinema .cm-phone-browser-view>.cm-vod-brand,.cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand{bottom:max(4px,env(safe-area-inset-bottom))!important}
 .cinema .cm-phone-browser-view>.cm-vod-brand.is-visible{z-index:14}
 .cinema .cm-vod-brand>.cm-mobile-nav-actions{display:none}
 .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand{height:clamp(46px,14.1dvh,58px)!important;width:min(384px,calc(100% - 16px))!important}
 .cinema .cm-phone-browser-view>.cm-vod-brand>img{height:100%!important;width:38px!important;max-width:38px!important;object-fit:contain}
 .cinema .cm-phone-browser-view>.cm-vod-brand .cm-vod-brand-divider{height:78%}
 .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand>.cm-mobile-nav-actions{display:flex;align-items:center;gap:4px;flex:none;margin-left:auto;border-left:1px solid #d8ad52;padding-left:5px}
 .cinema .cm-mobile-nav-actions>button{pointer-events:auto!important;display:grid;place-items:center;width:36px;height:38px;min-height:0;padding:0;border:0;border-radius:6px;background:transparent;color:#f4f1eb;font:600 20px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
 .cinema .cm-mobile-nav-actions>button:focus-visible{outline:2px solid #d8ad52}
 .cinema .cm-mobile-nav-actions>button svg{width:23px;height:23px}
 @media(orientation:portrait){.cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand .cm-vod-brand-message{display:none}}
 `;
 if(nativeMobile)style.textContent+="\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded{--cm-mobile-edge:48px;--cm-native-top:42px;padding:0!important;background:#000}\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>iframe{inset:var(--cm-native-top) 0 auto!important;height:calc(100% - var(--cm-native-top) - var(--cm-mobile-edge))!important;width:100%!important;object-fit:contain}\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>video,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.player-cover{inset:0!important;height:100%!important;width:100%!important;object-fit:contain}\nhtml.cm-native-mobile .cinema .cm-native-player-title,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand{box-sizing:border-box;position:absolute;left:8px!important;right:8px!important;width:auto!important;max-width:none!important;display:flex;align-items:center;gap:8px!important;padding:4px 9px!important;color:#f3f2e8;background:linear-gradient(155deg,#173b36f5,#071d20f5 48%,#0d171a)!important;border:1px solid #aa9861!important;border-radius:12px!important;box-shadow:inset 0 1px 0 #e2d49c33,0 3px 18px #0007;visibility:hidden;opacity:0;pointer-events:none;z-index:15;transition:opacity .16s ease,visibility .16s}\nhtml.cm-native-mobile .cinema .cm-native-player-title{top:3px;height:36px;white-space:nowrap}\nhtml.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand{bottom:3px!important;height:42px!important}\nhtml.cm-native-mobile .cinema .cm-native-player-title.is-visible,html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded>.cm-vod-brand.is-visible{visibility:visible;opacity:1;pointer-events:auto}\nhtml.cm-native-mobile .cinema .cm-native-player-title img{width:26px;height:26px;object-fit:contain;flex:none}\nhtml.cm-native-mobile .cinema .cm-native-player-title strong{font:700 20px Georgia,serif;color:#e6bd7b;flex:none}\nhtml.cm-native-mobile .cinema .cm-native-player-title .cm-native-label{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;border-left:1px solid #b69a6266;padding-left:10px;font:600 14px Georgia,serif}\nhtml.cm-native-mobile .cinema .cm-native-btn{display:grid;place-items:center;min-width:30px;height:30px;padding:0 6px;border:1px solid #a89a655e;border-radius:50%;background:linear-gradient(145deg,#28524a,#071d20);color:#fff;font:600 15px system-ui;flex:none;cursor:pointer}\nhtml.cm-native-mobile .cinema .cm-native-btn:disabled{opacity:.38;cursor:default}\nhtml.cm-native-mobile .cinema .cm-native-btn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\nhtml.cm-native-mobile .cinema .cm-native-time{font:600 11px system-ui;white-space:nowrap;flex:none}\nhtml.cm-native-mobile .cinema .cm-native-seek{min-width:30px;flex:1;accent-color:#70c3a6;margin:0 2px}\nhtml.cm-native-mobile .cinema .cm-native-vol{width:64px;accent-color:#70c3a6}\nhtml.cm-native-mobile .cinema .cm-native-settings{position:absolute;right:9px;top:46px;z-index:16;width:min(240px,65vw);box-sizing:border-box;padding:13px;background:#0b2024f5;border:1px solid #b69a62;border-radius:12px;color:#fff;box-shadow:0 8px 24px #000a;font:13px/1.4 system-ui}\nhtml.cm-native-mobile .cinema .cm-native-settings[hidden]{display:none!important}\nhtml.cm-native-mobile .cinema .cm-native-settings strong{display:block;color:#e6bd7b;margin-bottom:8px}\nhtml.cm-native-mobile .cinema .cm-native-settings p{margin:6px 0}\nhtml.cm-native-mobile .cinema .cm-native-settings label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}\nhtml.cm-native-mobile .cinema .cm-native-settings select{color:white;background:#183731;border:1px solid #b69a6266;border-radius:6px;padding:5px}\nhtml.cm-native-mobile .cinema .cm-native-fallback{font:600 12px system-ui;flex:1;color:#e7d9b4;text-align:center}\nhtml.cm-native-mobile .cinema .cm-mobile-reveal{height:0!important;pointer-events:none!important}\nhtml.cm-native-mobile .cinema .cm-pilot-exit{display:none!important}\n\nhtml.cm-native-mobile .cinema .cm-native-player-title [hidden],html.cm-native-mobile .cinema .cm-vod-brand [hidden],html.cm-native-mobile .cinema .cm-native-settings [hidden]{display:none!important}\nhtml.cm-native-mobile .cinema .cm-native-btn:focus-visible,html.cm-native-mobile .cinema .cm-native-seek:focus-visible,html.cm-native-mobile .cinema .cm-native-vol:focus-visible{outline:2px solid #e6bd7b;outline-offset:2px}\n";
 document.head.append(style);
 window.addEventListener('pagehide',()=>{if(mobileScreen)unlockOrientation(mobileScreen)});
 }
 function nativeFull(){
  const target=document.fullscreenElement||document.webkitFullscreenElement||null;
  return webVod&&target===document.documentElement&&mobileScreen?mobileScreen:target;
 }
 // Desktop VOD: window-filling playback is the base view, not a history step.
 function windowFilm(screen){return !!screen.querySelector(':scope > iframe[data-cm-window-film]')}
 function expanded(screen){return nativeFull()===screen||screen.classList.contains('cm-pilot-theater')}
 function fullSync(screen){
  const f=full.get(screen);if(!f)return;
  const on=expanded(screen),changed=screen.classList.contains('cm-pilot-expanded')!==on;screen.classList.toggle('cm-pilot-expanded',on);if(changed)screen.dispatchEvent(new CustomEvent('cinemate:viewportchange',{bubbles:true}));
  const pilot=windowFilm(screen),real=nativeFull()===screen;
  if(pilot&&f.real!==real){
   f.real=real;
   screen.dispatchEvent(new CustomEvent('cinemate:viewportchange',{bubbles:true}));
  }
  f.button.textContent=(pilot?real:on)?'Salir de pantalla completa':'⛶ Pantalla completa';f.button.setAttribute('aria-pressed',String(pilot?real:on));
  if(on&&!screen.contains(f.exit))screen.append(f.exit);if(!on)f.exit.remove();if(changed)mobileFullChanged(screen,on);else if(on&&nativeFull()===screen)requestLandscape(screen);
 }
 function theater(screen,on){if(!phoneBrowser){if(on)window.CineMATEBack?.enter('theater',()=>theater(screen,false));else window.CineMATEBack?.leave('theater');}screen.classList.toggle('cm-pilot-theater',on);document.documentElement.classList.toggle('cm-continuity-theater-open',on);fullSync(screen)}
 async function toggleFull(screen){
  const entry=full.get(screen);if(!entry||entry.pending||!screen.isConnected)return;
  if(webVod&&expanded(screen)){mobileBack(screen);return}
  entry.pending=true;
  try{
  if(windowFilm(screen)){
   try{
    if(nativeFull()===screen)await (document.exitFullscreen||document.webkitExitFullscreen)?.call(document);
    else await (screen.requestFullscreen||screen.webkitRequestFullscreen)?.call(screen);
   }catch(_){/* Keep playing in the window if the browser declines. */}
   if(full.get(screen)===entry)fullSync(screen);
   return;
  }
  if(expanded(screen)){
   if(nativeMobile){mobileBack(screen);return;}
   if(screen.classList.contains('cm-pilot-theater')){theater(screen,false);return}
   try{await (document.exitFullscreen||document.webkitExitFullscreen)?.call(document)}catch(_){}
   fullSync(screen);return;
  }
  try{const target=webVod?document.documentElement:screen;
   const fn=target.requestFullscreen||target.webkitRequestFullscreen;if(!fn)throw Error();if(webVod&&target.requestFullscreen)await fn.call(target,{navigationUI:'hide'});else await fn.call(target);if(full.get(screen)===entry&&screen.isConnected)fullSync(screen);else if(nativeFull()===screen||webVod&&nativeFull()===document.documentElement)await (document.exitFullscreen||document.webkitExitFullscreen)?.call(document)}catch(_){if(full.get(screen)===entry&&screen.isConnected)theater(screen,true)}
  }finally{entry.pending=false}
 }
 function ensureFull(screen,tools){
  css();screen.classList.add('cm-continuity-screen');
  let f=full.get(screen);
  if(!f){
   const button=create('button','cm-pilot-fullscreen','⛶ Pantalla completa'),exit=create('button','cm-pilot-exit','⛶ Salir de pantalla completa');
   button.type=exit.type='button';button.onclick=exit.onclick=()=>{
    if(webVod&&!screen.querySelector(':scope > iframe,:scope > video'))return;
    return toggleFull(screen)
   };
   const sync=()=>{
    if(webVod&&mobileScreen===screen&&screen.classList.contains('cm-pilot-expanded')&&!expanded(screen)&&webPlayback){
     mobileBack(screen);return
    }
    fullSync(screen)
   },escape=e=>{if(e.key==='Escape'&&!windowFilm(screen)&&screen.classList.contains('cm-pilot-theater')){e.preventDefault();if(webVod)mobileBack(screen);else theater(screen,false)}};
   document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);document.addEventListener('keydown',escape);
   f={button,exit,sync,escape};full.set(screen,f);
  }
  const fixedHead=screen.closest('#player')?.querySelector('.cm-fixed-movie-head');const target=fixedHead||tools;if(target&&f.button.parentNode!==target)target.append(f.button);fullSync(screen);
 }
 function closeFull(screen){
  const wasFull=nativeFull()===screen;mobileLeave(screen);const f=full.get(screen);if(!f)return;
  if(screen.classList.contains('cm-pilot-theater'))theater(screen,false);
  if(wasFull){try{Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen)?.call(document)).catch(()=>{})}catch(_){}}
  document.removeEventListener('fullscreenchange',f.sync);document.removeEventListener('webkitfullscreenchange',f.sync);document.removeEventListener('keydown',f.escape);
  f.exit.remove();f.button.remove();full.delete(screen);screen.classList.remove('cm-pilot-expanded','cm-continuity-screen');
 }
 function reset(screen,keepFullscreen=false){
  const old=states.get(screen);if(old){old.stop();states.delete(screen)}
  if(!keepFullscreen){handoffs.delete(screen);closeFull(screen)}
 }
 function ownFullscreen(media){if(media?.tagName!=='IFRAME')return;try{const u=new URL(media.src);if(['www.youtube.com','www.youtube-nocookie.com','youtube.com'].includes(u.hostname)){media.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');u.searchParams.set('fs','0');if(media.src!==u.href)media.src=u.href}}catch(_){}media.allowFullscreen=false;media.removeAttribute('allowfullscreen');media.allow=(media.allow||'autoplay; encrypted-media; picture-in-picture').replace(/;?\s*fullscreen(?:\s+[^;]+)?/g,'')+"; fullscreen 'none'";}
 function prepare(media){
  if(media.tagName==='VIDEO')return true;
  if(media.tagName!=='IFRAME')return false;
  try{const u=new URL(media.src);if(!['www.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)||!/^\/embed\/[\w-]{11}$/.test(u.pathname))return false;
   media.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');u.searchParams.set('enablejsapi','1');u.searchParams.set('origin',location.origin);u.searchParams.set('playsinline','1');u.searchParams.set('fs','0');media.src=u.href;
   media.id='cm-continuity-'+(++serial);media.allowFullscreen=false;media.allow=(media.allow||'autoplay; encrypted-media; picture-in-picture').replace(/;?\s*fullscreen(?:\s+[^;]+)?/g,'')+"; fullscreen 'none'";return true;
  }catch(_){return false}
 }
 let loading=false;
 function loadYT(){if(window.YT?.Player||loading)return;loading=true;if(!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')){const script=create('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>{loading=false;script.remove()};document.head.append(script)}}
 function recoveryClock(){let since=null;return (buffering,visible,now)=>{if(!buffering||!visible){since=null;return false}if(since===null)since=now;return now-since>=30000}}
 // Keep the episode chrome visible while the next iframe is being mounted.
 const handoffs=new WeakMap();
 function rememberBars(screen,guard,header,controls){
  const style=guard?.querySelector('style');
  if(!style||!header||!controls)return;
  const handoff={style:style.cloneNode(true),header:header.cloneNode(true),controls:controls.cloneNode(true)};
  handoffs.set(screen,handoff);
  // A cancelled navigation must never affect a later visit.
  setTimeout(()=>{if(handoffs.get(screen)===handoff)handoffs.delete(screen)},15000);
 }
 function carryBars(screen,frame){
  const bars=handoffs.get(screen);
  if(!bars)return;
  handoffs.delete(screen);
  const {style,header,controls}=bars;
  header.querySelector('.cm-film-heading').textContent=frame.title;
  const seek=controls.querySelector('.cm-captain-seek');
  seek.value='0';seek.style.setProperty('--fill','0%');
  controls.querySelectorAll('.cm-captain-progress span').forEach((el,i)=>el.textContent=i?'–:––':'0:00');
  controls.querySelector('.cm-captain-cc-status').hidden=true;
  for(const el of [header,controls]){
   el.inert=true;el.setAttribute('aria-hidden','true');
   el.style.cssText='display:flex!important;opacity:1!important;z-index:40!important;pointer-events:none!important';
  }
  style.dataset.cmCarry=header.dataset.cmCarry=controls.dataset.cmCarry='1';
  screen.append(style,header,controls);
 }
 function episodePhase(time,duration){
  if(!(Number.isFinite(time)&&time>=0&&Number.isFinite(duration)&&duration>0))return '';
  if(duration-time<=10)return 'ending';
  return time<6?'opening':'';
 }
 function attach(screen,media,options){
  reset(screen,true);css();
  // The series pages set the current season and episode before attaching a resolved embed.
  const episode=options.orderedQueue&&document.body.classList.contains('cm-title-series')&&document.getElementById('episodeGrid');
  const collection=screen.classList.contains('collection-screen');
  const metadata=options.film||(collection?{title:media.title}:null)||(episode?{title:document.getElementById('watchTitle')?.textContent?.trim()||media.title}:null);
  const webFilmControls=!nativeMobile&&metadata&&(collection||(screen.id==='screen'&&screen.closest('#player')))&&
   media.tagName==='IFRAME'&&(options.okTrial||/^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/[\w-]{11}(?:[?#]|$)/.test(media.src));
  const tvOkMovie=webFilmControls&&options.okTrial&&!options.orderedQueue&&
   /CineMATE-TV\//.test(navigator.userAgent)&&location.pathname.startsWith('/pelicula/');
  const timedEpisode=Boolean(webFilmControls&&options.orderedQueue&&(episode||collection));
  // Phone web YouTube movies: mount CineMATE's bars as soon as Play mounts the frame.
  const mobileMovieStart=Boolean(webVod&&webFilmControls&&options.film&&!options.okTrial&&!options.orderedQueue&&!collection);
  let mobileStarted=false;
  if(mobileMovieStart)media.dataset.cmMobileFilmStart='1';
  let filmGuard=null,filmHeader=null,filmToggle=null,filmControls=null,syncFilmProgress=null,syncFilmAudio=null,syncFilmCC=null;
  let disposeFilmBar=null;
  function removeFilmGuard(){
   disposeFilmBar?.();disposeFilmBar=null;
   if(!filmGuard)return;
   filmHeader?.remove();filmHeader=null;
   filmGuard.remove();filmGuard=null;
   filmControls?.remove();filmControls=filmToggle=syncFilmProgress=syncFilmAudio=syncFilmCC=null;
   media.style.removeProperty('pointer-events');
   media.removeAttribute('tabindex');
   if(mobileMovieStart)delete media.dataset.cmMobileFilmStart;
  }
  function claimFilmGuard(){
   delete filmGuard.dataset.cmAwaitingPlay;
   filmGuard.style.pointerEvents='auto';
   media.style.setProperty('pointer-events','none','important');media.tabIndex=-1;
   if(document.activeElement===media)media.blur();
  }
  function guardPlayingFilm(takeOver=true){
   if(media.parentNode!==screen)return;
   if(filmGuard){
    if(filmGuard.parentNode!==screen)screen.append(filmGuard);
    if(filmHeader.parentNode!==screen)screen.append(filmHeader);
    if(filmControls.parentNode!==screen)screen.append(filmControls);
    if(takeOver&&filmGuard.dataset.cmAwaitingPlay)claimFilmGuard();
    return;
   }
   filmGuard=create('div','cm-captain-guard');
   filmGuard.setAttribute('aria-hidden','true');
   filmGuard.style.cssText='position:absolute;inset:0;z-index:2;background:linear-gradient(to bottom,rgba(8,19,24,.035),transparent 22%,transparent 76%,rgba(8,19,24,.09));touch-action:none;user-select:none;pointer-events:auto';
   if(tvOkMovie)filmGuard.style.background='transparent';
   if(takeOver)claimFilmGuard();
   else{filmGuard.dataset.cmAwaitingPlay='1';filmGuard.style.pointerEvents='none'}
   filmGuard.addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    screen.dispatchEvent(new CustomEvent('cinemate:mobileactivity',{bubbles:true}));
   });
   for(const event of ['click','dblclick','contextmenu'])filmGuard.addEventListener(event,e=>{e.preventDefault();e.stopPropagation()});
   filmToggle=create('button','cm-captain-toggle','Pausar');
   filmToggle.type='button';
   if(mobileMovieStart){filmToggle.textContent='Reproducir';filmToggle.classList.add('paused');filmToggle.disabled=true}
   filmControls=create('div','cm-captain-controls');
   filmControls.setAttribute('role','group');
   filmControls.setAttribute('aria-label','Controles de reproducción');
   function skipButton(delta){
    const button=create('button','cm-captain-skip',delta<0?'−10 s':'+10 s');
    button.type='button';
    button.setAttribute('aria-label',delta<0?'Retroceder 10 segundos':'Avanzar 10 segundos');
    button.onclick=e=>{
     e.stopPropagation();
     if(!alive||ended||!yt)return;
     const state=yt.getPlayerState(),time=yt.getCurrentTime(),duration=yt.getDuration();
     if(![1,2,3].includes(state)||!Number.isFinite(time)||!Number.isFinite(duration)||duration<=0)return;
     yt.seekTo(Math.max(0,Math.min(duration,time+delta)),true);
     activity();
    };
    return button;
   }
   const progress=create('div','cm-captain-progress');
   const elapsed=create('span','','0:00'),total=create('span','','–:––');
   const slider=create('input','cm-captain-seek');
   slider.type='range';slider.min='0';slider.step='1';slider.value='0';slider.disabled=true;
   slider.setAttribute('aria-label','Posición de la película');
   const stamp=seconds=>{
    const t=Math.max(0,Math.floor(seconds)),h=Math.floor(t/3600),m=Math.floor(t/60)%60;
    const pad=n=>String(n).padStart(2,'0');
    return (h?h+':'+pad(m):m)+':'+pad(t%60);
   };
   function preview(){
    slider.style.setProperty('--fill',100*slider.valueAsNumber/Math.max(1,Number(slider.max))+'%');
    const label=stamp(slider.valueAsNumber);
    if(elapsed.textContent!==label)elapsed.textContent=label;
    slider.setAttribute('aria-valuetext',label+' de '+total.textContent);
   }
   let dragging=false;
   syncFilmProgress=(time,duration)=>{
    if(dragging||!Number.isFinite(duration)||duration<=0||!Number.isFinite(time))return;
    slider.disabled=false;
    slider.max=String(Math.floor(duration));
    if(total.textContent!==stamp(duration))total.textContent=stamp(duration);
    slider.value=String(Math.floor(time));preview();
   };
   slider.onpointerdown=()=>{dragging=true;activity()};
   slider.onpointerup=slider.onpointercancel=slider.onblur=()=>{dragging=false};
   slider.oninput=()=>{preview();activity()};
   slider.onchange=()=>{
    dragging=false;
    if(!alive||ended||!yt||slider.disabled)return;
    yt.seekTo(slider.valueAsNumber,true);
    activity();
   };
   slider.onkeydown=e=>e.stopPropagation();
   progress.append(elapsed,slider,total);
   const audioRow=create('div','cm-captain-audio');
   const mute=create('button','cm-captain-mute','Silenciar');
   const volume=create('input','cm-captain-volume'),level=create('span','','');
   mute.type='button';
   volume.type='range';volume.min='0';volume.max='100';volume.step='1';
   volume.setAttribute('aria-label','Volumen');
   let lastAudible=50,adjusting=false,readAfter=0;
   function displayAudio(value,silent){
    if(value>0)lastAudible=value;
    const shown=silent?0:value;
    const label=shown?'Silenciar':'Activar sonido';
    if(mute.textContent!==label)mute.textContent=label;
    mute.classList.toggle('is-silent',shown===0);
    volume.style.setProperty('--fill',shown+'%');
    if(volume.valueAsNumber!==shown)volume.value=String(shown);
    const percent=shown+'%';
    if(level.textContent!==percent){
     level.textContent=percent;
     volume.setAttribute('aria-valuetext',percent);
    }
   }
   syncFilmAudio=player=>{
    if(adjusting||Date.now()<readAfter)return;
    try{
     const value=player.getVolume();
     if(Number.isFinite(value))displayAudio(Math.round(value),player.isMuted());
    }catch(_){}
   };
   mute.onclick=e=>{
    e.stopPropagation();
    if(!alive||ended||!yt)return;
    if(volume.valueAsNumber>0){
     yt.mute();displayAudio(volume.valueAsNumber,true);
    }else{
     yt.setVolume(lastAudible);yt.unMute();displayAudio(lastAudible,false);
    }
    readAfter=Date.now()+600;activity();
   };
   volume.onpointerdown=()=>{adjusting=true;activity()};
   volume.onpointerup=volume.onpointercancel=volume.onblur=()=>{adjusting=false};
   volume.onkeydown=e=>e.stopPropagation();
   volume.oninput=()=>{
    if(!alive||ended||!yt)return;
    const value=volume.valueAsNumber;
    if(value===0)yt.mute();
    else{
     yt.setVolume(value);
     if(yt.isMuted()||level.textContent==='0%')yt.unMute();
    }
    displayAudio(value,value===0);readAfter=Date.now()+600;activity();
   };
   const cc=create('button','cm-captain-cc','CC');
   cc.type='button';cc.setAttribute('aria-label','Subtítulos');
   const notice=create('div','cm-captain-cc-status');
   notice.setAttribute('role','status');notice.hidden=true;
   let activeCC=false,requestCC=null,deadline=0,noticeUntil=0,attempted='',remembered=null;
   const readCC=(player,key)=>{
    try{return player.getOption?.('captions',key)}catch(_){return undefined}
   };
   function showCCStatus(message){
    notice.textContent=message;notice.hidden=false;noticeUntil=Date.now()+3000;
    activity();
   }
   function finishCC(message){
    requestCC=null;cc.disabled=false;cc.textContent='CC';
    showCCStatus(message);
   }
   function markCC(on){
    activeCC=on;
    cc.setAttribute('aria-pressed',String(on));
    cc.title=on?'Desactivar subtítulos':'Activar subtítulos';
   }
   // Some embeds expose captions only after loading the module.
   syncFilmCC=player=>{
    if(!player||!alive||ended)return;
    if(!notice.hidden&&Date.now()>=noticeUntil)notice.hidden=true;
    const track=readCC(player,'track');
    if(track?.languageCode)remembered=track;
    if(requestCC===null){
     if(track!==undefined)markCC(Boolean(track?.languageCode));
     return;
    }
    if(requestCC&&track?.languageCode){
     markCC(true);finishCC('Subtítulos activados');return;
    }
    if(!requestCC&&!track?.languageCode){
     markCC(false);finishCC('Subtítulos desactivados');return;
    }
    if(Date.now()>=deadline){
     finishCC('No se pudo confirmar el cambio de subtítulos');return;
    }
    if(requestCC){
     const tracks=readCC(player,'tracklist');
     const available=Array.isArray(tracks)?tracks.filter(t=>t?.languageCode):[];
     const pick=available.find(t=>/^es(-|$)/i.test(t.languageCode))||remembered||available[0];
     const key=(available.length?'ready:':'loading:')+(pick?.languageCode||'default');
     if(attempted===key)return;
     attempted=key;
     try{player.setOption?.('captions','track',pick||{languageCode:'es'})}catch(_){}
    }
   };
   markCC(false);
   cc.onclick=e=>{
    e.stopPropagation();
    if(!alive||ended||!yt||requestCC!==null)return;
    if(options.okTrial){showCCStatus('Subtítulos no disponibles en este reproductor');return}
    syncFilmCC(yt);
    requestCC=!activeCC;attempted='';deadline=Date.now()+4000;
    cc.disabled=true;cc.textContent='…';notice.hidden=true;activity();
    try{
     if(requestCC)yt.loadModule?.('captions');
     else{
      yt.setOption?.('captions','track',{});
      yt.unloadModule?.('captions');
     }
    }catch(_){}
    syncFilmCC(yt);
   };
   const mate=create('img','cm-film-mate');
   mate.alt='CineMATE';mate.src='/mate-transparent-hd.webp';
   const fullButton=create('button','cm-film-full');
   fullButton.type='button';
   function syncFullLabel(){
    const real=nativeFull()===screen;
    fullButton.classList.toggle('cm-shrink',windowFilm(screen)&&real);
    const label=(windowFilm(screen)?real:expanded(screen))?'Salir de pantalla completa':'Pantalla completa';
    fullButton.setAttribute('aria-label',label);fullButton.title=label;
   }
   syncFullLabel();
   fullButton.onclick=()=>{
    if(windowFilm(screen))return toggleFull(screen);
    if(nativeFull()===screen&&screen.classList.contains('cm-pilot-theater'))theater(screen,false);
    return toggleFull(screen);
   };
   screen.addEventListener('cinemate:viewportchange',syncFullLabel);
   disposeFilmBar=()=>screen.removeEventListener('cinemate:viewportchange',syncFullLabel);
   const paths={
    back:'<path d="M15 5l-7 7 7 7"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    shrink:'<path d="M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5"/>',
    full:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    pause:'<path stroke-width="4" d="M8 5v14M16 5v14"/>',
    play:'<path fill="white" d="M6 4l13 8-13 8z"/>',
    sound:'<path d="M11 4L6 9H3v6h3l5 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    silent:'<path d="M11 4L6 9H3v6h3l5 5zM16 9l6 6m0-6-6 6"/>',
    rewind:'<path d="M3.5 3.5V9h5M4 8a9 9 0 1 1 0 8"/>',
    forward:'<path d="M20.5 3.5V9h-5M20 8a9 9 0 1 0 0 8"/>'
   };
   function icon(key){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
   }
   const earlier=skipButton(-10),later=skipButton(10);
   earlier.classList.add('cm-film-rewind');
   earlier.textContent=later.textContent='10';
   audioRow.append(mute,volume,level);
   filmControls.append(mate,earlier,filmToggle,later,progress,audioRow,cc);
   if(phoneBrowser){
    const lock=create('button','cm-film-lock'),back=create('button','cm-film-back');
    lock.type=back.type='button';
    lock.setAttribute('aria-label','Bloquear reproducción');back.setAttribute('aria-label','Volver');
    lock.onclick=()=>screen.querySelector('.cm-vod-brand .cm-web-lock')?.click();
    back.onclick=()=>mobileBack(screen);
    filmControls.append(lock,back);
   }
   filmControls.append(fullButton,notice);
   filmHeader=create('div','cm-captain-header');
   const wordmark=create('span','cm-film-wordmark','Cine');
   wordmark.append(create('span','','MATE'));
   const heading=create('span','cm-film-heading',metadata.title);
   const year=String(metadata.year||'').trim();
   if(year)heading.append(create('span','',' ('+year+')'));
   filmHeader.append(wordmark,heading);
   const style=create('style');
   style.textContent=`
    .cm-title-series #screen:has(>.cm-captain-controls)>.cm-next-episode{
     bottom:calc(var(--episode-bar-height,clamp(74px,22%,132px)) + 6px);z-index:17
    }
    @container (max-width:780px){.cm-title-series #screen>.cm-next-episode{--episode-bar-height:max(104px,calc(90px + env(safe-area-inset-bottom)))}}
    @container (max-width:545px){.cm-title-series #screen>.cm-next-episode{--episode-bar-height:138px}}
    #screen:has(>.cm-captain-guard:not([data-cm-awaiting-play]))>iframe{pointer-events:none!important}
    #screen:has(>.cm-captain-controls)>:is(.cm-web-title,.cm-vod-brand,.cm-desktop-share-cover,.cm-pilot-exit,.cm-mobile-reveal){display:none!important}
    #screen>.cm-captain-header{
     position:absolute;inset:0 0 auto;z-index:16;display:flex;align-items:center;box-sizing:border-box;
     height:calc(clamp(52px,12.2%,94px) + env(safe-area-inset-top));pointer-events:none;user-select:none;
     padding:env(safe-area-inset-top) max(2.8cqw,env(safe-area-inset-right)) 0 max(2.8cqw,env(safe-area-inset-left));
     background:#141921;border-bottom:1px solid #383e48;color:#f5f6fa;text-align:left;
    }
    #screen .cm-film-wordmark{flex:none;font:700 clamp(17px,2.78cqw,40px)/1.15 Georgia,serif;border-right:2px solid #e8c778;padding-right:1.8cqw;margin-right:1.8cqw}
    #screen .cm-film-wordmark span{color:#e8c778}
    #screen .cm-film-heading{font:700 clamp(13px,2.04cqw,29px)/1.2 system-ui,sans-serif;text-wrap:balance;min-width:0;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
    #screen .cm-film-heading span{font-weight:400;color:#bec0c6;white-space:nowrap}
    #screen>.cm-captain-controls{
     --key:clamp(44px,5.3cqw,62px);--gap:clamp(6px,1.55cqw,26px);--gold:#e8c778;
     position:absolute;inset:auto 0 0;z-index:16;box-sizing:border-box;width:100%;
     height:clamp(74px,22%,132px);display:flex;align-items:center;gap:var(--gap);
     padding:0 max(2cqw,env(safe-area-inset-right)) env(safe-area-inset-bottom) max(2cqw,env(safe-area-inset-left));
     background:#141921;border-top:1px solid #383e48;box-shadow:0 -3px 18px #0005;
     font:600 clamp(13px,1.45cqw,21px)/1.1 system-ui,sans-serif;color:#f5f6fa;font-variant-numeric:tabular-nums;
    }
    #screen>.cm-captain-controls button{
     display:grid;place-items:center;flex:none;box-sizing:border-box;width:var(--key);height:var(--key);
     padding:0;min-width:0;min-height:0;margin:0;border:1px solid #4a515c;border-radius:calc(var(--key)*.27);
     background:#292e38 var(--glyph,none) center/54% no-repeat;color:white;
     cursor:pointer;touch-action:manipulation;font-size:0;box-shadow:inset 0 1px 4px #ffffff08
    }
    #screen .cm-captain-controls button:hover{background-color:#39404c;border-color:#a3abba}
    #screen .cm-captain-controls button:active{transform:scale(.96)}
    #screen .cm-captain-controls :focus-visible{outline:2px solid var(--gold);outline-offset:3px}
    #screen .cm-film-mate{width:calc(var(--key)*1.26);height:calc(var(--key)*1.26);object-fit:contain;flex:none}
    #screen .cm-captain-controls .cm-captain-toggle{--glyph:${icon('pause')};background-color:#a62e40;border-color:#c44c60;background-size:47%}
    #screen .cm-captain-controls .cm-captain-toggle:hover{background-color:#bd354a}
    #screen .cm-captain-toggle.paused{--glyph:${icon('play')}!important}
    #screen .cm-captain-controls .cm-captain-skip{--glyph:${icon('forward')};background-size:65%;font:700 calc(var(--key)*.23)/1 system-ui;padding-top:2px}
    #screen .cm-captain-controls .cm-film-rewind{--glyph:${icon('rewind')}}
    #screen .cm-captain-mute{--glyph:${icon('sound')}}
    #screen .cm-captain-mute.is-silent{--glyph:${icon('silent')}}
    #screen .cm-film-full{--glyph:${icon('full')}}
    #screen .cm-film-full.cm-shrink{--glyph:${icon('shrink')}}
    #screen .cm-film-lock{--glyph:${icon('lock')}}
    #screen .cm-film-back{--glyph:${icon('back')}}
    #screen:not(.cm-pilot-expanded) .cm-film-lock{display:none}
    #screen .cm-captain-controls .cm-captain-cc{font:750 calc(var(--key)*.28)/1 system-ui;position:relative}
    #screen .cm-captain-cc:after{content:'';position:absolute;inset:30% 22%;border:2px solid currentColor;border-radius:4px}
    #screen .cm-captain-controls .cm-captain-cc[aria-pressed=true]{color:var(--gold);border-color:var(--gold)}
    #screen .cm-captain-cc-status:not([hidden]){position:absolute;bottom:calc(100% + 5px);right:2%;background:#151a23;color:white;padding:8px 12px;border-radius:6px;pointer-events:none;font-size:14px}
    #screen .cm-captain-audio,#screen .cm-captain-progress{display:flex;align-items:center;gap:var(--gap);min-width:0}
    #screen .cm-captain-audio{flex:0 0 calc(var(--key) + 10cqw + var(--gap))}
    #screen .cm-captain-audio span{display:none}
    #screen .cm-captain-progress{flex:1}
    #screen .cm-captain-progress span{white-space:nowrap;flex:none;min-width:6.4ch;text-align:center}
    #screen .cm-captain-controls input[type=range]{
     flex:1;min-width:0;width:100%;height:44px;margin:0;padding:0;appearance:none;-webkit-appearance:none;
     background:linear-gradient(to right,var(--gold) var(--fill,0%),#727984 var(--fill,0%)) center/100% 6px no-repeat;
     border:0;box-shadow:none;cursor:pointer;touch-action:none
    }
    #screen .cm-captain-controls input::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:17px;height:17px;border-radius:50%;background:var(--gold);box-shadow:0 1px 5px #0008}
    #screen .cm-captain-controls input::-moz-range-thumb{width:17px;height:17px;border-radius:50%;background:var(--gold);border:none}
    @container (max-width:1050px){
     #screen>.cm-captain-controls{--gap:clamp(5px,1cqw,11px);--key:44px}
     #screen .cm-captain-audio{flex-basis:calc(var(--key) + 9cqw + var(--gap))}
    }
    @container (max-width:780px){
     #screen>.cm-captain-controls{height:auto;min-height:104px;justify-content:space-between;padding-top:46px;padding-bottom:max(8px,env(safe-area-inset-bottom))}
     #screen .cm-captain-progress{position:absolute;inset:0 3% auto;height:44px}
     #screen .cm-captain-audio{flex:1;max-width:160px}
    }
    @container (max-width:545px){
     #screen>.cm-captain-controls{--key:clamp(36px,10.2cqw,44px);--gap:3px;padding-top:44px;padding-bottom:max(48px,env(safe-area-inset-bottom))}
     #screen .cm-captain-audio{position:absolute;bottom:2px;left:4%;width:92%;max-width:none;gap:10px}
     #screen .cm-captain-audio span{display:block;min-width:5ch;text-align:right}
     #screen .cm-film-mate{width:var(--key);height:var(--key)}
    }
    @container (max-width:330px){#screen .cm-film-mate{display:none}}
    html.cm-phone-vod .cinema #screen>.cm-captain-controls{
     margin:0!important;box-sizing:border-box!important;bottom:0!important;
     padding-bottom:max(8px,env(safe-area-inset-bottom))!important;
     min-height:calc(var(--key) + 16px + env(safe-area-inset-bottom));
    }
    @container (max-width:780px){
     html.cm-phone-vod .cinema #screen>.cm-captain-controls{min-height:calc(104px + env(safe-area-inset-bottom))}
    }
    @container (max-width:545px){
     html.cm-phone-vod .cinema #screen>.cm-captain-controls{padding-bottom:calc(48px + env(safe-area-inset-bottom))!important}
    }
    @container (max-width:900px){
     html.cm-phone-vod .cinema #screen>.cm-captain-controls{--key:clamp(36px,7.6cqw,44px);--gap:clamp(3px,1cqw,7px)}
    }
    @container (max-width:620px){
     html.cm-phone-vod .cinema #screen .cm-film-mate{display:none}
    }
    @container (max-width:545px){
     html.cm-phone-vod .cinema #screen .cm-captain-audio{bottom:calc(2px + env(safe-area-inset-bottom))}
     html.cm-phone-vod .cinema #screen>.cm-captain-controls{--key:clamp(30px,9.8cqw,44px);--gap:3px}
    }
    #screen:not(:has(>.cm-vod-brand.is-visible,>.cm-captain-controls :is(:focus-visible,:active)))>:is(.cm-captain-controls,.cm-captain-header){opacity:0;pointer-events:none}
    #screen:has(>iframe[data-cm-episode-phase])>:is(.cm-captain-controls,.cm-captain-header){opacity:1!important;transition:none!important}
    #screen:has(>iframe[data-cm-episode-phase])>.cm-captain-controls{pointer-events:auto}
    #screen:has(>iframe[data-cm-mobile-film-start])>.player-cover-transition{background-color:#101114!important;opacity:1!important;z-index:60!important;pointer-events:auto!important;transition:none!important;isolation:isolate}
    #screen:has(>.player-cover-transition)>iframe[data-cm-mobile-film-start]{z-index:0!important}
    #screen:has(>.cm-web-shield:not([hidden]))>:is(.cm-captain-controls,.cm-captain-header){pointer-events:none!important}
    #screen:has(>.cm-web-shield:not([hidden])):not(:has(>.cm-vod-brand.is-visible))>:is(.cm-captain-controls,.cm-captain-header){visibility:hidden}`;
   if(collection)style.textContent=style.textContent.replaceAll('.cm-title-series #screen','.cinema #screen').replaceAll('#screen',':is(#screen,.collection-screen)');
   filmGuard.append(style);
   filmToggle.onclick=e=>{
    e.stopPropagation();
    if(!alive||ended||!yt)return;
    const current=yt.getPlayerState();
    if(current===1)yt.pauseVideo();
    else if(current===2||mobileMovieStart&&[-1,5].includes(current))yt.playVideo();
   };
   screen.append(filmGuard,filmHeader,filmControls);activity();
  }
  let alive=true,ended=false,dismissed=false,panel=null,status=null,chosen=null,poll=null,wait=null,yt=null,observer=null;
  let position=0,stallDismissed=false,nativeBuffering=false;const stalled=recoveryClock();
  const progressKey=!nativeMobile&&options.progressKey,profile=progress.scope();
  let checkpoint=null,lastSaved=0,previousState=null;
  function flushProgress(){
   if(progressKey&&profile&&profile===progress.scope()&&checkpoint!==null){progress.put(progressKey,checkpoint);lastSaved=Date.now()}
  }
  function saveProgress(state,time,duration){
   if(!progressKey||!profile||profile!==progress.scope()||!Number.isFinite(time)||!Number.isFinite(duration)||duration<=0)return;
   if(checkpoint===null&&(state!==1||time<Math.max(1,(options.offset||0)-3)))return;
   if(![1,2].includes(state))return;
   checkpoint=Math.max(0,Math.floor(time));
   if(Date.now()-lastSaved>=10000||state===2&&previousState!==2)flushProgress();
   previousState=state;
  }
  if(progressKey){window.addEventListener('pagehide',flushProgress);document.addEventListener('visibilitychange',flushProgress)}
  function rememberPosition(time,duration){if(Number.isFinite(time)&&time>=0&&(!Number.isFinite(duration)||duration<=0||time<duration-2))position=Math.floor(time)}
  let auto=true;try{auto=localStorage.getItem('cm-next-episode')!=='off'}catch(_){}
  const tools=create('div','cm-pilot-tools'),autoButton=create('button','cm-pilot-auto',''),manual=create('button','cm-pilot-next','Siguiente ›');
  autoButton.type=manual.type='button';
  function syncAuto(){autoButton.textContent='Reproducción continua';autoButton.setAttribute('aria-pressed',String(auto));autoButton.title=auto?'Reproducción continua activada':'Reproducción continua desactivada';autoButton.setAttribute('aria-label','Reproducción continua')}
  syncAuto();tools.append(autoButton);ensureFull(screen,tools);tools.append(manual);if(options.okTrial&&!options.orderedQueue)tools.hidden=true;
  if(options.controls)options.controls.append(tools);else screen.after(tools);
  function candidate(){if(!chosen)chosen=options.next?.()||null;return chosen}
  function hide(){panel?.remove();panel=null;status=null}
  let advancing=false;
  function go(){const n=candidate();if(alive&&!advancing&&n){
   if(timedEpisode)rememberBars(screen,filmGuard,filmHeader,filmControls);
   advancing=true;ended=true;clearInterval(poll);clearTimeout(wait);hide();options.onNext(n)}}
  function updateManual(){manual.disabled=!candidate()}
  function show(mode,seconds){
   const n=candidate(),recover=mode==='error'||mode==='stalled';if((recover?(mode==='stalled'&&stallDismissed):dismissed)||(!n&&!recover&&(mode==='preview'||!options.orderedQueue))){hide();return;}
   const msg=mode==='preview'?'En '+Math.max(1,seconds)+' s':mode==='stalled'?(navigator.onLine===false?'Sin conexión. Podés reintentar al recuperarla.':'La carga está demorando. Podés esperar o reintentar.'):mode==='error'?'Elegí cómo continuar.':n?'Listo para reproducir':'';
   if(panel?.dataset.mode===mode){if(status&&status.textContent!==msg)status.textContent=msg;return}
   hide();panel=create('section','cm-next-episode');panel.dataset.mode=mode;panel.setAttribute('aria-label','A continuación');
   const mate=create('img','cm-next-mate');mate.src='/mate-transparent-icon.webp';mate.alt='';
   const info=create('div','cm-next-info'),top=create('div','cm-next-top'),label=create('div','cm-next-label',mode==='stalled'?'Reproducción interrumpida':mode==='error'?'No se pudo reproducir':n?'A continuación':'Fin del programa');
   status=create('span','cm-next-time',msg);top.append(label,status);
   const heading=recover?(media.title||'Contenido actual'):(n?.title||'Llegaste al último episodio');const title=create('div','cm-next-title',heading);title.title=heading;info.append(top,title);
   const actions=create('div','cm-next-actions'),play=create('button','cm-next-play','▶ Reproducir'),close=create('button','cm-next-dismiss','×');
   play.type=close.type='button';play.onclick=go;close.onclick=()=>{if(mode==='stalled')stallDismissed=true;else dismissed=true;hide()};close.setAttribute('aria-label','Cerrar y cancelar la reproducción automática');
   if(n&&mode!=='stalled'){if(recover)play.textContent='Siguiente ›';actions.append(play)}if((recover||!n)&&options.onRetry){const retry=create('button','cm-next-secondary','Reintentar');retry.type='button';retry.onclick=()=>{if(!alive)return;retry.disabled=true;options.onRetry(recover?position:0)};actions.append(retry)}actions.append(close);panel.append(mate,info,actions);screen.append(panel);
  }
  function finish(failed=false){
   if(!alive||ended)return;
   if(!timedEpisode)removeFilmGuard();
   ended=true;clearInterval(poll);clearTimeout(wait);
   if(progressKey){if(failed)flushProgress();else if(profile&&profile===progress.scope()){checkpoint=null;progress.remove(progressKey)}}
   if(!failed&&auto&&!dismissed&&!document.hidden&&candidate()){go();return}
   if(timedEpisode)removeFilmGuard();
   if(failed||!dismissed)show(failed?'error':'ended',0);
  }
  let lastActivitySample=null;
  function activity(){if(alive&&!ended&&media.isConnected)screen.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media}}))}
  function sampleActivity(target,state,time){
   if(media.tagName!=='IFRAME'||(!phoneBrowser&&!Number.isFinite(time)))return;
   const read=name=>{try{return typeof target[name]==='function'?target[name]():undefined}catch(_){return undefined}};
   const now=Date.now(),rate=read('getPlaybackRate'),volume=read('getVolume'),muted=read('isMuted'),quality=read('getPlaybackQuality');
   const prev=lastActivitySample;lastActivitySample={now,state,time,rate,volume,muted,quality};
   if(!prev)return;
   const elapsed=Math.max(0,(now-prev.now)/1000),delta=time-prev.time;
   const changed=(a,b)=>a!==undefined&&b!==undefined&&a!==b;
   const sought=Number.isFinite(delta)&&elapsed<3&&((state===2&&prev.state===2&&Math.abs(delta)>.35)||(state===1&&prev.state===1&&(delta<-.5||delta>elapsed*Math.max(1,Number(rate)||1)+(phoneBrowser?0.85:1.5))));
   if(sought||(state!==prev.state&&[1,2].includes(state)&&[1,2].includes(prev.state))||changed(volume,prev.volume)||changed(muted,prev.muted)||changed(rate,prev.rate)||(quality&&prev.quality&&quality!==prev.quality))activity();
  }
  function tick(target){
   if(!alive||ended||!media.isConnected)return;
   try{
    const state=media.tagName==='VIDEO'?(media.ended?0:media.paused?2:nativeBuffering?3:1):target.getPlayerState();
    if(webFilmControls){
     // Keep one guard throughout playback, including buffering and transient player resets.
     if(mobileMovieStart&&state===1)mobileStarted=true;
     if(state===1||filmGuard||options.okTrial)guardPlayingFilm(!mobileMovieStart||mobileStarted);
     if(mobileMovieStart&&filmToggle)filmToggle.disabled=false;
     if(filmToggle&&(state===1||state===2)){
      const label=state===2?'Reproducir':'Pausar';
      if(filmToggle.textContent!==label){
       filmToggle.textContent=label;
       filmToggle.classList.toggle('paused',state===2);
      }
     }
    }
    if(state===0){finish();return}
    const duration=media.tagName==='VIDEO'?media.duration:target.getDuration(),time=media.tagName==='VIDEO'?media.currentTime:target.getCurrentTime(),remaining=Number(duration)-Number(time);
    if(timedEpisode&&filmGuard){
     const phase=episodePhase(time,duration);
     if(phase){if(media.dataset.cmEpisodePhase!==phase)media.dataset.cmEpisodePhase=phase}
     else delete media.dataset.cmEpisodePhase;
    }
    // Keep checkpoints and end detection active without painting invisible TV controls.
    if(!tvOkMovie||!screen.classList.contains('cm-tv-asleep')){
     syncFilmProgress?.(time,duration);
     syncFilmAudio?.(target);
     syncFilmCC?.(target);
    }
    rememberPosition(Number(time),Number(duration));saveProgress(state,Number(time),Number(duration));sampleActivity(target,state,Number(time));
    if(state!==3){stallDismissed=false;if(panel?.dataset.mode==='stalled')hide()}
    if(stalled(state===3,!document.hidden,Date.now())){if(!stallDismissed)show('stalled',0);return}
    if(Number.isFinite(duration)&&duration>0&&remaining>0&&remaining<=20&&[1,2].includes(state)&&auto&&!dismissed)show('preview',Math.ceil(remaining));
    else if([1,2,3].includes(state))hide();
   }catch(_){}
  }
  autoButton.onclick=()=>{auto=!auto;try{localStorage.setItem('cm-next-episode',auto?'on':'off')}catch(_){}syncAuto();if(!auto&&!ended)hide();else if(!ended)tick(yt||media)};
  manual.onclick=go;updateManual();
  const time=()=>tick(media),end=()=>finish(),error=()=>{if(media.tagName==='VIDEO')rememberPosition(media.currentTime,media.duration);finish(true)},waiting=()=>{nativeBuffering=true;tick(media)},playing=()=>{nativeBuffering=false;tick(media)};
  let visibilityObserver;
  function stop(){
   if(!alive)return;
   visibilityObserver?.disconnect();
   flushProgress();window.removeEventListener('pagehide',flushProgress);document.removeEventListener('visibilitychange',flushProgress);
   alive=false;
   clearInterval(poll);clearTimeout(wait);observer?.disconnect();
   removeFilmGuard();nativePlayers.delete(media);hide();tools.remove();
   if(yt){
    const previous=yt;yt=null;
    // reset() normally runs just before the caller replaces the iframe.
    const dispose=()=>{try{previous.destroy()}catch(_){}};
    if(options.okTrial||!media.isConnected)dispose();
    else queueMicrotask(()=>{if(!media.isConnected)dispose()});
   }
   media.removeEventListener('timeupdate',time);
   media.removeEventListener('ended',end);
   media.removeEventListener('error',error);
   media.removeEventListener('waiting',waiting);
   media.removeEventListener('playing',playing);
   media.removeEventListener('pause',playing);
  }
  states.set(screen,{stop});
  if(mobileMovieStart)guardPlayingFilm(false);
  observer=new MutationObserver(()=>{if(!media.isConnected&&states.get(screen)?.stop===stop)reset(screen)});observer.observe(screen,{childList:true});
  if(media.tagName==='VIDEO'){
   media.addEventListener('timeupdate',time);media.addEventListener('ended',end);media.addEventListener('error',error);media.addEventListener('waiting',waiting);media.addEventListener('playing',playing);media.addEventListener('pause',playing);poll=setInterval(()=>tick(media),500);
  }else{
   if(options.okTrial){
    yt=options.okTrial;tick(yt);
    if(tvOkMovie){
     let asleep=screen.classList.contains('cm-tv-asleep');
     visibilityObserver=new MutationObserver(()=>{
      const previous=asleep;
      asleep=screen.classList.contains('cm-tv-asleep');
      if(previous&&!asleep&&alive&&!ended)tick(yt);
     });
     visibilityObserver.observe(screen,{attributes:true,attributeFilter:['class']});
    }
    poll=setInterval(()=>tick(yt),400);
    fullSync(screen);return;
   }
   loadYT();const started=Date.now();
   function connect(){
    if(!alive||ended||!media.isConnected)return;
    if(!window.YT?.Player){
     if(Date.now()-started<15000)wait=setTimeout(connect,250);
     else if(mobileMovieStart&&!mobileStarted)removeFilmGuard();
     return;
    }
    try{yt=new window.YT.Player(media.id,{events:{onReady:e=>{if(!alive||ended||!media.isConnected)return;if(nativeMobile)nativePlayers.set(media,e.target);clearInterval(poll);tick(e.target);if(ended)return;poll=setInterval(()=>tick(e.target),500);if(options.playOnReady){try{e.target.playVideo()}catch(_){}}},onStateChange:e=>{if(!alive||ended||!media.isConnected)return;if(e.data===1||e.data===2)activity();if(e.data===0)finish();else tick(e.target)},onPlaybackRateChange:activity,onPlaybackQualityChange:activity,onApiChange:()=>{syncFilmCC?.(yt);if(phoneBrowser||screen.id==='screen')activity()},onError:()=>{if(alive&&media.isConnected)finish(true)}}})}catch(_){if(mobileMovieStart&&!mobileStarted)removeFilmGuard()}
   }connect();
  }
  fullSync(screen);
 }
 function resolveList(screen,frame,playlist,index,onResolved,onUnavailable){
  loadYT();let live=true,player=null,timer=null,wait=null,observer=null;
  const start=Date.now(),stop=()=>{live=false;clearInterval(timer);clearTimeout(wait);observer?.disconnect();if(player&&!frame.isConnected){try{player.destroy()}catch(_){}}};
  function fallback(){if(!live)return;stop();if(!frame.isConnected)return;onUnavailable?.();if(frame.dataset.cmWebFilm&&(frame.dataset.cmMultipart||document.body.classList.contains('cm-title-series')))return;try{if(player){player.playVideoAt(index);return}}catch(_){}if(frame.isConnected){const u=new URL(frame.src);u.searchParams.set('autoplay','1');frame.src=u.href}}
  function check(target){if(!live||!frame.isConnected)return;try{const values=target.getPlaylist();if(Array.isArray(values)&&values.length&&videoId(values[index])){stop();onResolved(values)}}catch(_){}}
  observer=new MutationObserver(()=>{if(!frame.isConnected)stop()});observer.observe(screen,{childList:true});
  function connect(){
   if(!live||!frame.isConnected)return;
   if(!window.YT?.Player){if(Date.now()-start<10000)wait=setTimeout(connect,250);else fallback();return}
   try{player=new window.YT.Player(frame.id,{events:{onReady:e=>{if(!live||!frame.isConnected)return;check(e.target);if(!live)return;try{e.target.cuePlaylist({listType:'playlist',list:playlist,index})}catch(_){}clearInterval(timer);timer=setInterval(()=>check(e.target),300)},onStateChange:e=>check(e.target),onError:()=>fallback()}});if(live)wait=setTimeout(fallback,7000)}catch(_){fallback()}
  }connect();return stop;
 }
 function prepareList(frame){const u=new URL(frame.src);if(['www.youtube.com','www.youtube-nocookie.com','youtube.com'].includes(u.hostname))frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-presentation');u.searchParams.set('enablejsapi','1');u.searchParams.set('origin',location.origin);u.searchParams.set('autoplay','0');frame.src=u.href;frame.id='cm-continuity-list-'+(++serial)}
 function attachUntracked(screen,options){
  reset(screen,true);css();
  const tools=create('div','cm-pilot-tools'),status=create('span','',''),manual=create('button','cm-pilot-next','Siguiente ›');
  status.setAttribute('role','status');status.hidden=true;manual.type='button';manual.disabled=!options.next?.();manual.onclick=()=>{const n=options.next?.();if(n)options.onNext(n)};
  tools.append(status);ensureFull(screen,tools);tools.append(manual);
  if(options.controls)options.controls.append(tools);else screen.after(tools);
  states.set(screen,{stop:()=>tools.remove()});
  return message=>{status.textContent=message;status.hidden=!message};
 }
function bindVod(screen,frame){
 if(nativeMobile||frame.dataset.cmWebFilm)return;
 const continuation=window.CineMATEContinuity;
 // Keep the shared visibility timer and mobile lock, without the legacy banners.
 frame.dataset.cmWebFilm='1';
 // Only on-demand movie and episode mounts call bindVod.
 const source=new URL(frame.src);
 const pilot=!phoneBrowser&&(
  (source.origin==='https://ok.ru'&&/^\/videoembed\/\d+$/.test(source.pathname))||
  (['https://www.youtube.com','https://www.youtube-nocookie.com'].includes(source.origin)&&/^\/embed\/[\w-]+$/.test(source.pathname))
 );
 if(pilot)frame.dataset.cmWindowFilm='1';
 const style=document.createElement('style');
 style.textContent=`
  :is(#screen,.collection-screen):has(>iframe[data-cm-web-film]) > :is(.cm-vod-brand,.cm-web-title,.cm-mobile-reveal){display:none!important}
  :is(#screen,.collection-screen).cm-pilot-expanded:has(>iframe[data-cm-web-film]){padding-bottom:0!important}
  :is(#screen,.collection-screen):has(>iframe[data-cm-web-film]):has(>.player-cover,>.cm-captain-controls) > .cm-pilot-exit{display:none!important}
  :is(#screen,.collection-screen):has(>iframe[data-cm-web-film]):not(:has(>.player-cover,>.cm-captain-controls)) > .cm-pilot-exit{top:6px;bottom:auto;background:#141921}
  :is(#screen,.collection-screen):has(>iframe[data-cm-web-film]:not([data-cm-episode-reveal])):has(>.player-cover) > :is(.cm-captain-header,.cm-captain-controls,.cm-captain-guard,.cm-desktop-share-cover){display:none!important}
  :is(#screen,.collection-screen):has(>iframe[data-cm-episode-reveal]):has(>.cm-episode-mask-leaving)>:is(.cm-captain-header,.cm-captain-controls){opacity:1!important;z-index:40!important}
 `;
 screen.append(style);

 const active=()=>frame.parentNode===screen;
 const exit=()=>{
  if(!active())return;
  const close=screen.closest('#player')?.querySelector('#close')||screen.nextElementSibling?.querySelector('.cm-view-back');
  if(close)close.click();
  else{window.CineMATEBack?.leave('collection-play');reset(screen);screen.replaceChildren();screen.hidden=true}
 };
 const clicked=e=>{
  if(!active()||!continuation?.expanded(screen)||!e.target.closest('.cm-film-full,.cm-pilot-exit,.cm-pilot-fullscreen'))return;
  e.preventDefault();e.stopImmediatePropagation();if(pilot)void toggleFull(screen);else exit();
 };
 const changed=()=>{
  if(pilot)return;
  if(!continuation?.expanded(screen))queueMicrotask(()=>{if(!continuation?.expanded(screen))exit()});
 };
 const head=screen.closest('#player')||screen;
 const escapeWindow=e=>{
  if(!active()||e.key!=='Escape'||e.repeat)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(nativeFull()===screen)void toggleFull(screen);
 };
 if(pilot){
  style.textContent+=`
   #player:has(#screen>iframe[data-cm-window-film]) .cm-fixed-movie-head,
   #player.cm-view-panel:has(#screen>iframe[data-cm-window-film])>.head,
   .collection-screen:has(>iframe[data-cm-window-film])+.cm-view-collection-tools{display:none!important}
  `;
  window.addEventListener('keydown',escapeWindow,true);
 }
 head.addEventListener('click',clicked,true);
 screen.addEventListener('cinemate:viewportchange',changed);
 const cleanup=new MutationObserver(()=>{
  if(active())return;
  cleanup.disconnect();style.remove();
  if(pilot)window.removeEventListener('keydown',escapeWindow,true);
  head.removeEventListener('click',clicked,true);
  screen.removeEventListener('cinemate:viewportchange',changed);
 });
 cleanup.observe(screen,{childList:true});
}
function attachOk(screen,frame,options){
 if(nativeMobile||!/^https:\/\/ok\.ru\/videoembed\/\d+(?:[?#]|$)/.test(frame.src))return false;
 let position=0,duration=0,volume=100,muted=false,state=2,attached=false,started=false,holdPause=false;
  const send=(action,data={})=>frame.contentWindow?.postMessage({action,...data},'https://ok.ru');
  const remote={
   getCurrentTime:()=>position,getDuration:()=>duration,getPlayerState:()=>state,
   getVolume:()=>volume,isMuted:()=>muted,
   playVideo:()=>{holdPause=false;send('play')},pauseVideo:()=>{holdPause=true;send('pause')},
   mute:()=>send('mute'),unMute:()=>send('unmute'),
   setVolume:v=>{const value=v/100;send('volume',{volume:value,value,data:value,argument:value,args:[value],position:value,seconds:value,time:value})},
   seekTo:time=>send('seek',{time}),destroy:cleanup
  };
  function cleanup(){window.removeEventListener('message',receive);watch.disconnect()}
  function receive(e){
   if(e.origin!=='https://ok.ru'||e.source!==frame.contentWindow||!frame.isConnected)return;
   let d=e.data;
   if(/CineMATE-TV\//.test(navigator.userAgent)&&location.pathname.endsWith('--drive-1ikr2EoLF7NLEZvcN07Zv2Hz03krBf4dw')&&typeof d==='string'){
    try{d=JSON.parse(d)}catch{return}
   }
   if(!d||typeof d!=='object')return;
   if(['started','resumed','playing'].includes(d.event)){if(!holdPause)state=1;started=true}
   if(d.event==='paused'){state=2;if(attached)holdPause=true}
   if(d.event==='ended'){state=0;holdPause=true;position=duration}
   if(d.event==='mute')muted=true;
   if(d.event==='unmute')muted=false;
   if(d.event==='volumechange'){
    if(Number.isFinite(d.volume))volume=Math.round(100*d.volume);
    if(typeof d.muted==='boolean')muted=d.muted;
   }
   if(Number.isFinite(d.time)&&d.time>=0)position=d.time;
   if(Number.isFinite(d.duration)&&d.duration>0)duration=d.duration;
   if(!attached&&started&&duration>0&&frame.parentNode===screen){
    attached=true;
    attach(screen,frame,{...options,film:options.film||{title:frame.title},okTrial:remote});
    if(options.offset>0)remote.seekTo(Math.min(options.offset,duration));
   }
  }
  const watch=new MutationObserver(()=>{if(frame.parentNode!==screen)cleanup()});
  watch.observe(screen,{childList:true});window.addEventListener('message',receive);
 return true;
}

function sectionPlayback(screen,frame,release){
 if(nativeMobile||!(screen.matches('.collection-screen')||document.body.classList.contains('cm-title-series')))return false;
 const u=new URL(frame.src);
 const ok=u.origin==='https://ok.ru'&&/^\/videoembed\/\d+$/.test(u.pathname);
 if(!ok&&!(['https://www.youtube.com','https://www.youtube-nocookie.com'].includes(u.origin)&&/^\/embed\/[\w-]+$/.test(u.pathname)))return false;
 bindVod(screen,frame);
 const series=document.body.classList.contains('cm-title-series')||frame.dataset.cmMultipart==='1';
 carryBars(screen,frame);
 const carrying=!!screen.querySelector(':scope > [data-cm-carry]');
 let timer,done=false;
 const ready=()=>['header','controls','guard'].every(part=>screen.querySelector(':scope > .cm-captain-'+part+':not([data-cm-carry])'));
 const start=Date.now();
 const finish=()=>{
  if(done)return;
  done=true;clearTimeout(timer);observer.disconnect();
  if(frame.parentNode===screen){
   screen.querySelectorAll(':scope > [data-cm-carry]').forEach(el=>el.remove());
   if(series||carrying)frame.dataset.cmEpisodeReveal='1';
  }
  release();
  if(frame.parentNode===screen&&(series||carrying))screen.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media:frame}}));
 };
 const check=()=>{
  if(frame.parentNode!==screen||!frame.isConnected)return finish();
  const age=Date.now()-start;
  // A missing provider event must not leave a permanent mask over manual Play.
  if(webVod&&!carrying){
   clearTimeout(timer);
   if(age<6000)timer=setTimeout(check,6000-age);
   else finish();
   return;
  }
  if(series){
   clearTimeout(timer);
   if(!ready())return;
   const remaining=(carrying?1000:4000)-age;
   if(remaining>0)timer=setTimeout(check,remaining);
   else finish();
   return;
  }
  if(screen.querySelector(':scope > .cm-captain-controls:not([data-cm-carry])')){
   clearTimeout(timer);timer=setTimeout(finish,Math.max(160,(series&&!carrying?4000:1000)-age));return;
  }
  const minimum=series||carrying?15000:6500;
  if(age<minimum&&!screen.querySelector('.cm-next-episode[data-mode="error"]')){clearTimeout(timer);timer=setTimeout(check,minimum-age);return}
  let buffering=false;
  try{buffering=window.YT?.get?.(frame.id)?.getPlayerState?.()===3}catch{}
  if((ok&&age<15000||buffering&&age<30000)&&!screen.querySelector('.cm-next-episode')){
   clearTimeout(timer);timer=setTimeout(check,400);return;
  }
  finish();
 };
 const observer=new MutationObserver(check);observer.observe(screen,{childList:true});
 if(series||webVod&&!carrying)check();else timer=setTimeout(check,6500);return true;
}
 window.CineMATEContinuity={bindVod,attachOk,sectionPlayback,okTrialReady:true,prepare,attach,reset,expanded,enterDesktopFull(screen){if(phoneBrowser||!screen?.isConnected||expanded(screen))return;ensureFull(screen,screen.closest('#player')?.querySelector('.head')||screen.nextElementSibling);if(windowFilm(screen)){
  screen.classList.add('cm-pilot-theater');
  document.documentElement.classList.add('cm-continuity-theater-open');
  fullSync(screen);
  if(navigator.userActivation?.isActive)void toggleFull(screen);
  return;
 }if(navigator.userActivation?.isActive)void toggleFull(screen);else theater(screen,true)},resolveList,prepareList,attachUntracked,ensureFull,ownFullscreen,mobileEnter,phoneBrowser,mobileBack,mobileExit,nativePlayer:media=>nativePlayers.get(media)};
})();


/* Keep the original player and controls; only lock the viewing viewport. */
(function(){
 'use strict';
 if(window.CineMATEFixedViewport)return;
 window.CineMATEFixedViewport=true;
 const style=document.createElement('style');
 style.textContent=`
 html.cm-view-lock,html.cm-view-lock body{overflow:hidden!important;overscroll-behavior:none!important}

 /* One visible, native TokyVideo player on the title page. */
 html .cinema #player.cm-view-panel #screen>iframe[data-toky-preview]{
  position:absolute!important;inset:46% auto auto 50%!important;transform:translate(-50%,-50%)!important;
  width:34%!important;height:auto!important;aspect-ratio:16/9;z-index:5;border:0;border-radius:10px;background:#101114
 }
 .cinema #screen .cm-toky-cover .player-cover-mate{display:none}
 .cinema #screen .cm-toky-cover .player-cover-details{top:77%;bottom:auto}
 html.cm-phone-vod .cinema #player.cm-view-panel #screen .cm-toky-cover{
  display:block!important;position:relative!important;height:100%!important;overflow:hidden!important
 }
 html.cm-phone-vod .cinema #screen .cm-toky-cover .player-cover-brand{position:absolute;top:4%}
 html.cm-phone-vod .cinema #screen .cm-toky-cover .player-cover-details{position:absolute;left:10%;right:10%;top:78%}
 html.cm-phone-vod .cinema #screen .cm-toky-cover :is(.cm-title-info,.cm-title-similar){display:none}
 html.cm-phone-vod .cinema #player.cm-view-panel #screen>iframe[data-toky-preview]{width:48%!important;max-height:59%!important}
 /* Phone VOD has only a title view and an edge-to-edge player. */
 html.cm-phone-vod .cinema #player.cm-view-panel:has(#screen>:is(iframe:not([data-toky-preview]),video))>.head,
 html.cm-phone-vod .cinema .cm-view-collection-tools,
 html.cm-phone-vod .cinema #player.cm-view-panel .head .cm-pilot-fullscreen{display:none!important}
 html.cm-phone-vod .cinema #player.cm-view-panel #screen.cm-phone-browser-view:has(>iframe:not([data-toky-preview]),>video),
 html.cm-phone-vod .cinema .collection-screen.cm-view-collection:not([hidden]){
  position:fixed!important;inset:0 auto auto 0!important;width:var(--cm-phone-w,100dvw)!important;height:var(--cm-phone-h,100dvh)!important;
  box-sizing:border-box!important;margin:0!important;min-height:0!important;
  max-width:none!important;max-height:none!important;z-index:2147483646!important;overflow:hidden!important
 }
 @media (orientation:portrait){
  html.cm-phone-vod .cinema #player.cm-view-panel:not([hidden]):has(#screen>:is(iframe:not([data-toky-preview]),video)),
  html.cm-phone-vod .cinema .collection-screen.cm-view-collection:not([hidden]):has(>iframe:not([data-toky-preview]),>video){
   position:fixed!important;inset:0 auto auto 0!important;box-sizing:border-box;
   width:var(--cm-phone-h,100dvh)!important;height:var(--cm-phone-w,100dvw)!important;max-height:none!important;max-width:none!important;
   margin:0!important;transform-origin:top left!important;transform:translateX(var(--cm-phone-w,100dvw)) rotate(90deg)!important
  }
  html.cm-phone-vod .cinema #player.cm-view-panel #screen.cm-phone-browser-view:has(>iframe:not([data-toky-preview]),>video){width:100%!important;height:100%!important}
  html.cm-phone-vod .cinema #player.cm-view-panel #screen:has(>.cm-detail-cover:not(.player-cover-transition)){overflow:auto!important}
  html.cm-phone-vod .cinema #screen .cm-detail-cover:not(.player-cover-transition){min-height:100%!important}
  html.cm-phone-vod .cinema .cm-detail-intro .cm-title-layout{grid-template-columns:1fr 1fr 1fr;align-items:center;padding:10px}
  html.cm-phone-vod .cinema .cm-detail-intro .cm-title-layout>:is(.cm-title-info,.cm-title-center,.cm-title-similar){grid-row:1;max-height:75dvw;overflow:auto}
 }
 /* Fixed title detail, not the browsing catalog. Episode navigation remains horizontal. */
 html:has(body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))){height:100%;overflow:hidden!important;overscroll-behavior:none}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)){box-sizing:border-box;height:100vh!important;height:100dvh!important;min-height:0!important;max-height:100dvh;display:flex!important;flex-direction:column;overflow:hidden!important;overscroll-behavior:none}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>.masthead{flex:0 0 auto}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>footer{display:none!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>main{flex:1 1 0;min-height:0!important;display:flex;flex-direction:column;overflow:hidden;margin-top:0!important;margin-bottom:0!important;padding-bottom:0!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>.mobile-nav{flex:0 0 auto;position:relative!important;inset:auto!important}
 body.cm-title-series>main>#hero:not([hidden]){flex:1 1 0;min-height:0!important;height:auto!important;max-height:none!important;margin-top:clamp(5px,1.3vh,18px);display:flex!important;align-items:center}
 body.cm-title-series>main>#hero[hidden]{display:none!important}
 body.cm-title-series .series-content{flex:0 0 auto;min-height:0!important;width:100%;box-sizing:border-box;padding-block:0 clamp(5px,1vh,12px)!important;margin:0 auto!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-episodes,.collection-episodes){margin:clamp(5px,1.3vh,14px) 0 0!important;min-height:0}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-episodes,.collection-episodes) h2{font-size:clamp(17px,3vh,27px);margin:0 0 3px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-episodes,.collection-episodes) .hero-meta{margin:0 0 5px!important;font-size:clamp(11px,1.8vh,14px)}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-grid,.collection-episode-rail).shelf-rail{grid-auto-columns:min(clamp(108px,17vw,255px),max(85px,28dvh))!important;grid-auto-rows:auto;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-grid,.collection-episode-rail).shelf-rail::-webkit-scrollbar{display:none}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-card,.collection-episode-card) strong{font-size:clamp(11px,1.8vh,15px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-duration,.collection-episode-duration){font-size:clamp(10px,1.6vh,13px)}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.season-selector,.collection-episodes>.shelf-actions,#collectionDetail>.shelf-actions){margin:4px 0!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.season-selector h2,.collection-episodes>.shelf-actions h2){font-size:clamp(14px,2.4vh,22px);margin:0 0 3px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.season-links,#collectionDetail>.shelf-actions,.collection-episodes>.shelf-actions){display:flex;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;min-width:0}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.season-choice,.shelf-actions>a,.shelf-actions>button){flex-shrink:0;min-height:30px;padding:4px 12px;font-size:clamp(11px,1.8vh,15px)}
 body[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)>main{padding-top:clamp(5px,1.3vh,18px)!important}
 body[data-collection] #collectionDetail:not([hidden]):has(>.collection-intro){display:flex;flex-direction:column;flex:1 1 0;min-height:0;overflow:hidden}
 body[data-collection] #collectionDetail>.collection-intro{flex:1 1 0;min-height:0!important;margin:0!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero .hero-content,.collection-intro-copy){box-sizing:border-box;padding-block:clamp(8px,3vh,38px)!important;min-height:0}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero h1,.collection-intro-copy .collection-detail-title){font-size:clamp(24px,5.7vh,58px)!important;line-height:1.06;margin:0 0 clamp(4px,1vh,12px)!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero,.collection-intro) .hero-meta{font-size:clamp(11px,2vh,16px);margin:0 0 5px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero,.collection-intro) .hero-synopsis{font-size:clamp(12px,2vh,16px);line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:0 0 8px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .hero-actions{margin-top:7px!important}
 @media(max-height:810px){
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .nav{min-height:0!important;padding-block:5px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .brand-mark{width:clamp(40px,8vh,70px)!important;height:clamp(44px,8.5vh,76px)!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .logo span{font-size:clamp(27px,5.5vh,49px)!important}
 }
 @media(max-width:600px){
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .nav{min-height:0!important;padding-block:5px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .brand-mark{width:54px!important;height:59px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .logo span{font-size:33px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .mobile-nav{padding-block:6px calc(6px + env(safe-area-inset-bottom))!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-grid,.collection-episode-rail).shelf-rail{grid-auto-columns:clamp(115px,48vw,205px)!important}
 }
 @media(max-height:470px){
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .brand-mark{width:32px!important;height:35px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .masthead .logo span{font-size:26px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero .hero-content,.collection-intro-copy){padding-block:4px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero,.collection-intro) .hero-synopsis{-webkit-line-clamp:1;font-size:11px;margin-bottom:3px!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero h1,.collection-intro-copy .collection-detail-title){font-size:clamp(18px,5vh,27px)!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero,.collection-intro) .primary{padding:4px 12px;min-height:28px;font-size:12px}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-grid,.collection-episode-rail).shelf-rail{grid-auto-columns:min(140px,23dvh)!important}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-episodes,.collection-episodes) h2{font-size:15px}
 body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) .mobile-nav{display:none!important}
 }


 /* Portrait title detail: bound the preview to the viewport and keep
    episode scrolling local. Playback still uses the original view lock. */
 @media(max-width:800px) and (orientation:portrait){
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))):has(body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))){width:100%;max-width:100%;overflow:hidden!important}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)){width:100%;max-width:100%;min-width:0;overflow:hidden!important}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>main{align-self:stretch;box-sizing:border-box;width:100%;max-width:100%;min-width:0;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-x:none;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro))>.mobile-nav{box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:0 0 auto}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body.cm-title-series>main>#hero:not([hidden]){flex:1 0 auto;min-height:220px!important;width:calc(100% - 24px);max-width:calc(100% - 24px)}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body.cm-title-series .series-content{min-width:0;max-width:100%;flex:0 0 auto}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body[data-collection] #collectionDetail:not([hidden]):has(>.collection-intro){width:100%;max-width:100%;min-width:0;flex:1 0 auto;overflow:visible}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body[data-collection] #collectionDetail>.collection-intro{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:220px!important;flex:1 0 auto}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero .hero-content,.collection-intro-copy){width:100%;max-width:100%;min-width:0}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero h1,.collection-intro-copy .collection-detail-title){font-size:clamp(28px,8.5vw,44px)!important;max-width:100%;white-space:normal;overflow-wrap:anywhere}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-hero,.collection-intro) :is(.hero-meta,.hero-synopsis){max-width:100%;white-space:normal;overflow-wrap:anywhere}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.series-episodes,.collection-episodes,.shelf-frame){width:100%;max-width:100%;min-width:0;flex:0 0 auto}
 html:not(.cm-view-lock):where(:not(:has(body.cm-landscape-preview))) body:is(.cm-title-series,[data-collection]:has(#collectionDetail:not([hidden])>.collection-intro)) :is(.episode-grid,.collection-episode-rail).shelf-rail{box-sizing:border-box;width:100%;max-width:100%;min-width:0;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain;touch-action:pan-x pan-y}
 }

 /* The preview class also covers phones rotated inside a portrait viewport. */
 .cm-preview-back,.cm-preview-explore{display:none!important}
 @media (pointer:coarse), (orientation:portrait){
 html:not(.cm-view-lock) body.cm-landscape-preview{width:100%;max-width:100%;min-width:0;overflow:hidden!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead{position:relative;flex:0 0 auto;z-index:30;width:100%;max-width:100%;overflow:visible}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead>.nav{position:relative;display:flex!important;flex-direction:row!important;align-items:center;justify-content:flex-start;gap:12px!important;width:100%;max-width:none;min-height:46px!important;padding:4px 14px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead .logo{order:0;flex:0 0 auto;gap:6px}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead .brand-mark{width:32px!important;height:35px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead .logo span{font-size:clamp(22px,3.4vw,30px)!important;letter-spacing:-.6px}
 html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-back,html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-explore{display:inline-flex!important;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:5px 8px;color:var(--text);background:transparent;border:0;text-decoration:none;font:600 clamp(12px,1.8vw,15px)/1.2 system-ui;white-space:nowrap}
 html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-back{order:1}
 html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-explore{order:2;margin-left:auto}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead .header-menu{display:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu{display:flex!important;position:absolute!important;inset:100% 10px auto auto!important;width:min(320px,calc(100vw - 20px))!important;max-width:calc(100vw - 20px)!important;max-height:calc(100dvh - 58px);flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;justify-content:flex-start!important;gap:3px!important;overflow-y:auto;overflow-x:hidden;padding:8px;margin:0!important;background:#191e26;border:1px solid #414956;border-radius:9px;box-shadow:0 12px 36px #0009;z-index:35}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu::before{display:none!important;content:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu>*{order:0!important;flex:0 0 auto!important;min-width:0!important;width:100%!important;margin:0!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu>.genre-menu{display:grid!important;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:3px}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu>a,html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu>.genre-menu>a{padding:7px 8px}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu .genre-menu-panel:not([hidden]){position:static!important;inset:auto!important;transform:none!important;grid-column:1/-1;width:100%!important;min-width:0!important;max-width:100%!important;max-height:none!important;overflow:visible!important;white-space:normal;box-shadow:none;margin:0 0 4px}
 html:not(.cm-view-lock) body.cm-landscape-preview>.masthead.cm-preview-open .header-menu .genre-menu-panel[hidden]{display:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>.mobile-nav{display:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview>main{width:100%;max-width:100%;min-width:0;box-sizing:border-box;padding:8px 12px 10px!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-x:none}
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series>main{display:grid!important;grid-template-columns:minmax(0,42fr) minmax(0,58fr);grid-template-rows:minmax(160px,1fr);gap:12px;align-items:stretch}
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series>main>#hero:not([hidden]){grid-column:1;width:100%;max-width:100%;min-width:0;min-height:0!important;height:100%!important;margin:0!important;border-radius:10px;overflow:hidden;align-items:center}
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series .series-content{grid-column:2;width:100%;max-width:100%;min-width:0;min-height:0;overflow-y:auto;overflow-x:hidden;margin:0!important;padding:4px 0 0!important}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection]>main{padding:8px 12px 10px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail:not([hidden]):has(>.collection-intro){display:grid!important;grid-template-columns:minmax(0,42fr) minmax(0,58fr);grid-template-rows:auto minmax(0,1fr);gap:4px 12px;min-width:0;max-width:100%;width:100%;min-height:160px;flex:1 0 auto;overflow:visible;margin:0}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail>.collection-intro{grid-column:1;grid-row:1/3;width:100%;max-width:100%;min-width:0;min-height:160px!important;align-items:center;margin:0!important;border-radius:10px}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail>.shelf-actions{grid-column:2;grid-row:1;min-width:0;max-width:100%;overflow-x:auto}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail>.collection-episodes{grid-column:2;grid-row:2;min-width:0;max-width:100%;overflow-y:auto;overflow-x:hidden}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail:not(:has(>.shelf-actions))>.collection-episodes{grid-row:1/3}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail:not(:has(>.collection-episodes)){grid-template-columns:minmax(0,1fr)}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail:not(:has(>.collection-episodes))>.collection-intro{grid-column:1;grid-row:1/3}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-hero .hero-content,.collection-intro-copy){box-sizing:border-box;width:100%;max-width:100%;min-width:0;padding:clamp(10px,3vh,24px) 16px!important;max-height:100%;overflow-y:auto}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-hero h1,.collection-intro-copy .collection-detail-title){font-size:clamp(22px,3.5vw,38px)!important;line-height:1.1;max-width:100%;white-space:normal;overflow-wrap:anywhere;margin:0 0 8px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-hero,.collection-intro) .hero-meta{font-size:clamp(12px,1.8vw,15px);max-width:100%;white-space:normal;overflow-wrap:anywhere;margin:0 0 8px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-hero,.collection-intro) .hero-synopsis{font-size:clamp(11px,1.6vw,14px);-webkit-line-clamp:2;max-width:100%;margin-bottom:8px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-hero,.collection-intro) .primary{padding:8px 14px;min-height:36px;font-size:clamp(12px,1.7vw,15px)}
 html:not(.cm-view-lock) body.cm-landscape-preview .series-hero .hero-art{left:0;width:100%;opacity:.65}
 html:not(.cm-view-lock) body.cm-landscape-preview .series-hero:after{display:block;background:linear-gradient(90deg,#16181ce8,#16181c55)}
 html:not(.cm-view-lock) body.cm-landscape-preview .collection-intro-art{width:100%;opacity:.65}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes){margin:4px 0 0!important;min-width:0;width:100%;max-width:100%}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes) h2{font-size:clamp(19px,2.7vw,27px);margin-bottom:8px!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes) .shelf-frame{width:100%;max-width:100%;min-width:0}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.episode-grid,.collection-episode-rail).shelf-rail{box-sizing:border-box;width:100%;max-width:100%;min-width:0;grid-auto-columns:max(100px,calc((100% - 2 * var(--rail-gap))/3))!important;--rail-gap:9px;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain;touch-action:pan-x pan-y}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.episode-card,.collection-episode-card) strong{font-size:clamp(12px,1.7vw,15px);white-space:normal;overflow-wrap:anywhere}
 }

 /* Landscape episode grid: fill the right panel, with a local scroll for all episodes. */
 .cm-preview-all{display:none!important}
 @media (pointer:coarse), (orientation:portrait){
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series .series-content{display:flex;flex-direction:column;overflow:hidden}
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series .series-content>.season-selector:not([hidden]){flex:0 0 auto}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail:not([hidden]):has(>.collection-intro){flex:1 1 0;min-height:0;overflow:hidden;grid-template-rows:auto minmax(0,1fr)}
 html:not(.cm-view-lock) body.cm-landscape-preview[data-collection] #collectionDetail>.collection-intro{min-height:0!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes){display:flex;flex-direction:column;min-height:0;overflow:hidden!important;gap:5px}
 html:not(.cm-view-lock) body.cm-landscape-preview.cm-title-series .series-episodes{flex:1 1 0}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes)>:not(.shelf-frame):not(.cm-preview-all){flex:0 0 auto}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes) .shelf-frame{flex:1 1 0;min-height:0;overflow:hidden}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.series-episodes,.collection-episodes) .shelf-arrow{display:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.episode-grid,.collection-episode-rail).shelf-rail{display:grid!important;grid-template-columns:repeat(var(--cm-grid-cols,4),minmax(0,1fr))!important;grid-auto-flow:row!important;grid-auto-columns:auto!important;grid-template-rows:none!important;grid-auto-rows:max-content!important;gap:8px!important;padding:2px!important;height:100%;min-height:0;align-content:start;align-items:start;overflow-x:hidden!important;overflow-y:auto!important;scroll-snap-type:none!important;touch-action:pan-y;overscroll-behavior:contain;cursor:auto}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.episode-card,.collection-episode-card){width:100%;min-width:0;cursor:pointer}
 html:not(.cm-view-lock) body.cm-landscape-preview :is(.episode-card,.collection-episode-card) strong{font-size:clamp(11px,1.7vw,14px);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px}
 html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-overflow{display:none!important}
 html:not(.cm-view-lock) body.cm-landscape-preview .cm-preview-all:not([hidden]){display:flex!important;flex:0 0 32px;min-height:32px;align-items:center;justify-content:center;width:100%;padding:4px 8px;background:#252932;border:1px solid #76674e;border-radius:7px;color:#e6c58a;font:600 13px/1.2 system-ui,sans-serif;cursor:pointer}
 }

 html.cm-phone-vod:not(.cm-view-lock) body.cm-title-series.cm-landscape-preview>main{
  flex:1 1 0!important;min-height:0!important;height:auto!important;grid-template-rows:minmax(0,1fr)!important
 }
 html.cm-phone-vod:not(.cm-view-lock) body.cm-title-series.cm-landscape-preview>main>#hero.cm-detail-intro:not([hidden]){
  min-height:0!important;max-height:100%;overflow:auto!important;overscroll-behavior:contain;align-items:flex-start;scrollbar-width:none
 }
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview #hero .cm-title-layout{
  display:flex!important;flex-direction:column;align-items:stretch;gap:10px;min-height:100%;padding:10px!important
 }
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview #hero .cm-title-center{
  order:-1;flex:none;gap:4px;max-height:none;overflow:visible
 }
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview #hero .cm-title-play-area{
  height:clamp(64px,25vmin,124px)
 }
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview #hero h1{
  font-size:clamp(17px,5.5vmin,24px)!important;line-height:1.1;margin:3px 0!important
 }
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview #hero :is(.cm-title-info,.cm-title-similar){
  max-height:none;overflow:visible;flex:none
 }
 
 html.cm-phone-vod:not(.cm-view-lock) body.cm-title-series.cm-landscape-preview .series-content .series-episodes #episodeGrid.shelf-rail{
  overflow-y:auto!important;overflow-x:hidden!important;touch-action:pan-y!important;scrollbar-width:none
 }

 html.cm-phone-vod body.cm-title-series.cm-landscape-preview .series-episodes h2{font-size:18px!important;line-height:1.1}
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview .series-episodes .hero-meta{font-size:12px!important;line-height:1.2}
 html.cm-phone-vod body.cm-title-series.cm-landscape-preview .cm-preview-all:not([hidden]){min-height:38px;flex-basis:38px}
  .cinema #player.cm-view-panel{position:fixed!important;inset:0!important;z-index:2147483000!important;width:100%!important;max-width:none!important;height:100vh!important;height:100dvh!important;max-height:none!important;margin:0!important;box-sizing:border-box!important;border:0!important;border-radius:0!important;padding:0!important;display:flex!important;flex-direction:column;overflow:hidden;background:#000!important}
 .cinema #player.cm-view-panel[hidden]{display:none!important}
 .cinema #player.cm-view-panel>.head{flex:0 0 auto;margin:0!important;padding:8px max(12px,env(safe-area-inset-right)) 8px max(12px,env(safe-area-inset-left));background:#191c22;gap:8px;min-width:0}
 .cinema #player.cm-view-panel>.head h2{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:clamp(15px,2vw,22px)}
 .cinema #player.cm-view-panel>#screen{flex:1 1 0;min-height:0!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important;margin:0!important;border-radius:0!important;background:#000!important}
 .cinema #player.cm-view-panel>:not(.head):not(#screen){display:none!important}
 .cinema .collection-screen.cm-view-collection:not([hidden]):not(.cm-pilot-expanded){position:fixed!important;inset:var(--cm-view-top,52px) 0 0!important;z-index:2147483000!important;width:100%!important;height:auto!important;max-height:none!important;max-width:none!important;aspect-ratio:auto!important;margin:0!important;border-radius:0!important;background:#000!important}
 .cinema .cm-view-panel #screen:not(.cm-pilot-expanded)>iframe,.cinema .cm-view-panel #screen:not(.cm-pilot-expanded)>video,.cinema .cm-view-collection:not(.cm-pilot-expanded)>iframe,.cinema .cm-view-collection:not(.cm-pilot-expanded)>video{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;display:block;object-fit:contain;border:0}
 .cinema .cm-view-collection-tools{position:fixed!important;top:0;left:0;right:0;z-index:2147483001!important;min-height:64px;box-sizing:border-box;padding:8px max(18px,env(safe-area-inset-right)) 8px max(18px,env(safe-area-inset-left))!important;background:linear-gradient(115deg,#10171e,#112525 54%,#10171e);border-bottom:1px solid #37504d;display:flex!important;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:clamp(7px,1vw,16px);color:#f7f5f1}
 .cinema .cm-view-collection-tools>.cm-view-brand{display:flex;align-items:center;gap:12px;margin-right:auto;min-width:0;white-space:nowrap}
 .cinema .cm-view-brand>img{width:46px;height:46px;object-fit:contain;flex:none}
 .cinema .cm-view-brand>strong{font:750 clamp(20px,2.2vw,30px)/1 system-ui,sans-serif;letter-spacing:-.7px;color:#f7f5f1}
 .cinema .cm-view-brand>strong b{color:#e6bd7b}
 .cinema .cm-view-brand>span{border-left:1px solid #8c8271;padding-left:12px;font:italic 500 clamp(15px,1.5vw,21px)/1.2 system-ui,sans-serif;color:#e8e5dd;overflow:hidden;text-overflow:ellipsis}
 .cinema .cm-view-collection-tools>button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;box-sizing:border-box;padding:8px clamp(12px,1.25vw,20px);border:1px solid #647371;border-radius:999px;background:#151f24b8;color:#f7f5f1;white-space:nowrap;font:650 clamp(14px,1.2vw,17px)/1.15 system-ui,sans-serif;cursor:pointer;transition:background .18s,border-color .18s}
 .cinema .cm-view-collection-tools>button:not(:disabled):hover{background:#26383b;border-color:#e6bd7b}
 .cinema .cm-view-collection-tools>button:focus-visible{outline:2px solid #e6bd7b;outline-offset:2px}
 .cinema .cm-view-collection-tools>button:disabled{opacity:.4;cursor:default}
 .cinema .cm-view-collection-tools>.cm-view-back::before{content:'';width:9px;height:9px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-left:3px}
 .cinema .cm-view-collection-tools>.cm-pilot-auto::before{content:'';width:20px;height:20px;flex:none;border:1px solid currentColor;border-radius:50%;background:linear-gradient(90deg,transparent 35%,currentColor 35%,currentColor 43%,transparent 43%,transparent 57%,currentColor 57%,currentColor 65%,transparent 65%);box-sizing:border-box}
 .cinema .cm-view-collection-tools>.cm-pilot-auto[aria-pressed='true']{border-color:#d8ad52;color:#f5ce85;background:#392c1b55}
 .cinema .cm-view-collection-tools>.cm-pilot-auto[aria-pressed='true']::before{background:#e6bd7b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath fill='%23151f24' d='M5 3l8 5-8 5z'/%3E%3C/svg%3E") center/12px 12px no-repeat;border:0}
 @media(max-width:980px){.cinema .cm-view-brand>span{display:none}.cinema .cm-view-collection-tools{gap:7px;padding-inline:10px!important}.cinema .cm-view-collection-tools>button{padding-inline:12px}}
 @media(max-width:720px){.cinema .cm-view-brand>strong{display:none}.cinema .cm-view-brand>img{width:34px;height:38px}.cinema .cm-view-collection-tools{min-height:52px;padding-block:5px!important}.cinema .cm-view-collection-tools>button{min-height:40px;font-size:13px;padding:6px 10px;gap:5px}}
 @media(max-width:520px){.cinema .cm-view-collection-tools>.cm-view-brand{flex:0 0 auto;margin-right:0}.cinema .cm-view-collection-tools>button{flex:1 1 auto}.cinema .cm-view-collection-tools>.cm-pilot-auto{order:2}.cinema .cm-view-collection-tools>.cm-pilot-next{order:3}}
 .cinema #player.cm-view-panel #screen.cm-pilot-theater,.cinema .collection-screen.cm-view-collection.cm-pilot-theater{z-index:2147483646!important;inset:0!important;height:100dvh!important}
 `;
 document.head.append(style);
 let active=null,panel=null,tools=null,back=null,brand=null,ownTools=false,resize=null,queued=false;
 const root=document.documentElement;
 const landscapePreview=matchMedia('(orientation:landscape) and (max-height:600px) and (max-width:1200px) and (pointer:coarse)');
 let previewHeader=null,previewToggle=null;
 let previewGridFrame=0,previewGrid=null,previewGridObserver=null,previewAll=null,previewExpanded=false;
 function episodeCapacity(height,rowHeight,gap,columns){return Math.max(1,Math.floor((Math.max(0,height)+gap)/(Math.max(1,rowHeight)+gap)))*columns}
 function resetPreviewGrid(){
  previewGridObserver?.disconnect();previewGridObserver=null;
  if(previewGrid){previewGrid.style.removeProperty('--cm-grid-cols');for(const item of previewGrid.children)item.classList.remove('cm-preview-overflow')}
  previewAll?.remove();previewAll=null;previewGrid=null;previewExpanded=false;
 }
 function queuePreviewGrid(){
  if(!previewGridFrame)previewGridFrame=requestAnimationFrame(()=>{previewGridFrame=0;layoutPreviewGrid()});
 }

 function layoutPreviewGrid(){
  if(!document.body.classList.contains('cm-landscape-preview')||document.documentElement.classList.contains('cm-view-lock')){if(previewGrid)resetPreviewGrid();return}
  const rail=document.querySelector('.series-episodes:not([hidden]) .episode-grid.shelf-rail,.collection-episodes:not([hidden]) .collection-episode-rail.shelf-rail');
  if(!rail||!rail.getClientRects().length){if(previewGrid)resetPreviewGrid();return}
  const frame=rail.closest('.shelf-frame'),section=frame?.parentElement;if(!frame||!section)return;
  if(rail!==previewGrid){
   resetPreviewGrid();previewGrid=rail;rail.scrollLeft=0;rail.scrollTop=0;
   previewAll=document.createElement('button');previewAll.type='button';previewAll.className='cm-preview-all';previewAll.hidden=true;previewAll.setAttribute('aria-expanded','false');
   previewAll.addEventListener('click',()=>{previewExpanded=!previewExpanded;layoutPreviewGrid();rail.scrollTop=0});
   section.append(previewAll);
   if(window.ResizeObserver){previewGridObserver=new ResizeObserver(queuePreviewGrid);previewGridObserver.observe(section);previewGridObserver.observe(frame)}
  }
  const items=[...rail.children].filter(item=>item.matches('.episode-card,.collection-episode-card'));
  if(!items.length){if(!previewAll.hidden)previewAll.hidden=true;return}
  const columns=Math.max(2,Math.min(4,Math.floor((frame.clientWidth+8)/108)));
  rail.style.setProperty('--cm-grid-cols',String(columns));
  items[0].classList.remove('cm-preview-overflow');
  const gap=8,rowHeight=items[0].offsetHeight;
  if(!rowHeight||!frame.clientHeight)return;
  const available=frame.clientHeight+(previewAll.hidden?0:previewAll.offsetHeight+5)-4;
  const full=episodeCapacity(available,rowHeight,gap,columns);
  const hasMore=items.length>full;
  const limit=hasMore?episodeCapacity(available-(document.body.matches(".cm-title-series")&&root.classList.contains("cm-phone-vod")?43:37),rowHeight,gap,columns):full;
  const showAll=previewExpanded||!hasMore;
  for(let i=0;i<items.length;i++)items[i].classList.toggle('cm-preview-overflow',!showAll&&i>=limit);
  if(previewAll.hidden===hasMore)previewAll.hidden=!hasMore;
  const label=previewExpanded?'Ver menos episodios':'Ver todos los episodios ('+items.length+') ›';
  if(previewAll.textContent!==label)previewAll.textContent=label;
  previewAll.setAttribute('aria-expanded',String(previewExpanded&&hasMore));
  if(!hasMore)previewExpanded=false;
 }
 window.addEventListener('resize',queuePreviewGrid,{passive:true});

 function closePreviewMenu(){previewHeader?.classList.remove('cm-preview-open');previewToggle?.setAttribute('aria-expanded','false')}
 function syncPreview(playing=false){
  const body=document.body,series=body.classList.contains('cm-title-series'),collection=body.dataset.collection;
  const detail=series||Boolean(collection&&body.querySelector('#collectionDetail:not([hidden])>.collection-intro'));
  const enabled=detail&&landscapePreview.matches&&!playing&&!root.classList.contains('cm-phone-sheet');
  body.classList.toggle('cm-landscape-preview',enabled);
  if(!enabled){closePreviewMenu();if(previewGrid)resetPreviewGrid();return}
  queuePreviewGrid();
  if(previewHeader)return;
  const header=body.querySelector('.masthead');
  const nav=header?.querySelector('.nav'),menu=header?.querySelector('.header-menu');if(!nav||!menu)return;
  previewHeader=header;
  const section=series?'series':collection,labels={series:'Series',infantil:'Infantil',documentales:'Documentales',musica:'Música'};
  const back=document.createElement('a');back.className='cm-preview-back';back.href='/'+section+'.html';back.textContent='‹ Volver a '+(labels[section]||'Explorar');
  previewToggle=document.createElement('button');previewToggle.type='button';previewToggle.className='cm-preview-explore';previewToggle.textContent='Explorar ☰';previewToggle.setAttribute('aria-expanded','false');
  if(!menu.id)menu.id='cm-preview-navigation';previewToggle.setAttribute('aria-controls',menu.id);
  previewToggle.addEventListener('click',()=>{const open=header.classList.toggle('cm-preview-open');previewToggle.setAttribute('aria-expanded',String(open))});
  nav.append(back,previewToggle);
  document.addEventListener('pointerdown',e=>{if(!header.contains(e.target))closePreviewMenu()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&header.classList.contains('cm-preview-open')){e.preventDefault();closePreviewMenu();previewToggle.focus({preventScroll:true})}});
 }
 landscapePreview.addEventListener('change',()=>syncPreview(Boolean(active)));
 function clean(){
  resize?.disconnect();resize=null;back?.remove();back=null;brand?.remove();brand=null;
  if(tools){tools.classList.remove('cm-view-collection-tools');if(ownTools)tools.remove()}
  tools=null;
  if(active)window.CineMATEContinuity?.reset(active);ownTools=false;active?.classList.remove('cm-view-collection');panel?.classList.remove('cm-view-panel');
  active=null;panel=null;root.classList.remove('cm-view-lock');root.style.removeProperty('--cm-view-top');
 }
 function collectionTools(screen){
  let t=screen.nextElementSibling;
  if(!t?.classList.contains('cm-pilot-tools'))t=null;
  if(t===tools&&tools?.isConnected){if(!t.querySelector('.cm-pilot-fullscreen'))window.CineMATEContinuity?.ensureFull(screen,t);return;}
  if(tools){resize?.disconnect();back?.remove();brand?.remove();tools.classList.remove('cm-view-collection-tools');if(ownTools)tools.remove()}
  ownTools=!t;
  if(!t){t=document.createElement('div');t.className='cm-pilot-tools';screen.after(t)}
  tools=t;t.classList.add('cm-view-collection-tools');
  back=document.createElement('button');back.type='button';back.className='cm-view-back';back.textContent='Volver';back.onclick=()=>{window.CineMATEBack?.leave('collection-play');window.CineMATEContinuity?.reset(screen);screen.replaceChildren();screen.hidden=true;clean()};
  brand=document.createElement('div');brand.className='cm-view-brand';
  const logo=document.createElement('img');logo.src='/mate-transparent-icon.webp';logo.alt='';logo.draggable=false;
  const word=document.createElement('strong');word.append('Cine');const gold=document.createElement('b');gold.textContent='MATE';word.append(gold);
  const section=document.createElement('span');section.textContent=({musica:'Música',documentales:'Documentales',infantil:'Infantil'})[document.body.dataset.collection]||'Series';
  brand.append(logo,word,section);t.prepend(brand,back);
  if(!t.querySelector('.cm-pilot-fullscreen'))window.CineMATEContinuity?.ensureFull(screen,t);
  const measure=()=>{if(tools===t)root.style.setProperty('--cm-view-top',Math.ceil(t.getBoundingClientRect().height)+'px')};
  measure();if(window.ResizeObserver){resize=new ResizeObserver(measure);resize.observe(t)}
 }
 let desktopPlaybackMedia=null;
 function sync(){
  queued=false;
  const candidates=[...document.querySelectorAll('body.cinema #player:not([hidden]) #screen,body.cinema .collection-screen:not([hidden])')];
  const screen=candidates.find(s=>!s.hidden&&!s.closest('[hidden]')&&(s.querySelector(':scope > iframe,:scope > video')||(document.body.classList.contains('film-detail')&&s.id==='screen'&&s.querySelector(':scope > .player-cover'))));
  syncPreview(Boolean(screen));
  if(!screen){desktopPlaybackMedia=null;if(active)clean();return}
  const changed=active!==screen;
  if(changed){clean();active=screen;panel=screen.closest('#player');root.classList.add('cm-view-lock');if(panel)panel.classList.add('cm-view-panel');else screen.classList.add('cm-view-collection')}
  if(!panel)collectionTools(screen);
  if(window.CineMATEContinuity?.phoneBrowser&&(!root.classList.contains('cm-native-mobile')||screen.querySelector(':scope > iframe,:scope > video')))window.CineMATEContinuity.mobileEnter(screen);
  else if(!window.CineMATEContinuity?.phoneBrowser&&screen.querySelector(':scope > iframe:not([data-toky-preview]),:scope > video')&&desktopPlaybackMedia!==screen.querySelector(':scope > iframe,:scope > video')){desktopPlaybackMedia=screen.querySelector(':scope > iframe,:scope > video');window.CineMATEContinuity?.enterDesktopFull(screen);}
 }
 function schedule(){if(!queued){queued=true;queueMicrotask(sync)}}
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active&&!document.fullscreenElement&&!document.webkitFullscreenElement&&!active.classList.contains('cm-pilot-theater')&&!e.defaultPrevented){if(panel)panel.querySelector('#close')?.click();else back?.click()}});
 schedule();
})();


/* CineMATE VOD: independent, non-interactive, six-second brand panel.
   Provider frames retain their native controls; TV is never targeted. */
(function(){
 'use strict';
 if(window.CineMATEVodBrand||!document.body.classList.contains('cinema')||document.body.classList.contains('cm-tv'))return;
 window.CineMATEVodBrand=true;
 const style=document.createElement('style');
 style.textContent=String.raw`
 .cinema .cm-vod-brand{position:absolute;right:2%;bottom:6px;z-index:3;box-sizing:border-box;max-width:76%;height:clamp(32px,4vw,48px);display:flex;align-items:center;gap:clamp(6px,1vw,16px);padding:3px clamp(8px,1.1vw,18px);border:1px solid #d8ad52;border-radius:9px;background:linear-gradient(115deg,#10171e,#0a2535 58%,#10171e);color:#f7f3eb;box-shadow:inset 0 1px 8px #82a5b426;white-space:nowrap;overflow:hidden;pointer-events:none!important;user-select:none;opacity:0;visibility:hidden;transform:none;transition:none}
 @media (pointer:fine){.cinema .cm-desktop-share-cover{position:absolute;left:24px;bottom:8px;width:64px;height:48px;z-index:12;display:grid;place-items:center;pointer-events:auto;background:transparent}.cinema .cm-desktop-share-cover img{width:100%;height:100%;object-fit:contain;opacity:0;pointer-events:none}.cinema :has(>.cm-vod-brand.is-visible)>.cm-desktop-share-cover{background:#0d1922;border-radius:8px}.cinema :has(>.cm-vod-brand.is-visible)>.cm-desktop-share-cover img{opacity:1}.cinema .cm-pilot-expanded>.cm-desktop-share-cover{bottom:48px}}
 .cinema .cm-vod-brand.is-visible{opacity:1;visibility:visible;transform:none;transition-delay:0s;z-index:11}
 .cinema .cm-fixed-movie-head>.cm-pilot-fullscreen{flex:none;min-height:42px;border:1px solid #d8ad52;border-radius:999px;background:transparent;color:#f4f1eb;padding:5px 12px;font:600 14px system-ui;cursor:pointer;white-space:nowrap}
 @media(max-width:650px){.cinema .cm-fixed-movie-head>.cm-pilot-fullscreen{font-size:12px;padding:5px 8px;min-height:36px;max-width:26%;white-space:normal}}
 .cinema .player-cover-loading .player-cover-loading-dot:nth-child(1){opacity:1!important}
 .cinema .player-cover-loading .player-cover-loading-dot:nth-child(2){animation:cm-dot2 1.35s linear infinite!important}
 .cinema .player-cover-loading .player-cover-loading-dot:nth-child(3){animation:cm-dot3 1.35s linear infinite!important}
 @keyframes cm-dot2{0%,33.32%{opacity:0}33.33%,100%{opacity:1}}
 @keyframes cm-dot3{0%,66.65%{opacity:0}66.66%,100%{opacity:1}}
 .cinema .cm-vod-brand img{height:100%;width:auto;max-width:36px;object-fit:contain;flex:none}
 .cinema .cm-vod-brand-name{font:700 clamp(16px,2.1vw,30px)/1 Georgia,serif;flex:none}
 .cinema .cm-vod-brand-name b{color:#e2bb75}
 .cinema .cm-vod-brand-divider{height:70%;width:1px;background:#d8ad52;flex:none}
 .cinema .cm-vod-brand-message{font:italic 600 clamp(11px,1.45vw,21px)/1.1 Georgia,serif;overflow:hidden;text-overflow:ellipsis}
 .cinema .cm-vod-brand:not([data-provider="youtube"]){bottom:68px}
 .cinema .cm-pilot-expanded>.cm-vod-brand{bottom:48px}
 .cinema .cm-pilot-expanded>.cm-vod-brand:not([data-provider="youtube"]){bottom:110px}
 .cinema :has(>.player-cover:not(.player-cover-fading):not(.cm-episode-mask),>.cm-episode-mask:not(.cm-episode-mask-leaving))>.cm-vod-brand{visibility:hidden;opacity:0}
 @media(max-width:700px),(pointer:coarse){.cinema .cm-vod-brand{height:34px;right:8px;bottom:84px;max-width:calc(100% - 16px);gap:7px}.cinema .cm-pilot-expanded>.cm-vod-brand{bottom:126px}.cinema .cm-vod-brand-name{font-size:18px}.cinema .cm-vod-brand-message{font-size:13px}}
 /* Drive and TokyVideo VOD: reuse the timed banner and leave native playback controls accessible. */
 .cinema :is(#screen,.collection-screen)>.cm-vod-brand.cm-vod-top-title{
  inset:0 0 auto!important;width:100%!important;max-width:none!important;height:clamp(48px,10dvh,88px)!important;
  padding:0 max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))!important;
  gap:clamp(9px,2vw,28px)!important;background:#141921;border:0;border-bottom:1px solid #41444a;border-radius:0;box-shadow:none;
  transition:opacity .18s,visibility .18s
 }
 .cinema :is(#screen,.collection-screen)>.cm-vod-top-title .cm-vod-brand-name{font-size:clamp(19px,3vw,38px)!important}
 .cinema :is(#screen,.collection-screen)>.cm-vod-top-title .cm-vod-brand-divider{height:50%}
 .cinema :is(#screen,.collection-screen)>.cm-vod-top-title .cm-vod-brand-message{
  display:block!important;min-width:0;text-align:left!important;font:700 clamp(14px,2vw,28px)/1.3 system-ui,sans-serif!important
 }
 .cinema #player.cm-view-panel>.head:not([hidden])~#screen:not(.cm-pilot-expanded)>.cm-vod-top-title{display:none!important}
 .cinema :is(#screen,.collection-screen)>.cm-vod-top-title.is-visible{pointer-events:auto!important}
 .cinema :is(#screen,.collection-screen):has(>.cm-vod-top-title):not(:has(>.player-cover,>.cm-episode-mask))::after{
  content:"";position:absolute;top:0;right:0;width:52px;height:52px;z-index:3;pointer-events:auto
 }
 .cinema :is(#screen,.collection-screen).cm-phone-browser-view:has(>.cm-drive-title)>.cm-mobile-rotate{top:calc(clamp(48px,10dvh,88px) + 6px)}
 .cinema :is(#screen,.collection-screen).cm-phone-browser-view.cm-pilot-expanded:has(>.cm-drive-title){overflow:hidden!important}
 .cinema :is(#screen,.collection-screen).cm-phone-browser-view.cm-pilot-expanded:has(>.cm-drive-title)>iframe{
  width:125%!important;height:calc((100% - var(--cm-mobile-edge)) * 1.25)!important;
  transform-origin:0 0!important;transform:scale(.8)!important;inset:0 auto auto 0!important
 }
 @media(prefers-reduced-motion:reduce){.cinema .cm-vod-brand{transition:none;transform:none}}
 `;
 document.head.append(style);
 const selector='#player:not([hidden]) #screen,.collection-screen:not([hidden])';
 let screen=null,media=null,banner=null,topBanner=null,settings=null,updateNative=null,nativeTimer=0,timer=0,queued=false,initialShown=false,visibleUntil=0;
 const contacts=new Set();
 const mobile=Boolean(window.CineMATEContinuity?.phoneBrowser);
 const nativeMobile=document.documentElement.classList.contains('cm-native-mobile');
 const webPhone=mobile&&!nativeMobile;
 let shield=null,unlockTimer=0,locked=false;
 if(webPhone){
  const css=document.createElement('style');
  css.textContent=`
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film{--cm-mobile-edge:0px;overflow:hidden!important}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-mobile-reveal{height:22px;width:38%;left:31%;right:auto}
.cinema .cm-web-film.cm-pilot-expanded>.cm-mobile-rotate{top:calc(max(6px,env(safe-area-inset-top)) + 58px)}
.cinema .cm-web-title,.cinema .cm-vod-brand .cm-web-lock,.cinema .cm-web-shield{display:none}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-web-title,
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-vod-brand{
 box-sizing:border-box;position:absolute;display:flex;align-items:center;gap:8px!important;
 border:1px solid #d8ad52;border-radius:9px;background:linear-gradient(115deg,#10171e,#0a2535 58%,#10171e);
 color:#fff;box-shadow:inset 0 1px 8px #82a5b426;transform:none!important;
 width:max-content!important;max-width:calc(100% - 16px - env(safe-area-inset-left) - env(safe-area-inset-right))!important;
 padding:3px 9px!important;z-index:15;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .18s,visibility .18s}
.cinema .cm-web-film.cm-pilot-expanded>.cm-web-title{top:max(6px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));height:clamp(42px,13dvh,50px)}
.cinema .cm-web-film.cm-pilot-expanded>.cm-web-title img{width:28px;height:28px;object-fit:contain}
.cinema .cm-web-title strong{font:bold 18px Georgia,serif}
.cinema .cm-web-title b{color:#dfbd7d}
.cinema .cm-web-title span{font:600 14px system-ui;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-vod-brand{height:clamp(48px,13.5dvh,54px)!important;bottom:max(6px,env(safe-area-inset-bottom))!important}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.is-visible:is(.cm-vod-brand,.cm-web-title){opacity:1;visibility:visible}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-vod-brand .cm-web-lock{display:grid;width:40px;height:40px}
.cinema .cm-phone-browser-view.cm-pilot-expanded.cm-web-film>.cm-vod-brand .cm-vod-brand-message{display:block;font-size:13px!important}
@media(max-width:480px){.cinema .cm-web-film.cm-pilot-expanded>.cm-vod-brand .cm-vod-brand-message,.cinema .cm-web-film.cm-pilot-expanded>.cm-vod-brand .cm-vod-brand-divider{display:none!important}}
.cinema .cm-phone-browser-view.cm-web-film.cm-pilot-expanded>.cm-web-shield:not([hidden]){display:block;position:absolute;inset:0;z-index:50;touch-action:none;user-select:none;background:transparent}
.cinema .cm-web-shield button{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));min-height:46px;padding:0 18px;border-radius:12px;border:1px solid #d8ad52;background:#0a2535;color:white;font:600 15px system-ui}
.cinema .cm-web-film:has(>.cm-vod-brand.is-visible)>.cm-web-shield button{bottom:50%;transform:translateY(50%)}
.cinema .cm-web-shield button[hidden]{display:none!important}`;
  document.head.append(css);
 }
 // Older Android shells remove cm-app-awake when they receive the lock tap.
 // Hold only the plaques belonging to the current video, never the next one.
 if(nativeMobile){
  const css=document.createElement('style');
  css.textContent='html.cm-native-mobile .cinema .cm-phone-browser-view.cm-pilot-expanded:has(>iframe)>.cm-app-plaque.cm-lock-hold{opacity:1!important;visibility:visible!important;pointer-events:none!important}';
  document.head.append(css);
  document.addEventListener('click',event=>{
   const panel=event.target.closest?.('.cm-app-lock')?.closest('.cm-phone-browser-view.cm-pilot-expanded');
   if(!panel)return;
   const plaques=panel.querySelectorAll(':scope > .cm-app-plaque');
   for(const plaque of plaques){
    clearTimeout(plaque.cmLockTimeout);
    plaque.classList.add('cm-lock-hold');
    plaque.cmLockTimeout=setTimeout(()=>plaque.classList.remove('cm-lock-hold'),6000);
   }
  },true);
 }
 function holdLockedBars(unlock){
  clearTimeout(timer);timer=0;visibleUntil=0;
  clearTimeout(unlockTimer);
  banner.classList.add('is-visible');topBanner?.classList.add('is-visible');
  unlock.hidden=false;
  unlockTimer=setTimeout(()=>{unlock.hidden=true;hide()},6000);
 }
 function setLockInput(value){
  media.inert=value;
  banner.inert=value;
  for(const controls of screen.querySelectorAll(':scope > .cm-captain-controls'))controls.inert=value;
 }
 function releaseLock(){
  clearTimeout(unlockTimer);if(locked)setLockInput(false);locked=false;
  if(shield)shield.hidden=true;
  if(media)media.inert=false;
 }
 function installFilmControls(){
  screen.classList.add('cm-web-film');
  topBanner=document.createElement('div');topBanner.className='cm-web-title';
  const name=document.createElement('strong');name.innerHTML='Cine<b>MATE</b>';
  const title=document.createElement('span');
  title.textContent='Estás viendo: '+(screen.closest('#player')?.querySelector('#watchTitle')?.textContent.trim()||media.title||document.title);
  topBanner.append(banner.querySelector('img').cloneNode(),name,title);
  const lock=document.createElement('button');lock.type='button';lock.className='cm-web-lock';
  lock.setAttribute('aria-label','Bloquear reproducción');
  lock.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>';
  banner.querySelector('.cm-mobile-nav-actions').prepend(lock);
  shield=document.createElement('div');shield.className='cm-web-shield';shield.hidden=true;
  const unlock=document.createElement('button');unlock.type='button';unlock.textContent='Desbloquear';
  const reveal=()=>holdLockedBars(unlock);
  shield.append(unlock);screen.append(topBanner,shield);
  lock.onclick=e=>{e.stopPropagation();locked=true;setLockInput(true);shield.hidden=false;reveal()};
  shield.onclick=e=>{e.stopPropagation();reveal()};
  shield.oncontextmenu=e=>e.preventDefault();
  unlock.onclick=e=>{e.stopPropagation();releaseLock();show()};
 }
 let activationFrame=0,activationSeen=false,deliveryState=null;
 function browserActive(){return media?.tagName==='IFRAME'&&media.isConnected&&!document.hidden&&navigator.userActivation?.isActive===true}
 function desktopMovie(){return !mobile&&screen?.id==='screen'&&Boolean(screen.closest('#player'))}
 function focusedMovieActivation(){return desktopMovie()&&document.activeElement===media&&browserActive()}
 function sampleBrowserActivation(){
  const active=Boolean(browserActive());
  if(active&&!covered()&&(!activationSeen||(focusedMovieActivation()&&!banner?.classList.contains('is-visible'))))show();
  activationSeen=active&&!covered();
 }
 function activationTick(){activationFrame=0;if(media?.tagName!=='IFRAME'||!media.isConnected)return;sampleBrowserActivation();activationFrame=setTimeout(activationTick,100)}
 function startBrowserActivation(){if(media?.tagName==='IFRAME'&&navigator.userActivation){sampleBrowserActivation();activationFrame=setTimeout(activationTick,100)}}
 function stopBrowserActivation(){clearTimeout(activationFrame);activationFrame=0;activationSeen=false;deliveryState=null}
 function covered(){return !!screen?.querySelector(':scope > .player-cover:not(.player-cover-fading):not(.cm-episode-mask),:scope > .cm-episode-mask:not(.cm-episode-mask-leaving)')}
 function initial(){if(!initialShown&&screen&&banner&&!covered()){initialShown=true;show()}}
 function hide(){clearTimeout(timer);timer=0;visibleUntil=0;banner?.classList.remove('is-visible');topBanner?.classList.remove('is-visible');if(settings)settings.hidden=true}
 function expire(){timer=0;if((mobile&&screen?.isConnected&&!document.hidden&&(contacts.size||(!nativeMobile&&browserActive())))||focusedMovieActivation()){timer=setTimeout(expire,100);return}const remaining=visibleUntil-Date.now();if(remaining>0){timer=setTimeout(expire,remaining);return}hide()}
 function show(){
  if(locked)return;
  if(!screen?.isConnected||!media?.isConnected||!banner?.isConnected||screen.closest('[hidden]')||document.hidden)return;
  if(covered())return;
  banner.classList.add('is-visible');topBanner?.classList.add('is-visible');updateNative?.();visibleUntil=Date.now()+6000;if(!timer)timer=setTimeout(expire,6000);
 }
 const mediaActivityEvents=['pointerenter','focus','play','pause','seeking','seeked','volumechange','ratechange',...(mobile?['pointerdown','pointerup','touchstart','touchend','click']:['mouseenter','pointerdown','pointerup','click','wheel'])];
 function detach(){if(shield){releaseLock();shield.remove();shield=null;screen?.classList.remove("cm-web-film")}clearInterval(nativeTimer);nativeTimer=0;updateNative=null;settings?.remove();settings=null;stopBrowserActivation();contacts.clear();hide();for(const event of mediaActivityEvents)media?.removeEventListener(event,show);screen?.removeEventListener('pointerenter',show);screen?.querySelector(':scope > .cm-desktop-share-cover')?.remove();banner?.remove();topBanner?.remove();topBanner=null;screen=media=banner=null;initialShown=false}
 function provider(m){try{return m.tagName==='IFRAME'&&['www.youtube.com','www.youtube-nocookie.com','youtube.com'].includes(new URL(m.src).hostname)?'youtube':'other'}catch(_){return 'other'}}
 function sync(){
  queued=false;
  const next=[...document.querySelectorAll(selector)].find(s=>!s.closest('[hidden]')&&s.querySelector(':scope > iframe,:scope > video'));
  const item=next?.querySelector(':scope > iframe:not([data-toky-preview]),:scope > video');
  if(next===screen&&item===media&&banner?.isConnected){initial();return}
  detach();if(!next||!item)return;
  screen=next;media=item;
  banner=document.createElement('div');banner.className='cm-vod-brand';banner.dataset.provider=provider(media);banner.setAttribute('aria-hidden','true');
  const img=document.createElement('img');img.src='/mate-transparent-icon.webp';img.alt='';img.draggable=false;
  const name=document.createElement('span');name.className='cm-vod-brand-name';name.append('Cine');const gold=document.createElement('b');gold.textContent='MATE';name.append(gold);
  const divider=document.createElement('span');divider.className='cm-vod-brand-divider';
  const message=document.createElement('span');message.className='cm-vod-brand-message';message.textContent='Seguí disfrutando de CineMATE';
  const webFrame=!nativeMobile&&media.tagName==='IFRAME';
  const drive=webFrame&&/^https:\/\/(?:drive|docs)\.google\.com\//i.test(media.src);
  const tokyVideo=webFrame&&/^https:\/\/(?:www\.)?tokyvideo\.com\/embed\/[1-9]\d{0,14}\/?(?:[?#]|$)/i.test(media.src);
  if(drive||tokyVideo){
   banner.classList.add('cm-vod-top-title');
   if(drive)banner.classList.add('cm-drive-title');
   const movieTitle=screen.closest('#player')?.querySelector('#fixedMovieTitle')?.textContent?.trim();
   message.textContent=movieTitle?.startsWith(media.title)&&media.title?movieTitle:media.title||document.title;
   banner.append(name,divider,message);
  }else banner.append(img,name,divider,message);
  if(!mobile&&provider(media)==='youtube'){const mark=document.createElement('div');mark.className='cm-desktop-share-cover';mark.setAttribute('aria-hidden','true');const icon=document.createElement('img');icon.src='/mate-transparent-icon.webp';icon.alt='';mark.append(icon);mark.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();show()});mark.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});screen.append(mark);}
  if(window.CineMATEContinuity?.phoneBrowser){
   banner.removeAttribute('aria-hidden');
   const actions=document.createElement('span');actions.className='cm-mobile-nav-actions';
   for(const [label,path,action] of (nativeMobile?[['Volver','M15 5l-7 7 7 7','mobileBack']]:[['Volver','M15 5l-7 7 7 7','mobileBack'],['Salir de pantalla completa','M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5','mobileExit']])){
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),line=document.createElementNS('http://www.w3.org/2000/svg','path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('aria-hidden','true');line.setAttribute('d',path);svg.append(line);b.append(svg);b.onclick=()=>window.CineMATEContinuity?.[action](screen);actions.append(b)
   }
   banner.append(actions);
  }
  if(nativeMobile){
   // Keep embedded provider controls available; the custom controls use only documented APIs.
   const m=media,s=screen;
   const node=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el};
   const button=(label,path,action)=>{const b=node('button','cm-native-btn');b.type='button';b.title=label;b.setAttribute('aria-label',label);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);svg.append(p);b.append(svg);b.onclick=()=>{show();action()};return b};
   const api=()=>window.CineMATEContinuity?.nativePlayer(m);
   const native=m.tagName==='VIDEO';
   const call=(method,...args)=>{try{return api()?.[method]?.(...args)}catch(_){}};
   const ready=()=>native||!!api();
   const time=()=>native?m.currentTime:call('getCurrentTime');
   const duration=()=>native?m.duration:call('getDuration');
   const seekTo=t=>{const d=duration();if(!Number.isFinite(d)||d<=0)return;const target=Math.max(0,Math.min(d,t));if(native)m.currentTime=target;else call('seekTo',target,true)};
   const format=t=>{if(!Number.isFinite(t))return '0:00';t=Math.floor(Math.max(t,0));return (t>=3600?Math.floor(t/3600)+':':'')+String(Math.floor(t/60)%60).padStart(t>=3600?2:1,'0')+':'+String(t%60).padStart(2,'0')};
   topBanner=node('div','cm-native-player-title');topBanner.append(button('Volver','M15 5l-7 7 7 7',()=>window.CineMATEContinuity.mobileBack(s)));
   const logo=node('img');logo.src='/mate-transparent-icon.webp';logo.alt='';const title=node('strong','','CineMATE');
   const label=node('span','cm-native-label',m.title||document.getElementById('watchTitle')?.textContent||document.title);
   topBanner.append(logo,title,label);
   settings=node('div','cm-native-settings');settings.hidden=true;
   settings.append(node('strong','','Calidad de video'),node('p','',native?'Calidad de la fuente original.':'Automática · según la conexión y las opciones del video.'));
   const rateLabel=node('label','','Velocidad');const rate=node('select');rate.setAttribute('aria-label','Velocidad de reproducción');for(const n of [.5,.75,1,1.25,1.5,2]){const o=node('option','',n+'×');o.value=String(n);rate.append(o)}rate.value='1';rate.onchange=()=>{show();if(native)m.playbackRate=Number(rate.value);else call('setPlaybackRate',Number(rate.value))};rateLabel.append(rate);settings.append(rateLabel);
   const config=button('Ajustes','M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',()=>{settings.hidden=!settings.hidden});topBanner.append(config);s.append(topBanner,settings);
   banner.replaceChildren();banner.removeAttribute('aria-hidden');banner.setAttribute('aria-label','Controles de CineMATE');
   const play=button('Reproducir o pausar','M9 5v14l11-7z',()=>{if(native){if(m.paused)m.play().catch(()=>{});else m.pause()}else if(call('getPlayerState')===1)call('pauseVideo');else call('playVideo')});
   const prev=button('Retroceder 10 segundos','M9 5L3 10l6 5M3 10h12a5 5 0 0 1 0 10',()=>seekTo(Number(time())-10));
   const next=button('Avanzar 10 segundos','M15 5l6 5-6 5M21 10H9a5 5 0 0 0 0 10',()=>seekTo(Number(time())+10));
   const clock=node('span','cm-native-time','0:00 / 0:00');
   const progress=node('input','cm-native-seek');progress.type='range';progress.min='0';progress.max='1000';progress.value='0';progress.setAttribute('aria-label','Posición de reproducción');let dragging=false;progress.onpointerdown=()=>{dragging=true;show()};progress.onpointerup=progress.onpointercancel=()=>{dragging=false;show()};progress.oninput=()=>{show();const d=duration();if(Number.isFinite(d)&&d>0)seekTo(d*Number(progress.value)/1000)};
   const volButton=button('Silenciar o activar sonido','M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8M19 5q7 7 0 14',()=>{if(native)m.muted=!m.muted;else if(call('isMuted'))call('unMute');else call('mute')});
   const volume=node('input','cm-native-vol');volume.type='range';volume.min='0';volume.max='100';volume.value='100';volume.setAttribute('aria-label','Volumen');volume.oninput=()=>{show();if(native){m.muted=false;m.volume=Number(volume.value)/100}else{call('unMute');call('setVolume',Number(volume.value))}};
   const cc=button('Subtítulos','M3 5h18v14H3zM11 10q-4-3-4 2t4 2m7-4q-4-3-4 2t4 2',()=>{if(!native)return;const tracks=[...m.textTracks];const active=tracks.some(t=>t.mode==='showing');tracks.forEach((t,i)=>{t.mode=!active&&i===0?'showing':'disabled'})});
   const fallback=node('span','cm-native-fallback','Usá los controles del video');
   banner.append(play,prev,next,clock,progress,volButton,volume,cc,fallback);
   updateNative=()=>{const ok=ready(),t=Number(time()),d=Number(duration()),seekable=ok&&Number.isFinite(d)&&d>0;for(const x of [play,prev,next,clock,progress,volButton,volume])x.hidden=!ok;fallback.hidden=ok;cc.hidden=!native||!m.textTracks?.length;rateLabel.hidden=!ok;prev.disabled=next.disabled=progress.disabled=!seekable;if(ok){clock.textContent=format(t)+' / '+format(d);if(!dragging&&seekable)progress.value=String(Math.round(1000*t/d));if(document.activeElement!==volume){const v=native?(m.muted?0:m.volume*100):call('isMuted')?0:call('getVolume');if(Number.isFinite(v))volume.value=String(v)}const playing=native?!m.paused:call('getPlayerState')===1;play.querySelector('path').setAttribute('d',playing?'M9 5v14M15 5v14':'M9 5v14l11-7z');if(document.activeElement!==rate){const speed=native?m.playbackRate:call('getPlaybackRate');if(Number.isFinite(speed))rate.value=String(speed)}}};
   // Direct media uses the new player; embeds retain their own controls.
   if(native)m.controls=false;
   updateNative();nativeTimer=setInterval(()=>{if(banner?.classList.contains('is-visible'))updateNative?.()},300);
  }
  if(webPhone&&!drive&&!tokyVideo&&(media.tagName==='IFRAME'||media.tagName==='VIDEO'))installFilmControls();
  screen.append(banner);
  screen.addEventListener('pointerenter',show,{passive:true});for(const event of mediaActivityEvents)media.addEventListener(event,show,{passive:true});initial();startBrowserActivation();
 }
 function schedule(){if(!queued){queued=true;queueMicrotask(sync)}}
 new MutationObserver(records=>{if(records.some(r=>r.type==='childList'||r.attributeName!=='class'||r.target.matches('.player-cover,.cm-episode-mask')))schedule()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','src','class']});
 document.addEventListener('pointermove',e=>{if(screen&&(e.pointerType==='mouse'||(mobile&&screen.contains(e.target))))show()},{passive:true,capture:!mobile});
 if(!mobile){
  // Desktop: capture available native activity without placing a click-blocking layer over the player.
  const activity=e=>{if(!screen||e.isTrusted===false)return;show()};
  for(const event of ['mousemove','mousedown','mouseup','wheel','click','contextmenu'])document.addEventListener(event,activity,{passive:true,capture:true});
  // Movie-only desktop fallbacks: never place a hit-testing layer over the provider.
  for(const event of ['pointerrawupdate','pointerover','focusin','dblclick','input','change'])document.addEventListener(event,e=>{if(desktopMovie()&&(screen.contains(e.target)||screen.closest('#player')?.contains(e.target)))activity(e)},{passive:true,capture:true});
 }
 {
  // Observe only messages from the currently displayed YouTube player.
  // No commands, no input interception, and no collection of user data.
  function observeDelivery(info,now){
   if(!info||typeof info!=='object')return false;
   const prev=deliveryState||{},next={...prev};let changed=false;
   for(const key of ['volume','muted','playbackRate','playbackQuality','playerState']){
    if(!Object.prototype.hasOwnProperty.call(info,key))continue;
    const value=info[key];
    if(!['number','boolean','string'].includes(typeof value))continue;
    if(Object.prototype.hasOwnProperty.call(prev,key)&&prev[key]!==value){
     if(key!=='playerState'||([1,2].includes(value)&&[1,2].includes(prev[key])))changed=true;
    }
    next[key]=value;
   }
   if(typeof info.currentTime==='number'&&Number.isFinite(info.currentTime)){
    if(Number.isFinite(prev.currentTime)&&Number.isFinite(prev.timeAt)){
     const elapsed=(now-prev.timeAt)/1000,delta=info.currentTime-prev.currentTime,rate=Number(next.playbackRate)||1;
     if(elapsed>=0&&elapsed<3&&((next.playerState===2&&prev.playerState===2&&Math.abs(delta)>.35)||(next.playerState===1&&prev.playerState===1&&(delta<-.5||delta>elapsed*Math.max(1,rate)+1))))changed=true;
    }
    next.currentTime=info.currentTime;next.timeAt=now;
   }
   deliveryState=next;return changed;
  }
  window.addEventListener('message',e=>{
   if(!media?.isConnected||media.tagName!=='IFRAME'||provider(media)!=='youtube'||e.source!==media.contentWindow||!['https://www.youtube.com','https://www.youtube-nocookie.com','https://youtube.com'].includes(e.origin))return;
   let data=e.data;if(typeof data==='string'){try{data=JSON.parse(data)}catch(_){return}}
   if(!data||typeof data!=='object')return;
   if(data.event==='infoDelivery'||data.event==='initialDelivery'){if(observeDelivery(data.info,Date.now()))show()}
   else if(data.event==='onPlaybackRateChange'||data.event==='onPlaybackQualityChange'||(data.event==='onStateChange'&&[1,2].includes(data.info)))show();
  });
 }
 if(mobile){
  const opts={passive:true,capture:true};
  const inside=e=>Boolean(screen?.contains(e.target)||screen?.closest('#player')?.contains(e.target));
  // Native touch events, observed without preventing or intercepting playback controls.
  const start=e=>{if(!inside(e))return;for(const t of e.changedTouches)contacts.add(t.identifier);show()};
  const move=e=>{if(inside(e)||contacts.size)show()};
  const end=e=>{let was=false;for(const t of e.changedTouches)if(contacts.delete(t.identifier))was=true;if(was||inside(e))show()};
  document.addEventListener('touchstart',start,opts);
  document.addEventListener('touchmove',move,opts);
  document.addEventListener('touchend',end,opts);
  document.addEventListener('touchcancel',end,opts);
  for(const event of ['pointerup','focusin','click','input','change'])document.addEventListener(event,e=>{if(inside(e))show()},opts);
  window.addEventListener('pagehide',()=>{contacts.clear();hide()});
 }
 document.addEventListener('pointerdown',()=>{if(screen)show()},{passive:true,capture:true});
 document.addEventListener('cinemate:playeractivity',e=>{if(e.target===screen&&e.detail?.media===media)show()});
 document.addEventListener('cinemate:mobileactivity',e=>{if(e.target===screen)show()});
 document.addEventListener('keydown',e=>{if(screen&&[' ','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','k','j','l','m','f'].includes(e.key)&&!e.target?.matches?.('input,textarea,select,[contenteditable]'))show()},{passive:true});
 window.addEventListener('blur',()=>{if(mobile&&contacts.size){contacts.clear();show()}const focusedFrame=()=>{if(media?.tagName==='IFRAME'&&document.activeElement===media&&!document.hidden){show();return true}return false};if(!focusedFrame()){queueMicrotask(()=>{if(!focusedFrame())requestAnimationFrame(focusedFrame)})}});
 window.addEventListener('focus',()=>{if(desktopMovie()&&document.activeElement===media)show()},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){contacts.clear();activationSeen=false;hide()}else sampleBrowserActivation()});
 document.addEventListener('cinemate:viewportchange',e=>{if(e.target!==screen)return;if(locked&&!screen.classList.contains('cm-pilot-expanded'))releaseLock();show()});
 function viewportChange(){if(screen)show()}
 document.addEventListener('fullscreenchange',viewportChange);
 document.addEventListener('webkitfullscreenchange',viewportChange);
 window.addEventListener('resize',viewportChange,{passive:true});
 schedule();
})();

// One phone title page. Keep the existing catalog and the original playback
// handlers, including the user gesture needed to request fullscreen.
(()=>{
 if(!document.documentElement.classList.contains('cm-phone-vod')||!document.body.matches('.cinema:not(.cm-tv)')||!window.HTMLDialogElement?.prototype.showModal||!document.querySelector('#screen,#collectionDetail'))return;
 document.documentElement.classList.add('cm-phone-sheet');
 const make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n};
 const style=make('style','');
 style.textContent=`
 #cmPhoneTitle{position:fixed;inset:0;margin:0;border:none;padding:0;width:100dvw;height:100dvh;max-width:none;max-height:none;background:#0c1016;color:#f6f4ed;overflow:hidden;font-family:system-ui,sans-serif}
 #cmPhoneTitle::backdrop{background:#0c1016}
 #cmPhoneTitle *{box-sizing:border-box}
 #cmPhoneTitle .pt-stage{position:absolute;inset:0;isolation:isolate;display:flex;flex-direction:column;padding:clamp(9px,3.7vmin,22px) max(4vmax,env(safe-area-inset-left),env(safe-area-inset-right));gap:2vmin;overflow:hidden}

 #cmPhoneTitle .pt-art,#cmPhoneTitle .pt-stage:before{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:65% 32%;z-index:-2}
 #cmPhoneTitle .pt-stage:before{content:"";z-index:-1;background:linear-gradient(to top,#06080cee,transparent 80%),linear-gradient(90deg,#0c1016fa,#0c1016bf 45%,#0c101620)}
 #cmPhoneTitle .pt-bar,#cmPhoneTitle .pt-actions{display:flex;align-items:center;gap:1.4vmax;flex:none}
 #cmPhoneTitle .pt-logo{margin-left:auto;font:bold clamp(18px,6vmin,30px) Georgia,serif;color:white}
 #cmPhoneTitle .pt-logo b{color:#e6bd7b}
 #cmPhoneTitle :is(button,a){display:inline-flex;justify-content:center;align-items:center;min-height:40px;min-width:42px;padding:0 2.2vmax;background:#141b24dc;color:#fff;border:1px solid #ffffff52;border-radius:25px;font:650 clamp(13px,4vmin,18px)/1.2 system-ui;text-decoration:none;touch-action:manipulation}
 #cmPhoneTitle button:focus:not(:focus-visible){outline:none}
 #cmPhoneTitle .pt-stage:focus{outline:none}
 #cmPhoneTitle button:disabled{opacity:.5}
 #cmPhoneTitle .pt-play{background:#e4bf82;color:#10141b;padding:0 3vmax}
 #cmPhoneTitle .pt-main{flex:1;min-height:0;display:flex;justify-content:center;flex-direction:column;gap:2vmin}
 #cmPhoneTitle .pt-main>*{overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;margin:0;text-shadow:0 1px 5px #000}
 #cmPhoneTitle h1{width:88%;font:700 clamp(22px,9vmin,50px)/1.04 Georgia,serif;-webkit-line-clamp:2;overflow-wrap:anywhere}
 #cmPhoneTitle .pt-meta{font:600 clamp(12px,3.6vmin,17px)/1.3 system-ui;color:#ebce9e;-webkit-line-clamp:1}
 #cmPhoneTitle .pt-summary{max-width:70%;font:400 clamp(13px,4.1vmin,20px)/1.36 system-ui;-webkit-line-clamp:3}
 #cmPhoneTitle [hidden]{display:none!important}
 #cmPhoneTitle .pt-sheet{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-y;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));align-content:start;gap:10px;padding:3px}
 #cmPhoneTitle .pt-sheet :is(button,a){min-height:50px;border-radius:10px;padding:9px 12px;background:#161e29ef;justify-content:flex-start;text-align:left;overflow-wrap:anywhere}
 #cmPhoneTitle .pt-sheet :is([aria-current=page],[aria-pressed=true]){border-color:#e6bd7b;color:#e6bd7b}
 #cmPhoneTitle .pt-sheet :is(h2,p,.pt-seasons){grid-column:1/-1;margin:0}
 #cmPhoneTitle .pt-sheet h2{font:600 21px Georgia;color:#edce95}
 #cmPhoneTitle .pt-sheet p{font-size:16px;line-height:1.45}
 #cmPhoneTitle .pt-seasons{display:flex;flex-wrap:wrap;gap:6px}
 #cmPhoneTitle .pt-stage:has(.pt-sheet:not([hidden])):before{background:#090e15ed}
 @media(orientation:portrait){
  #cmPhoneTitle .pt-stage{padding:max(16px,env(safe-area-inset-top)) 5vw max(20px,env(safe-area-inset-bottom));gap:clamp(12px,3vh,28px)}
  #cmPhoneTitle .pt-stage:before{background:linear-gradient(#080c14aa,transparent 24%,#090e1580 44%,#090e15 80%)}
  #cmPhoneTitle .pt-main{justify-content:flex-end;gap:10px}
  #cmPhoneTitle h1{width:100%;-webkit-line-clamp:3;font-size:clamp(26px,min(9vw,5.4dvh),44px)}
  #cmPhoneTitle .pt-meta{-webkit-line-clamp:2}
  #cmPhoneTitle .pt-summary{max-width:100%;-webkit-line-clamp:3}
  #cmPhoneTitle .pt-actions{flex-wrap:wrap;gap:9px}
  #cmPhoneTitle .pt-actions button{min-height:46px;flex:1 1 auto;padding:0 10px;font-size:clamp(14px,4vw,17px)}
  #cmPhoneTitle .pt-actions .pt-play{flex-basis:100%;min-height:52px;font-size:18px}
  #cmPhoneTitle .pt-sheet,#cmPhoneTitle .pt-sheet :is(button,a){touch-action:pan-y pinch-zoom}
 }
 @media(orientation:portrait) and (max-height:530px){#cmPhoneTitle .pt-summary{display:none}}
 @media(max-height:265px),(max-width:265px){#cmPhoneTitle .pt-summary{-webkit-line-clamp:1}#cmPhoneTitle h1{font-size:20px}}
 @media(max-height:340px),(max-width:340px){#cmPhoneTitle .pt-stage{padding-block:7px;gap:4px}#cmPhoneTitle .pt-main{gap:4px}#cmPhoneTitle .pt-summary{-webkit-line-clamp:2;max-width:88%}#cmPhoneTitle :is(button,a){padding-inline:1.6vmax}}
 `;
 document.head.append(style);
 const dialog=make('dialog','');dialog.id='cmPhoneTitle';dialog.setAttribute('aria-label','Portada');
 const stage=make('div','pt-stage'),art=make('img','pt-art'),bar=make('div','pt-bar'),logo=make('span','pt-logo','Cine'),main=make('div','pt-main'),actions=make('div','pt-actions'),sheet=make('div','pt-sheet');
 const title=make('h1',''),meta=make('p','pt-meta'),summary=make('p','pt-summary');
 const button=(label,fn,cls='')=>{const b=make('button',cls,label);b.type='button';b.onclick=fn;return b};
 const back=button('‹ Portada',goBack);back.hidden=true;
 stage.tabIndex=-1;stage.autofocus=true;
 logo.append(make('b','','MATE'));bar.append(back,logo);art.alt='';art.onerror=()=>art.hidden=true;
 main.append(title,meta,summary);stage.append(art,bar,main,actions,sheet);dialog.append(stage);document.body.append(dialog);
 let current=null,mode='';
 const movie=()=>current?.classList.contains('player-cover');
 const play=()=>current.querySelector('.player-cover-play,.cm-title-play-button');
 const episodes=()=>Array.from(document.querySelectorAll('#episodeGrid .episode-card,#collectionDetail .collection-episode-card')).filter(x=>!x.disabled);
 const seasons=()=>Array.from(document.querySelectorAll('#seasonSelector:not([hidden]) .season-choice,#collectionDetail .shelf-actions:not([hidden]) :is(button,a)'));
 const similar=()=>current.querySelectorAll('.cm-title-similar:not([hidden]) a');
 const get=q=>current.querySelector(q)?.textContent.trim()||'';
 function start(target){
  if(!target||target.disabled)return;
  target.click();sync();
 }
 function goBack(){
  if(mode){display('');return}
  if(movie()){document.getElementById('close')?.click();return}
  if(window.CineMATEMobileCatalog?.backToList())return;
  location.href=document.body.dataset.collection?location.pathname:'/series.html';
 }
 dialog.oncancel=e=>{e.preventDefault();goBack()};
 function display(kind){
  mode=kind;sheet.hidden=!kind;main.hidden=actions.hidden=!!kind;
  back.hidden=!kind;
  sheet.replaceChildren();
  if(!kind)return;
  sheet.append(make('h2','',kind));
  if(kind==='Episodios'){
   const row=make('div','pt-seasons');
   for(const s of seasons()){
    const link=s.tagName==='A'?s.cloneNode(true):button(s.textContent,()=>{s.click();display(kind)});
    if(s.getAttribute('aria-pressed')==='true')link.setAttribute('aria-pressed','true');
    row.append(link)
   }
   if(row.childElementCount)sheet.append(row);
   episodes().forEach((ep,i)=>{
    const pick=button('▶︎  '+(ep.querySelector('strong')?.textContent||'Episodio '+(i+1)),()=>start(ep));
    if(ep.getAttribute('aria-pressed')==='true')pick.setAttribute('aria-pressed','true');
    sheet.append(pick)
   })
  }else if(kind==='Similares'){
   for(const a of similar()){const link=make('a','',a.querySelector('strong')?.textContent||a.textContent);link.href=a.href;sheet.append(link)}
  }else{
   sheet.append(make('p','',title.textContent),make('p','',meta.textContent));
   for(const p of current.querySelectorAll('.cm-title-info p:not([hidden])'))if(p.textContent.trim())sheet.append(make('p','',p.textContent))
  }
  sheet.scrollTop=0
 }
 const launch=button('▶︎ Reproducir',null,'pt-play'),list=button('Episodios',()=>display('Episodios')),related=button('Similares',()=>display('Similares')),details=button('Ficha',()=>display('Ficha'));
 actions.append(launch,list,related,details);
 function set(node,value){if(node.textContent!==value)node.textContent=value}
 function sync(){
  const source=document.querySelector('#player:not([hidden]) #screen>.cm-detail-cover:not(.player-cover-transition,.cm-toky-cover),#hero.cm-detail-intro:not([hidden]),#collectionDetail:not([hidden])>.cm-detail-intro');
  if(!source||source.closest('[hidden]')||document.querySelector('#collectionDetail .collection-screen:not([hidden]),#player:not([hidden]) #screen>:is(iframe,video)')){
   if(dialog.open)dialog.close();current=null;return
  }
  const fresh=current!==source;current=source;
  if(!play())return;
  const img=source.querySelector('.player-cover-art,.collection-intro-art,#seriesHeroImage');
  const url=img?.getAttribute('src')||'';
  if(url!==art.getAttribute('src')){art.hidden=!url;if(url)art.src=url;else art.removeAttribute('src')}
  set(title,get('.player-cover-details h3,h1'));
  set(meta,get('.player-cover-details p,.cm-title-center .hero-meta'));
  const description=get('.cm-title-summary:not([hidden])');
  const notice=source.querySelector('.cm-title-layout > .hero-meta');
  const retry=notice?.querySelector('button');
  const waiting=notice?.textContent.includes('Cargando episodio…');
  set(summary,notice?.textContent|| (description==='Sinopsis no disponible.'?'':description));
  summary.hidden=!summary.textContent;meta.hidden=!meta.textContent;
  launch.disabled=!retry&&(play().disabled||waiting);
  const resume=play().dataset.cmResume;
  set(launch,retry?'Reintentar':waiting?'Cargando…':resume?'▶︎ '+resume:'▶︎ Reproducir');
  launch.onclick=()=>start(source.querySelector('.cm-title-layout > .hero-meta button')||play());
  if(waiting&&mode)display('');
  list.hidden=movie()||(!document.querySelector('#episodeGrid .episode-card:not(:disabled),#collectionDetail .collection-episode-card:not(:disabled)')&&!seasons().length);
  related.hidden=!similar().length;
  if(fresh)display('');
  if(!dialog.open)dialog.showModal()
 }

 new MutationObserver(records=>{
  if(!current&&!document.body.matches('.film-detail,.cm-title-series,[data-collection]'))return;
  if(records.some(r=>!dialog.contains(r.target)&&(r.type==='childList'||r.target.closest('#player,#hero,#collectionDetail,#episodeGrid'))))sync()
 }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled','src']});
 sync()
})();
