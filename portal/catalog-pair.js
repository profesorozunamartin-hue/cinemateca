'use strict';
(()=>{
 // Keep the entry page and at most two additional public catalog lists.
 // Each grid keeps its own document, scroll rails and event listeners.
 if(self!==top||!window.CineMATEMobileCatalog||!('inert' in HTMLElement.prototype)||
    !/Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent)||
    /CineMATE|WebView|; wv|SmartTV|Android TV|GoogleTV|Version\/4\.0/i.test(navigator.userAgent)||
    navigator.deviceMemory<=2||navigator.connection?.saveData||/^(slow-)?2g$/.test(navigator.connection?.effectiveType)||(location.hash&&location.hash!=='#hero'))return;
 const section=path=>/^\/(?:index(?:\.html)?)?$/.test(path)?'inicio':
  /^\/(peliculas|series|infantil|musica|documentales)(?:\.html)?$/.exec(path)?.[1];
 const home=section(location.pathname);
 const listRoute=()=> (!location.hash||(section(location.pathname)==='inicio'&&location.hash==='#hero'))&&
  [...new URLSearchParams(location.search).keys()].every(k=>
   section(location.pathname)==='peliculas'?['buscar','tipo','genero'].includes(k):k==='grupo');
 if(!home||!listRoute())return;
 const route=()=>location.pathname+location.search;
 const views=new Map(),saved=new Map();
 const limit=window.CineMATEMobileCatalog.light?1:2;
 const current=()=>active===home?document:views.get(active)?.frame.contentDocument;
 let hostPath=route(),pendingBack=false,controller;
 const root=document.documentElement,originalTitle=document.title;
 let active=home,generation=0,disabled=false,homeY=0;
 const focus=new Map();
 // Save the visible list before leaving for a full document (including a
 // provider page). Never save iframe content, account data or playback URLs.
 function rememberList(){
  if(active===home){window.CineMATEMobileCatalog.saveList();return}
  const doc=current();
  if(!doc||!listRoute()||section(location.pathname)!==active)return;
  const list={url:route(),y:doc.defaultView.scrollY,
   x:Array.from(doc.querySelectorAll('.shelf-rail'),r=>r.scrollLeft),
   query:doc.querySelector('#seriesSearch,#collectionSearch,#search')?.value||'',
   count:doc.querySelectorAll('#grid>.film,#collectionGrid>.film').length};
  saved.set(active,list);
  try{history.replaceState({...history.state,cmList:list},'',location.href)}catch{}
 }
 const clean=doc=>doc&&!doc.querySelector('dialog[open],body.film-detail,body.cm-account-view,body.cm-auth-view,video,audio,iframe:not(.cm-pair),#cmPhoneTitle[open],#collectionDetail:not([hidden]),.cm-radios[aria-busy=true]');
 const ready=doc=>doc?.readyState==='complete'&&doc.querySelector('#grid .film .poster,#collectionGrid .film .poster')&&
  !doc.querySelector('#seriesStatus[aria-busy=true],#collectionStatus[aria-busy=true],#status[aria-busy=true],#retry:not([hidden]),.cm-intro-overlay');
 const css=document.createElement('style');
 css.textContent=`
 html.cm-pair-open{overflow:hidden!important}
 html.cm-pair-open>body{visibility:hidden!important;pointer-events:none!important}
 html>iframe.cm-pair{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;border:0!important;z-index:2147483647!important;background:var(--bg,#101114)}
 html>iframe.cm-pair[inert]{visibility:hidden!important;pointer-events:none!important}`;
 document.head.append(css);
 function drop(key){
  const view=views.get(key);
  if(!view)return;
  views.delete(key);focus.delete(key);
  view.dispose();view.frame.remove()
 }
 function load(key,path){
  // Evict the least recently used hidden list, never the current screen.
  if(views.size>=limit){
   const victim=[...views.keys()].find(k=>k!==active);
   if(!victim)return Promise.reject(Error('memory'));
   drop(victim)
  }
  const frame=document.createElement('iframe');
  frame.title=key;frame.className='cm-pair';frame.inert=true;
  const view={frame};
  views.set(key,view);
  view.promise=new Promise((resolve,reject)=>{
   let timer,deadline,attached=false;
   function stop(){clearTimeout(timer);clearTimeout(deadline)}
   function fail(){stop();reject(Error('catalog'))}
   view.dispose=()=>{frame.onload=null;fail()};
   deadline=setTimeout(fail,6500);
   frame.onload=()=>{
    if(attached){if(active===key)location.reload();else drop(key);return}
    const doc=frame.contentDocument;
    if(!doc||section(doc.location.pathname)!==key||doc.location.search||doc.location.hash)return fail();
    attached=true;
    const win=frame.contentWindow;
    win.cmLeaveCatalog=leave;
    win.addEventListener('click',click,true);
    for(const type of ['pointerdown','input','keydown'])win.addEventListener(type,interrupt,true);
    function check(){
     if(!ready(doc)){timer=setTimeout(check,40);return}
     stop();
     const state=saved.get(key);
     if(state){
      const field=doc.querySelector('#seriesSearch,#collectionSearch');
      if(field&&state.query){field.value=state.query;field.dispatchEvent(new win.Event('input',{bubbles:true}))}
      win.CineMATEMobileCatalog?.restore({...state,url:doc.location.pathname})
     }
     frame.title=doc.title;resolve()
    }
    check()
   };
   frame.src=path;root.append(frame)
  });
  return view.promise
 }
 function cancel(){generation++;controller?.abort();controller=null;pendingBack=false}
 function interrupt(){if(!pendingBack)cancel()}
 function leave(url){
  cancel();
  rememberList();
  const dest=new URL(url,location.origin);
  if(dest.origin!==location.origin)return;
  // A hash on an embedded home must enter the account UI at the top level.
  if(active!==home&&dest.pathname==='/'&&location.pathname==='/'&&dest.hash)dest.pathname='/index.html';
  location.assign(dest.href)
 }
 function disable(){
  disabled=true;cancel();
  for(const key of views.keys())drop(key);
  saved.clear();focus.clear();
  if(active!==home)location.reload()
 }
 async function verify(path){
  // Always pass the existing Pages access gate before reusing a document.
  controller?.abort();
  const check=controller=new AbortController();
  const timeout=setTimeout(()=>check.abort(),4500);
  let response;
  try{response=await fetch(path,{method:'HEAD',cache:'no-store',credentials:'same-origin',signal:check.signal})}
  finally{clearTimeout(timeout);if(controller===check)controller=null}
  const dest=new URL(response.url),expected=new URL(path,location.origin);
  if(!response.ok||dest.origin!==location.origin||section(dest.pathname)!==section(expected.pathname)||
     dest.search!==expected.search||dest.hash||!response.headers.get('content-type')?.includes('text/html'))throw Error('access')
 }
 async function show(path,pop){
  const token=++generation,key=section(new URL(path,location.origin).pathname),from=location.href;
  pendingBack=pop;
  if(!pop&&active===home)hostPath=route();
  if(!pop&&key===home)path=hostPath;
  try{
   const known=views.get(key);
   if(key!==home&&!known)await load(key,path);
   else{
    if(known)await known.promise;
    if(token!==generation)return;
    await verify(path)
   }
   if(token!==generation||from!==location.href){
    const stale=views.get(key);
    if(stale&&key!==active&&stale.frame.contentDocument?.body)stale.frame.contentDocument.body.inert=true;
    return
   }
   const old=current(),next=views.get(key);
   const doc=key===home?document:next?.frame.contentDocument;
   if(!clean(old)||!clean(doc)||!clean(document))throw Error('inactive');
   if(next&&(section(doc.location.pathname)!==key||doc.location.search||doc.location.hash))throw Error('route');
   focus.set(active,old.activeElement);
   if(active===home)homeY=scrollY;
   if(!pop){
    rememberList();
    history.replaceState({...history.state,cmPair:active},'',location.href);
    history.pushState({cmPair:key},'',path)
   }
   active=key;pendingBack=false;
   const inside=key!==home;
   if(next){views.delete(key);views.set(key,next)}
   root.classList.toggle('cm-pair-open',inside);
   document.body.inert=inside;
   for(const [name,view] of views){
    view.frame.inert=name!==key;
    const body=view.frame.contentDocument?.body;
    if(body)body.inert=name!==key
   }
   const visible=doc.defaultView;
   visible.dispatchEvent(new visible.Event('cinemate:catalog-resume'));
   document.title=inside?doc.title:originalTitle;
   if(!inside)scrollTo({top:homeY,behavior:'instant'});
   const target=focus.get(key);
   if(target?.isConnected)target.focus({preventScroll:true})
  }catch{
   if(token!==generation)return;
   if(key!==active&&views.has(key))drop(key);
   pendingBack=false;
   if(pop)location.reload();else location.assign(path)
  }
 }
 function click(e){
  const a=e.target.closest?.('a[href]');
  if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||
     a.target||a.hasAttribute('download')||a.origin!==location.origin)return;
  if(pendingBack){e.preventDefault();e.stopImmediatePropagation();return}
  const child=a.ownerDocument!==document;
  const key=section(a.pathname);
  if(!disabled&&key&&key!==active&&!a.search&&!a.hash&&a.closest('.mobile-nav,.header-menu')&&
    section(location.pathname)===active&&listRoute()&&
    clean(a.ownerDocument)&&ready(a.ownerDocument)&&!a.closest('.genre-menu-panel')){
   e.preventDefault();e.stopImmediatePropagation();show(a.pathname,false);return
  }
  if(child){
   if(a.classList.contains('cm-mobile-account')){
    e.preventDefault();e.stopImmediatePropagation();leave('/'+a.hash);return
   }
   if(a.getAttribute('href').startsWith('#'))return;
   rememberList();
   a.target='_top';
   setTimeout(()=>{if(a.target==='_top')a.removeAttribute('target')},0)
  }
 }
 addEventListener('pointerdown',interrupt,true);
 addEventListener('click',click,true);
 addEventListener('popstate',e=>{
  cancel();
  const key=section(location.pathname);
  if(!key||key===active)return;
  if(key!==home&&e.state?.cmList)saved.set(key,e.state.cmList);
  e.stopImmediatePropagation();
  if(disabled||e.state?.cmPair!==key||!listRoute()||(key===home&&route()!==hostPath)){location.reload();return}
  show(route(),true)
 },true);
 addEventListener('storage',e=>{
  if(e.key===null||e.key==='cm-progress-profile-v1'){
   if(views.size&&active===home){disable();location.reload()}
   else disable()
  }
 });
 addEventListener('pagehide',cancel);
 addEventListener('input',interrupt,true);
 addEventListener('keydown',interrupt,true);
 addEventListener('pageshow',e=>{if(e.persisted&&views.size)verify(route()).catch(()=>location.reload())})
})();
