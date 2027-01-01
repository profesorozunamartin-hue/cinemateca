'use strict';
(()=>{
 const mobile=window.CineMATEMobileCatalog;
 const margin=mobile?.save?30:mobile?.light?130:280;
 const active=new WeakMap();
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 
 function clearMotion(rail){
 const state=active.get(rail);if(!state)return;
 cancelAnimationFrame(state.frame);active.delete(rail);
}
function slide(rail,delta){
 if(!rail?.isConnected||!Number.isFinite(delta)||!delta)return;
 const from=rail.scrollLeft,previous=active.get(rail),base=previous?.target??from;
 const max=Math.max(0,rail.scrollWidth-rail.clientWidth);
 const first=rail.firstElementChild,second=first?.nextElementSibling;
 const step=second?second.offsetLeft-first.offsetLeft:0;
 const raw=clamp(base+delta,0,max);
 const target=raw===0||raw===max||step<=0?raw:clamp(Math.round(raw/step)*step,0,max);
 clearMotion(rail);
 rail.style.setProperty('scroll-snap-type','none','important');
 rail.style.setProperty('scroll-behavior','auto','important');
 if(Math.abs(target-from)<1){schedule(rail);return}
 const state={target,frame:0};active.set(rail,state);
 warm(rail,target,true);
 let elapsed=0,last=null;
 const duration=1200;
 function tick(now){
  if(active.get(rail)!==state)return;
  if(!rail.isConnected){clearMotion(rail);return}
  if(last!==null)elapsed+=Math.min(34,Math.max(0,now-last));
  last=now;
  const t=clamp(elapsed/duration,0,1),ease=t*t*(3-2*t);
  rail.scrollLeft=from+(target-from)*ease;
  if(t<1)state.frame=requestAnimationFrame(tick);
  else{rail.scrollLeft=target;clearMotion(rail);schedule(rail)}
 }
 state.frame=requestAnimationFrame(tick);
}

 // Warm only the current screen and nearby cards; keep distant rows lazy.
 const lastAhead=new WeakMap();
 const mounted=new WeakSet(),pending=new Set(),lastWindow=new WeakMap();
 let warmFrame=0;
 function warm(rail,target=rail.scrollLeft,force=false){
  if(!rail.isConnected||!rail.clientWidth||document.hidden||document.body.inert)return;
  const rect=rail.getBoundingClientRect();
  if(!force&&(rect.bottom<-margin||rect.top>innerHeight+margin))return;
  if(!force&&active.has(rail))return;
  const children=rail.children,first=children[0],second=children[1];
  if(!first)return;
  const step=second?Math.abs(second.getBoundingClientRect().left-first.getBoundingClientRect().left):first.getBoundingClientRect().width;
  if(!step)return;
  const width=rail.clientWidth;
  const lo=Math.max(0,Math.floor((target-width*(mobile?.save?0:mobile?.light ? 0.25 : 0.6))/step));
  const hi=Math.min(children.length,Math.ceil((target+width*(mobile?.save?1:mobile?.light?1.25:2))/step)+(mobile?.save?0:1),lo+24);
  if(mobile&&window.CineMATEPosterWindow&&rect.bottom>0&&rect.top<innerHeight){
   const firstIndex=Math.floor(target/step),end=Math.ceil((target+width)/step);
   const span=firstIndex+':'+end+':'+children.length;
   if(force||lastAhead.get(rail)!==span){
    lastAhead.set(rail,span);
    window.CineMATEPosterWindow(rail,firstIndex,end);
   }
  }
  const key=lo+':'+hi+':'+children.length;
  if(!force&&lastWindow.get(rail)===key)return;
  lastWindow.set(rail,key);
  for(let i=lo;i<hi;i++){
   const card=children[i];
   const poster=card.querySelector('.poster');
   if(poster&&typeof poster.cmLoadPoster==='function')poster.cmLoadPoster();
   if(typeof card.cmThumbLoad==='function'&&!card.cmThumbWarmed){card.cmThumbWarmed=true;card.cmThumbLoad()}
   for(const img of card.querySelectorAll('img')){
    if(!img.getAttribute('src')&&!img.getAttribute('srcset'))continue;
    if(img.loading==='lazy')img.loading='eager';
    if(!img.complete&&img.fetchPriority==='low')img.fetchPriority='auto';
   }
  }
 }
 function schedule(rail){
  if(!rail?.isConnected)return;
  pending.add(rail);
  if(warmFrame)return;
  warmFrame=requestAnimationFrame(()=>{warmFrame=0;for(const row of pending)warm(row);pending.clear()});
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting)schedule(entry.target);
 },{rootMargin:margin+'px 0px',threshold:0}):null;
 function register(rail){
  if(!mounted.has(rail)){
   mounted.add(rail);observer?.observe(rail);
   let timer=0;
   rail.addEventListener('scroll',()=>{
    if(active.has(rail)||timer)return;
    if(mobile&&window.CineMATEPosterWindow){schedule(rail);return}
    timer=setTimeout(()=>{timer=0;schedule(rail)},120)
   },{passive:true});
   rail.addEventListener('scrollend',()=>{if(!active.has(rail))schedule(rail)},{passive:true});
   for(const event of ['pointerdown','wheel'])rail.addEventListener(event,()=>clearMotion(rail),{passive:true});
  }
  schedule(rail);
 }
 function discover(node){
  if(node.nodeType!==1)return;
  if(node.matches('.shelf-rail'))register(node);
  for(const rail of node.querySelectorAll('.shelf-rail'))register(rail);
  const parent=node.closest('.shelf-rail');if(parent){lastWindow.delete(parent);lastAhead.delete(parent);register(parent)}
 }
 function init(){
  discover(document.body);
  if(mobile)window.addEventListener('cinemate:catalog-resume',()=>{
   for(const rail of document.querySelectorAll('.shelf-rail'))schedule(rail)
  });
  if(typeof MutationObserver==='function')new MutationObserver(records=>{
   for(const record of records){
    if(mobile&&record.target.closest?.('.cm-continuity-screen,#cmPhoneTitle'))continue;
    for(const node of record.addedNodes)discover(node)
   }
  }).observe(document.body,{childList:true,subtree:true});
  // Keep mouse clicks on side arrows from moving focus/scrolling the rail.
  // Keyboard activation remains fully supported.
  document.addEventListener('mousedown',e=>{if(e.button===0&&e.target.closest?.('.shelf-arrow'))e.preventDefault()},{capture:true});
  document.addEventListener('pointerover',e=>{
   const button=e.target.closest?.('.shelf-arrow');if(!button)return;
   const rail=button.closest('.shelf-frame')?.querySelector('.shelf-rail');if(!rail)return;
   const target=clamp(rail.scrollLeft+(button.classList.contains('shelf-prev')?-1:1)*rail.clientWidth,0,Math.max(0,rail.scrollWidth-rail.clientWidth));
   warm(rail,target,true);
  },{passive:true});
  if(!observer)window.addEventListener('scroll',()=>{for(const rail of document.querySelectorAll('.shelf-rail'))schedule(rail)},{passive:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();

 window.CineMATESlideShelf=slide;
})();
