'use strict';
(()=>{
 const active=new WeakMap();
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const keyOf=x=>String(x.id??x.slug??x.title);
 const shuffled=items=>{const a=items.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 function stop(grid){active.get(grid)?.destroy();active.delete(grid)}
 function mount(grid,extend,options={}){
  stop(grid);
  const tail=document.createElement('div'),button=document.createElement('button');
  tail.className='discovery-tail';tail.style.gridColumn='1 / -1';
  button.className='shelf-all discovery-more';button.type='button';button.textContent='Seguir explorando';tail.append(button);grid.append(tail);
  let frame=0,dead=false,busy=false,observer=null;
  function visible(){return !dead&&tail.isConnected&&!document.hidden&&!document.body.inert&&grid.getClientRects().length&&(!options.visible||options.visible())}
  function destroy(){dead=true;if(frame)cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);tail.remove()}
  function run(manual=false){
   if(!visible()||busy||(!manual&&tail.getBoundingClientRect().top>innerHeight+300))return;
   busy=true;try{const more=extend(tail,manual);if(more===false)destroy()}finally{busy=false}
  }
  function schedule(){if(frame||dead)return;frame=requestAnimationFrame(()=>{frame=0;run()})}
  button.onclick=()=>run(true);
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
  if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))schedule()},{rootMargin:'300px 0px'});observer.observe(tail)}
  active.set(grid,{destroy});schedule();
 }
 function gridList(grid,items,card,options={}){
  stop(grid);
  const mobile=window.CineMATEMobileCatalog;
  const size=mobile?.light?12:24,all=[...new Map(items.map(x=>[keyOf(x),x])).values()];let cursor=0;
  function append(before){const frag=document.createDocumentFragment();for(const item of all.slice(cursor,cursor+size))frag.append(card(item));cursor=Math.min(cursor+size,all.length);grid.insertBefore(frag,before);return cursor<all.length}
  let more=append(null);
  while(more&&cursor<(mobile?.count||0))more=append(null);
  if(mobile)window.CineMATEArt?.prime?.(grid);
  if(more)mount(grid,(tail)=>append(tail),options);
 }
 function shelves(grid,groups,add,options={}){
  stop(grid);
  const available=groups.filter(g=>g.items?.length);
  if(!available.length)return;
  const queues=new Map(),seen=new Map(),rows=[];let groupQueue=[],last='';
  for(const g of available){
   const initial=new Set((g.initial||[]).map(keyOf));
   queues.set(g.key,shuffled(g.items.filter(x=>!initial.has(keyOf(x)))));
   seen.set(g.key,initial);
  }
  function nextGroup(){
   if(!groupQueue.length){groupQueue=shuffled(available);if(groupQueue.length>1&&groupQueue[0].key===last)groupQueue.push(groupQueue.shift())}
   const g=groupQueue.shift();last=g.key;return g;
  }
  function nextItems(g){
   const unique=[...new Map(g.items.map(x=>[keyOf(x),x])).values()];
   let queue=queues.get(g.key)||[],previous=seen.get(g.key)||new Set(),out=[],picked=new Set();
   const limit=Math.min(12,unique.length);
   while(out.length<limit){
    if(!queue.length){const fresh=shuffled(unique);queue=[...fresh.filter(x=>!previous.has(keyOf(x))),...fresh.filter(x=>previous.has(keyOf(x)))]}
    const x=queue.shift(),id=keyOf(x);if(picked.has(id))continue;picked.add(id);out.push(x);
   }
   queues.set(g.key,queue);seen.set(g.key,picked);return out;
  }
  mount(grid,(tail,manual)=>{
   let first=null;
   for(let i=0;i<2;i++){
    if(rows.length>=6){
     const old=rows[0];if(old.contains(document.activeElement)||old.getBoundingClientRect().bottom>0)break;
     const anchor=old.nextElementSibling,before=anchor?.getBoundingClientRect().top||0;
     options.remove?.(old);old.remove();rows.shift();
     if(anchor?.isConnected){const delta=anchor.getBoundingClientRect().top-before;if(Math.abs(delta)>.5)window.scrollBy({top:delta,behavior:'instant'})}
    }
    const g=nextGroup(),row=add(g,nextItems(g),tail);
    if(row){rows.push(row);if(!first)first=row}
   }
   if(manual&&first){first.scrollIntoView({block:'start',behavior:reduced()?'instant':'smooth'})}
   return true;
  },options);
 }
 window.CineMATECatalogScroll={stop,gridList,shelves};
})();
