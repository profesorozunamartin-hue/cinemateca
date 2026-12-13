'use strict';
(()=>{
 const active=new WeakMap();
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 
 function clearMotion(rail){
  const state=active.get(rail);if(!state)return;
  clearTimeout(state.timer);active.delete(rail);
 }
 function slide(rail,delta){
  if(!rail?.isConnected||!Number.isFinite(delta)||!delta)return;
  const from=rail.scrollLeft,previous=active.get(rail),base=previous?.target??from;
  const max=Math.max(0,rail.scrollWidth-rail.clientWidth);
  const first=rail.firstElementChild,second=first?.nextElementSibling;
  const step=second?second.offsetLeft-first.offsetLeft:0;
  const raw=clamp(base+delta,0,max);
  const target=raw===0||raw===max||step<=0?raw:clamp(Math.round(raw/step)*step,0,max);
  // Prepare the destination before motion. Keep scroll snapping disabled for this
  // rail after using its buttons: restoring it can cause a second abrupt jump.
  warm(rail,target,true);
  clearMotion(rail);
  rail.style.scrollSnapType='none';
  rail.style.scrollBehavior='auto';
  if(Math.abs(target-from)<1)return;
  const state={target,timer:0};active.set(rail,state);
  state.timer=setTimeout(()=>{if(active.get(rail)===state){clearMotion(rail);schedule(rail)}},850);
  // Explicit user-requested navigation uses the browser's native smooth scroll
  // instead of main-thread per-frame scrollLeft assignments.
  rail.scrollTo({left:target,behavior:'smooth'});
 }

 // Warm only the current screen and nearby cards; keep distant rows lazy.
 const mounted=new WeakSet(),pending=new Set(),lastWindow=new WeakMap();
 let warmFrame=0;
 function warm(rail,target=rail.scrollLeft,force=false){
  if(!rail.isConnected||!rail.clientWidth||document.hidden)return;
  const rect=rail.getBoundingClientRect();
  if(!force&&(rect.bottom<-280||rect.top>innerHeight+280))return;
  if(!force&&active.has(rail))return;
  const children=rail.children,first=children[0],second=children[1];
  if(!first)return;
  const step=second?Math.abs(second.getBoundingClientRect().left-first.getBoundingClientRect().left):first.getBoundingClientRect().width;
  if(!step)return;
  const width=rail.clientWidth;
  const lo=Math.max(0,Math.floor((target-width*.6)/step));
  const hi=Math.min(children.length,Math.ceil((target+width*2)/step)+1,lo+24);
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
 },{rootMargin:'280px 0px',threshold:0}):null;
 function register(rail){
  if(!mounted.has(rail)){
   mounted.add(rail);observer?.observe(rail);
   let timer=0;
   rail.addEventListener('scroll',()=>{if(active.has(rail)||timer)return;timer=setTimeout(()=>{timer=0;schedule(rail)},120)},{passive:true});
   rail.addEventListener('scrollend',()=>{clearMotion(rail);schedule(rail)},{passive:true});
   for(const event of ['pointerdown','wheel'])rail.addEventListener(event,()=>clearMotion(rail),{passive:true});
  }
  schedule(rail);
 }
 function discover(node){
  if(node.nodeType!==1)return;
  if(node.matches('.shelf-rail'))register(node);
  for(const rail of node.querySelectorAll('.shelf-rail'))register(rail);
  const parent=node.closest('.shelf-rail');if(parent){lastWindow.delete(parent);register(parent)}
 }
 function init(){
  discover(document.body);
  if(typeof MutationObserver==='function')new MutationObserver(records=>{
   for(const record of records){for(const node of record.addedNodes)discover(node)}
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
