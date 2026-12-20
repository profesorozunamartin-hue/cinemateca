(()=>{
'use strict';
if(location.origin!=='https://cinemateca.pages.dev'||window.cmAndroidTVKey)return;
const viewport=document.querySelector('meta[name=viewport]');if(viewport)viewport.content='width=1280';
document.documentElement.classList.add('cm-android-tv');
const style=document.createElement('style');
style.textContent='html.cm-android-tv :focus-visible,html.cm-android-tv .cm-tv-remote-focus{outline:3px solid #e2c18a!important;outline-offset:2px!important}';
document.head.append(style);
const $=id=>document.getElementById(id);
const controls='button,a[href],input:not([type=hidden]),select,textarea,[tabindex="0"],[role="button"],iframe,video[controls]';
const direction={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const profileKey='cm-tv-focus-v2';let memory={};
try{memory=JSON.parse(sessionStorage.getItem(profileKey)||'{}')||{}}catch(_){}
const route=()=>location.pathname+location.search+location.hash;
function shown(x){
 if(!x||!x.isConnected||x.disabled||x.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
 const s=getComputedStyle(x),r=x.getBoundingClientRect();
 return s.display!=='none'&&s.visibility!=='hidden'&&s.visibility!=='collapse'&&s.pointerEvents!=='none'&&r.width>0&&r.height>0;
}
function withinViewport(x){const r=x.getBoundingClientRect();return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth}
function playing(){
 return [...document.querySelectorAll('#player:not([hidden]) #screen,.collection-screen:not([hidden])')].find(s=>shown(s)&&s.querySelector(':scope>iframe:not([data-toky-preview]),:scope>video'))||null;
}
function locked(s){return s?.querySelector(':scope > .cm-web-shield:not([hidden]),:scope > .cm-app-lock-shield:not([hidden])')}
function modal(){return [...document.querySelectorAll('dialog[open],.cm-intro-overlay[role=dialog]')].filter(shown).pop()||null}
function scopes(){
 const dialog=modal();if(dialog)return [dialog];
 const guide=$('centralGuide');if(shown(guide))return [guide];
 const side=document.querySelector('.tv-sidebar.is-open');if(shown(side))return [side];
 const s=playing();if(s){if(locked(s))return [s];const panel=s.closest('#player');const toolbar=s.nextElementSibling;return panel?[panel]:[s,...(toolbar?.classList.contains('cm-view-collection-tools')||toolbar?.classList.contains('cm-pilot-tools')?[toolbar]:[])]}
 const t=$('tvTheater');if(shown(t)&&t.classList.contains('tv-expanded'))return [t];
 if(document.body.classList.contains('film-detail')&&shown($('player')))return [$('player')];
 return [document];
}
function candidates(){
 const s=playing(),shield=locked(s);
 if(shield)return [...s.querySelectorAll('.cm-web-unlock,.cm-app-unlock')].filter(shown);
 return [...new Set(scopes().flatMap(panel=>[...panel.querySelectorAll(controls)]))].filter(x=>{
  if(x.id==='tvReveal'||!shown(x)||x.tabIndex<0&&x.getAttribute('role')!=='button')return false;
  if(x.tagName==='IFRAME'&&!(s?.contains(x)||$('tvTheater')?.contains(x)))return false;
  return !x.closest('.tv-remote')||!$('tvTheater')?.classList.contains('tv-controls-hidden');
 });
}
function keyFor(x){return x.id?'id:'+x.id:x.getAttribute('href')?'href:'+x.getAttribute('href'):x.getAttribute('aria-label')?'label:'+x.getAttribute('aria-label'):null}
function mark(x,{save=true,scroll=true}={}){
 if(!shown(x))return false;
 document.querySelectorAll('.cm-tv-remote-focus').forEach(y=>{if(y!==x)y.classList.remove('cm-tv-remote-focus')});
 x.classList.add('cm-tv-remote-focus');
 if(document.activeElement!==x)try{x.focus({preventScroll:true})}catch(_){x.focus()}
 const r=x.getBoundingClientRect();
 if(scroll&&(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight))try{x.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'})}catch(_){x.scrollIntoView()}
 const key=keyFor(x);if(save&&key){memory[route()]=key;try{sessionStorage.setItem(profileKey,JSON.stringify(Object.fromEntries(Object.entries(memory).slice(-30))))}catch(_){}}
 return true;
}
function initial(list){
 const s=playing(),t=$('tvTheater');
 const remembered=memory[route()];
 return list.find(x=>withinViewport(x)&&remembered&&keyFor(x)===remembered)
 ||(s&&list.find(x=>x.matches('.cm-captain-toggle,.cm-pilot-fullscreen,.cm-pilot-exit')))
 ||(t?.classList.contains('tv-expanded')&&list.find(x=>x.id==='tvMobileChannels'||x.id==='tvPower'))
 ||list.find(x=>x.closest('.tv-channel.active'))
 ||list.find(x=>withinViewport(x)&&x.matches('#entryForm input:not([type=checkbox]),#heroPlay,.cm-title-play-button,.player-cover-play'))
 ||list.find(withinViewport)||list[0];
}
function pick(active,list,key){
 const v=direction[key];if(!v)return null;
 const a=active.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
 let best=null,score=Infinity;
 for(const x of list){
  if(x===active)continue;
  const r=x.getBoundingClientRect(),dx=r.left+r.width/2-ax,dy=r.top+r.height/2-ay;
  const main=dx*v[0]+dy*v[1],cross=Math.abs(dx*v[1]-dy*v[0]);
  if(main<2)continue;
  const n=main+cross*3+cross*cross/(main+1);
  if(n<score){score=n;best=x}
 }
 return best;
}
function reveal(){
 const t=$('tvTheater');
 if(t?.classList.contains('tv-controls-hidden'))$('tvReveal')?.click();
 else if(t&&shown(t))t.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true}));
 const s=playing();if(!s)return;
 const shield=locked(s);
 if(shield){shield.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true}));return}
 const media=s.querySelector(':scope>iframe,:scope>video');
 s.dispatchEvent(new CustomEvent('cinemate:playeractivity',{bubbles:true,detail:{media}}));
}
function gameActive(){return document.documentElement.classList.contains('cm-game-open')&&!document.querySelector('.cm-config-open')}
function click(x){
 if(!shown(x))return false;
 if(x.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit]),textarea,[contenteditable=true]')){mark(x);return 'keyboard'}
 if(x.matches('select,iframe,video[controls]'))return 'native';
 x.click();return true;
}
window.cmAndroidTVKey=function(key,action='down',repeat=false){
 if(gameActive()&&['left','right','up','down','ok'].includes(key))return 'native';
 if(action!=='down')return false;
 if(repeat&&['ok','menu','playPause','play','pause','channelUp','channelDown'].includes(key))return true;
 const t=$('tvTheater'),wasHidden=t?.classList.contains('tv-controls-hidden');
 reveal();
 if(key==='channelUp'||key==='channelDown'){
  if(shown(t))$(key==='channelUp'?'tvNext':'tvPrevious')?.click();return true;
 }
 if(key==='menu'){
  if(shown(t)){$('tvMobileChannels')?.click();mark(initial(candidates()));return true}
  mark(initial(candidates()));return true;
 }
 const player=playing();
 if(['playPause','play','pause','rewind','forward'].includes(key)){
  if(locked(player))return true;
  const target=player?.querySelector(['playPause','play','pause'].includes(key)?'.cm-captain-toggle':key==='rewind'?'.cm-film-rewind':'.cm-captain-skip:not(.cm-film-rewind)');
  if(shown(target)){if(key==='play'&&!target.classList.contains('paused')||key==='pause'&&target.classList.contains('paused'))return true;target.click();return true}
  const video=player?.querySelector(':scope>video');if(video){
   if(['playPause','play','pause'].includes(key)){if(key==='play'||key==='playPause'&&video.paused)video.play().catch(()=>{});else video.pause()}
   else if(Number.isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(key==='rewind'?-10:10)));
   return true;
  }
  return 'native';
 }
 let list=candidates(),active=document.activeElement;
 if(!list.length)return false;
 if(wasHidden||!list.includes(active)){const x=initial(list);mark(x);if(key==='ok'&&x?.matches('.player-cover-play,.cm-title-play-button'))return click(x);return true}
 if(key==='ok')return click(active);
 if(active.matches('iframe,video[controls]'))return 'native';
 if(active.matches('input[type=range],select')&&(key==='left'||key==='right'))return 'native';
 const next=pick(active,list,key);if(next)mark(next);
 else if(direction[key]){
  // A virtualised shelf may not be materialised until it approaches the viewport.
  const v=direction[key];window.scrollBy({left:v[0]*Math.round(innerWidth*.75),top:v[1]*Math.round(innerHeight*.62),behavior:'auto'});
  requestAnimationFrame(()=>{const fresh=candidates();const x=pick(active,fresh,key);if(x)mark(x)});
 }
 return true;
};
window.cmAndroidTVBack=function(){
 const s=playing();if(locked(s)){reveal();return true}
 const guide=$('centralGuide');if(shown(guide)){$('cmGuideClose')?.click();return true}
 if(shown(document.querySelector('.tv-sidebar.is-open'))){$('tvMobileClose')?.click();return true}
 if($('tvTheater')?.classList.contains('tv-expanded')){$('tvFullscreen')?.click();return true}
 const dialog=modal();if(dialog){if(dialog.classList.contains('cm-intro-overlay')){dialog.querySelector('.cm-intro-skip')?.click();return true}const close=dialog.querySelector('button[aria-label="Cerrar"],button[aria-label="Volver"],button.cm-back,button.cm-close,[data-close]');if(shown(close))close.click();else if(typeof dialog.close==='function'&&dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();return true}
 if(gameActive()&&$('gameBack')){$('gameBack').click();return true}
 if(s){const back=s.closest('#player')?.querySelector('#close')||s.nextElementSibling?.querySelector('.cm-view-back');if(back){back.click();return true}}
 if(history.state?.cmLocalView?.keys?.length){history.back();return true}
 if(document.body.classList.contains('film-detail')&&$('close')){$('close').click();return true}
 if(document.body.classList.contains('cm-account-view')||document.body.classList.contains('cm-auth-view')){
  const back=document.querySelector('.cm-surface-back,.cm-library-back');if(shown(back)){back.click();return true}
 }
 return false;
};
let queued=false;
function restore(){queued=false;const list=candidates();if(list.includes(document.activeElement))return;const first=initial(list);if(first)mark(first,{save:false,scroll:false})}
function schedule(){if(!queued){queued=true;requestAnimationFrame(restore)}}
window.addEventListener('popstate',schedule);window.addEventListener('pageshow',schedule);
document.addEventListener('cinemate:detail',schedule);
document.addEventListener('cinemate:catalog',schedule);
schedule();
})();