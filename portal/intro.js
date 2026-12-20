'use strict';
(()=>{
 const src='/cinemate-intro.mp4?v=2';
 const home=()=>['/','/index.html'].includes(location.pathname)&&!location.search&&!document.body.classList.contains('film-detail')&&(!location.hash||location.hash==='#hero');
 const nativeMobile=/CineMATE-Mobile\//.test(navigator.userAgent);
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const desktop=()=>matchMedia('(any-pointer: fine)').matches;
 let active=false;
 const css=document.createElement('style');
 css.textContent=`
 .cm-intro-overlay{position:fixed;inset:0;z-index:2147483600;background:#101114;display:grid;place-items:center;overflow:hidden;opacity:1;transition:opacity .32s ease;isolation:isolate}
 .cm-intro-overlay video{display:block;width:100%;height:100%;object-fit:cover;object-position:center;background:#101114;transition:transform .34s cubic-bezier(.55,.02,.8,.3),opacity .34s ease}
 .cm-intro-line{position:absolute;left:0;right:0;top:50%;height:3px;transform:scaleX(0);opacity:0;background:linear-gradient(90deg,transparent,#2b8f88,#e8c67c,#fff3cc,#e8c67c,#2b8f88,transparent);box-shadow:0 0 18px #d5b16d,0 0 30px #1e9183;pointer-events:none}
 .cm-intro-overlay.cm-collapse video{transform:scaleY(.004);opacity:0}
 .cm-intro-overlay.cm-collapse .cm-intro-line{animation:cm-intro-flash .58s ease-in-out both}
 .cm-intro-overlay.cm-out{opacity:0;pointer-events:none}
 .cm-intro-overlay .cm-intro-skip{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));background:#101114b0;color:#fff;border:1px solid #ffffff50;border-radius:999px;padding:9px 15px;font:500 14px system-ui;cursor:pointer}
 .cm-intro-overlay .cm-intro-sound{right:auto;left:max(16px,env(safe-area-inset-left));}
 .cm-intro-overlay .cm-intro-sound[hidden]{display:none!important}
 .cm-intro-overlay.cm-collapse .cm-intro-skip{opacity:0;pointer-events:none}
 body.cm-intro-active{overflow:hidden!important}
 body.cm-entry.cm-intro-active>.entry-main{visibility:hidden}
 body.cm-intro-shown #startupSplash{display:none!important}
 @keyframes cm-intro-flash{0%{transform:scaleX(1);opacity:0}30%{transform:scaleX(.85);opacity:1}100%{transform:scaleX(0);opacity:0}}
 @media(prefers-reduced-motion:reduce){.cm-intro-overlay:not(.cm-intro-desktop),.cm-intro-overlay:not(.cm-intro-desktop) video{transition:none}.cm-intro-overlay:not(.cm-intro-desktop).cm-collapse .cm-intro-line{animation:none}}
 /* The requested cinematic shutdown remains visible on desktop, independently of the video layer. */
 .cm-intro-desktop.cm-collapse{background:#101114}
 .cm-intro-desktop video{transform-origin:center;will-change:transform,opacity}
 .cm-intro-desktop .cm-intro-line{z-index:3;height:3px;transform-origin:center;will-change:transform,opacity}
 .cm-intro-desktop.cm-collapse .cm-intro-line{animation:cm-intro-desktop-flash .72s ease-in-out both}
 @keyframes cm-intro-desktop-flash{0%{transform:scaleX(1);opacity:0}20%{transform:scaleX(1);opacity:1}48%{transform:scaleX(.85);opacity:1}100%{transform:scaleX(0);opacity:0}}
 `;
 document.head.append(css);
 function play(manual=false,onDone=null){
  if(active||(!home()&&!document.body.classList.contains('cm-entry')))return;
  active=true;
  const isDesktop=desktop(),entryTransition=document.body.classList.contains('cm-entry')&&typeof onDone==='function';
  const overlay=document.createElement('div');overlay.className='cm-intro-overlay'+(isDesktop?' cm-intro-desktop':'');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','Presentación de CineMATE');
  const v=document.createElement('video');v.playsInline=true;v.preload='auto';v.defaultMuted=false;v.muted=false;v.setAttribute('playsinline','');v.setAttribute('disablepictureinpicture','');v.tabIndex=-1;
  const line=document.createElement('div');line.className='cm-intro-line';line.setAttribute('aria-hidden','true');
  const skip=document.createElement('button');skip.type='button';skip.className='cm-intro-skip';skip.textContent='Omitir';
  const sound=document.createElement('button');sound.type='button';sound.className='cm-intro-skip cm-intro-sound';sound.textContent='Activar sonido';sound.hidden=true;
  overlay.append(v,line,skip,sound);document.body.append(overlay);
  document.body.classList.add('cm-intro-active','cm-intro-shown');
  document.documentElement.classList.remove('cm-intro-pending');
  let ended=false,started=false,hardTimer;
  const focus=document.activeElement;
  const end=animate=>{if(ended)return;ended=true;clearTimeout(startTimer);clearTimeout(hardTimer);v.pause();document.removeEventListener('keydown',escape,true);if(animate&&(isDesktop||!reduced())){overlay.classList.add('cm-collapse');const fadeAt=isDesktop?740:450;if(!entryTransition)setTimeout(()=>overlay.classList.add('cm-out'),fadeAt);setTimeout(remove,isDesktop?1080:800)}else remove()};
  function remove(){if(entryTransition){overlay.classList.add('cm-collapse');overlay.replaceChildren();v.removeAttribute('src');v.load();onDone();return}overlay.remove();v.removeAttribute('src');v.load();document.body.classList.remove('cm-intro-active');active=false;if(manual&&focus?.isConnected)focus.focus({preventScroll:true});if(typeof onDone==='function')onDone()}
  const escape=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();end(false)}};
  document.addEventListener('keydown',escape,true);
  skip.onclick=()=>end(false);
  const startTimer=setTimeout(()=>{if(!started)end(false)},7500);
  v.addEventListener('playing',()=>{if(ended)return;started=true;clearTimeout(startTimer);hardTimer=setTimeout(()=>end(true),Math.max(8500,Number.isFinite(v.duration)?v.duration*1000+2000:8500))},{once:true});
  v.addEventListener('ended',()=>end(true),{once:true});v.addEventListener('error',()=>end(false),{once:true});
  sound.onclick=()=>{if(ended)return;v.muted=false;v.volume=1;v.play().then(()=>{sound.hidden=true}).catch(()=>{if(ended)return;v.muted=true;v.play().catch(()=>end(false))})};
  v.src=src;v.volume=1;v.play().catch(()=>{if(ended)return;v.muted=true;v.play().then(()=>{if(!ended&&v.muted)sound.hidden=false}).catch(()=>end(false))});
 }
 if(document.body.classList.contains('cm-entry')){window.CMPlayEntryIntro=done=>play(true,done);return}
 let entryPlayed=false;try{entryPlayed=sessionStorage.getItem('cm-entry-intro-completed')==='1';if(entryPlayed)sessionStorage.removeItem('cm-entry-intro-completed')}catch(_){}
 const logo=document.querySelector('.masthead .logo');if(logo){logo.title='Reproducir presentación de CineMATE';logo.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!home())return;e.preventDefault();if(active)return;window.scrollTo({top:0,behavior:'instant'});play(true)})}
 // Start directly, without a preliminary HEAD request or a stored session flag.
 // Returning from another CineMATE section should not interrupt navigation.
 const nav=performance.getEntriesByType('navigation')[0];
 let internal=false;try{const ref=new URL(document.referrer);internal=ref.origin===location.origin&& !['/','/index.html'].includes(ref.pathname)}catch{}
 if(entryPlayed){document.documentElement.classList.remove('cm-intro-pending');if(nativeMobile)try{sessionStorage.setItem('cm-mobile-intro-seen','1')}catch(_){};return}
 if(nativeMobile){
  let shown=false,manual=false;try{shown=sessionStorage.getItem('cm-mobile-intro-seen')==='1';manual=sessionStorage.getItem('cm-mobile-intro-manual')==='1'}catch(_){}
  if(home()&&(manual||(!shown&&nav?.type!=='back_forward'))){try{sessionStorage.setItem('cm-mobile-intro-seen','1');sessionStorage.removeItem('cm-mobile-intro-manual')}catch(_){}play(manual)}
  else document.documentElement.classList.remove('cm-intro-pending');
 }else if(home()&&nav?.type!=='back_forward'&&(!internal||nav?.type==='reload'))play(false);
 else document.documentElement.classList.remove('cm-intro-pending');
})();