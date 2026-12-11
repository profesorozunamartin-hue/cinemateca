'use strict';
(()=>{
 const src='/cinemate-intro.mp4?v=2', key='cm-intro-seen-v2';
 const home=()=>['/','/index.html'].includes(location.pathname)&&!location.search&&!document.body.classList.contains('film-detail')&&(!location.hash||location.hash==='#hero');
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let active=false,seen=false,available=null;
 const css=document.createElement('style');
 css.textContent=`
 .cm-intro-overlay{position:fixed;inset:0;z-index:2147483600;background:#101114;display:grid;place-items:center;overflow:hidden;opacity:1;transition:opacity .32s ease;isolation:isolate}
 .cm-intro-overlay video{display:block;width:100%;height:100%;object-fit:cover;object-position:center;background:#101114;transition:transform .34s cubic-bezier(.55,.02,.8,.3),opacity .34s ease}
 .cm-intro-line{position:absolute;left:0;right:0;top:50%;height:3px;transform:scaleX(0);opacity:0;background:linear-gradient(90deg,transparent,#2b8f88,#e8c67c,#fff3cc,#e8c67c,#2b8f88,transparent);box-shadow:0 0 18px #d5b16d,0 0 30px #1e9183;pointer-events:none}
 .cm-intro-overlay.cm-collapse video{transform:scaleY(.004);opacity:0}
 .cm-intro-overlay.cm-collapse .cm-intro-line{animation:cm-intro-flash .58s ease-in-out both}
 .cm-intro-overlay.cm-out{opacity:0;pointer-events:none}
 .cm-intro-overlay .cm-intro-skip{position:absolute;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));background:#101114b0;color:#fff;border:1px solid #ffffff50;border-radius:999px;padding:9px 15px;font:500 14px system-ui;cursor:pointer}
 .cm-intro-overlay.cm-collapse .cm-intro-skip{opacity:0;pointer-events:none}
 body.cm-intro-active{overflow:hidden!important}
 body.cm-intro-shown #startupSplash{display:none!important}
 @keyframes cm-intro-flash{0%{transform:scaleX(1);opacity:0}30%{transform:scaleX(.85);opacity:1}100%{transform:scaleX(0);opacity:0}}
 @media(prefers-reduced-motion:reduce){.cm-intro-overlay,.cm-intro-overlay video{transition:none}.cm-intro-overlay.cm-collapse .cm-intro-line{animation:none}}
 `;
 document.head.append(css);
 async function ready(){if(available!==null)return available;const c=new AbortController(),timer=setTimeout(()=>c.abort(),1800);try{const r=await fetch(src,{method:'HEAD',signal:c.signal,cache:'default'});available=r.ok&&/^video\//i.test(r.headers.get('content-type')||'');return available}catch{return false}finally{clearTimeout(timer)}}
 function play(manual=false){
  if(active||!home())return;
  if(!manual&&reduced())return;
  active=true;
  const overlay=document.createElement('div');overlay.className='cm-intro-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','Presentación de CineMATE');
  const v=document.createElement('video');v.playsInline=true;v.preload='auto';v.muted=!manual;v.setAttribute('playsinline','');v.setAttribute('disablepictureinpicture','');v.tabIndex=-1;
  const line=document.createElement('div');line.className='cm-intro-line';line.setAttribute('aria-hidden','true');
  const skip=document.createElement('button');skip.type='button';skip.className='cm-intro-skip';skip.textContent='Omitir';
  overlay.append(v,line,skip);document.body.append(overlay);
  document.body.classList.add('cm-intro-active','cm-intro-shown');
  let ended=false,started=false;
  const focus=document.activeElement;
  const end=animate=>{if(ended)return;ended=true;clearTimeout(startTimer);clearTimeout(hardTimer);v.pause();document.removeEventListener('keydown',escape,true);if(animate&&!reduced()){overlay.classList.add('cm-collapse');setTimeout(()=>overlay.classList.add('cm-out'),450);setTimeout(remove,800)}else remove()};
  function remove(){overlay.remove();v.removeAttribute('src');v.load();document.body.classList.remove('cm-intro-active');active=false;if(manual&&focus?.isConnected)focus.focus({preventScroll:true})}
  const escape=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();end(false)}};
  document.addEventListener('keydown',escape,true);
  skip.onclick=()=>end(false);
  const startTimer=setTimeout(()=>{if(!started)end(false)},1800);
  const hardTimer=setTimeout(()=>end(started),8500);
  v.addEventListener('playing',()=>{started=true;clearTimeout(startTimer);seen=true;try{sessionStorage.setItem(key,'1')}catch{}},{once:true});
  v.addEventListener('ended',()=>end(true),{once:true});v.addEventListener('error',()=>end(false),{once:true});
  v.src=src;v.play().catch(()=>{if(!v.muted){v.muted=true;v.play().catch(()=>end(false))}else end(false)});
 }
 const logo=document.querySelector('.masthead .logo');if(logo){logo.title='Reproducir presentación de CineMATE';logo.addEventListener('click',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!home()||available!==true)return;e.preventDefault();if(active)return;window.scrollTo({top:0,behavior:'instant'});play(true)})}
 try{seen=sessionStorage.getItem(key)==='1'}catch{}
 if(home())ready().then(ok=>{if(ok&&!seen&&!active&&home()&&window.scrollY<80)play(false)});
})();