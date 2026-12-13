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
 window.CineMATESlideShelf=slide;
})();
