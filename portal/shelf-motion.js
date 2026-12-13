'use strict';
(()=>{
 const active=new WeakMap();
 const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function slide(rail,delta){
  if(!rail?.isConnected||!Number.isFinite(delta)||!delta)return;
  const previous=active.get(rail),from=rail.scrollLeft,base=previous?.target??from;
  previous?.cancel();
  const max=Math.max(0,rail.scrollWidth-rail.clientWidth);
  const first=rail.firstElementChild,second=first?.nextElementSibling;
  const step=second?Math.abs(second.getBoundingClientRect().left-first.getBoundingClientRect().left):0;
  const raw=clamp(base+delta,0,max);
  const target=raw===0||raw===max||!step?raw:clamp(Math.round(raw/step)*step,0,max);
  warm(rail,target,true);
  if(reduced()||Math.abs(target-from)<1){rail.scrollTo({left:target,behavior:'instant'});return}
  const oldSnap=rail.style.scrollSnapType,oldBehavior=rail.style.scrollBehavior;
  rail.style.scrollSnapType='none';rail.style.scrollBehavior='auto';
  const duration=520;
  let start=null,frame=0;
  function finish(){cancelAnimationFrame(frame);rail.style.scrollSnapType=oldSnap;rail.style.scrollBehavior=oldBehavior;rail.removeEventListener('pointerdown',finish);rail.removeEventListener('wheel',finish);active.delete(rail)}
  function tick(now){
   if(!rail.isConnected){finish();return}
   if(start===null)start=now;
   const t=clamp((now-start)/duration,0,1),ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
   rail.scrollLeft=from+(target-from)*ease;
   if(t<1)frame=requestAnimationFrame(tick);else{rail.scrollLeft=target;finish()}
  }
  active.set(rail,{target,cancel:finish});
  rail.addEventListener('pointerdown',finish,{passive:true});rail.addEventListener('wheel',finish,{passive:true});
  frame=requestAnimationFrame(tick);
 }

 // Warm only the current screen and nearby cards; keep distant rows lazy.
 const mounted=new WeakSet(),pending=new Set();
 let warmFrame=0;
 function warm(rail,target=rail.scrollLeft,force=false){
  if(!rail.isConnected||!rail.clientWidth||document.hidden)return;
  const rect=rail.getBoundingClientRect();
  if(!force&&(rect.bottom<-280||rect.top>innerHeight+280))return;
  const children=rail.children,first=children[0],second=children[1];
  if(!first)return;
  const step=second?Math.abs(second.getBoundingClientRect().left-first.getBoundingClientRect().left):first.getBoundingClientRect().width;
  if(!step)return;
  const width=rail.clientWidth;
  const lo=Math.max(0,Math.floor((target-width*.6)/step));
  const hi=Math.min(children.length,Math.ceil((target+width*2)/step)+1,lo+24);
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
  if(!mounted.has(rail)){mounted.add(rail);observer?.observe(rail);rail.addEventListener('scroll',()=>schedule(rail),{passive:true})}
  schedule(rail);
 }
 function discover(node){
  if(node.nodeType!==1)return;
  if(node.matches('.shelf-rail'))register(node);
  for(const rail of node.querySelectorAll('.shelf-rail'))register(rail);
  const parent=node.closest('.shelf-rail');if(parent)register(parent);
 }
 function init(){
  discover(document.body);
  if(typeof MutationObserver==='function')new MutationObserver(records=>{
   for(const record of records){for(const node of record.addedNodes)discover(node)}
  }).observe(document.body,{childList:true,subtree:true});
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
