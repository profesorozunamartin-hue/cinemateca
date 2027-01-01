'use strict';
(()=>{
 // One extra same-origin catalog, created only after an explicit mobile tap.
 // Each grid keeps its own document, scroll rails and event listeners.
 if(self!==top||!window.CineMATEMobileCatalog||!('inert' in HTMLElement.prototype)||
    !/Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent)||
    /CineMATE|WebView|; wv|SmartTV|Android TV|GoogleTV|Version\/4\.0/i.test(navigator.userAgent)||
    navigator.deviceMemory<=2||navigator.connection?.saveData||location.hash)return;
 const section=path=>/^\/(peliculas|series)(?:\.html)?$/.exec(path)?.[1];
 const home=section(location.pathname);
 const listRoute=()=>!location.hash&&[...new URLSearchParams(location.search).keys()].every(k=>
  section(location.pathname)==='series'?k==='grupo':['buscar','tipo','genero'].includes(k));
 if(!home||!listRoute())return;
 let hostPath=location.pathname+location.search;
 let pendingBack=false;
 let controller;
 const route=()=>location.pathname+location.search;
 const other=home==='series'?'peliculas':'series';
 const root=document.documentElement,originalTitle=document.title;
 let frame,loading,active=home,generation=0,disabled=false,homeY=0;
 const focus=new Map();
 // Save the visible list before leaving for a full document (including a
 // provider page). Never save iframe content, account data or playback URLs.
 function rememberList(){
  if(active===home){window.CineMATEMobileCatalog.saveList();return}
  const doc=frame?.contentDocument;
  if(!doc||!listRoute()||section(location.pathname)!==active)return;
  const list={url:route(),y:frame.contentWindow.scrollY,
   x:Array.from(doc.querySelectorAll('.shelf-rail'),r=>r.scrollLeft),
   query:doc.querySelector('#seriesSearch,#search')?.value||'',
   count:doc.querySelectorAll('#grid>.film').length};
  try{history.replaceState({...history.state,cmList:list},'',location.href)}catch{}
 }
 const clean=doc=>!doc.querySelector('dialog[open],body.film-detail,body.cm-account-view,body.cm-auth-view,video,audio,iframe:not(.cm-pair),#cmPhoneTitle[open]');
 const ready=doc=>doc?.readyState==='complete'&&doc.querySelector('#grid .film .poster')&&
  !doc.querySelector('#seriesStatus[aria-busy=true],#status[aria-busy=true],#retry:not([hidden])');
 const css=document.createElement('style');
 css.textContent=`
 html.cm-pair-open{overflow:hidden!important}
 html.cm-pair-open>body{visibility:hidden!important;pointer-events:none!important}
 html>iframe.cm-pair{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;border:0!important;z-index:2147483647!important;background:var(--bg,#101114)}
 html>iframe.cm-pair[inert]{visibility:hidden!important;pointer-events:none!important}`;
 document.head.append(css);
 function load(){
  if(loading)return loading;
  loading=new Promise((resolve,reject)=>{
   frame=document.createElement('iframe');
   frame.title=other==='series'?'Series':'Películas';
   frame.className='cm-pair';frame.inert=true;
   const deadline=setTimeout(()=>reject(Error('timeout')),6500);
   let attached=false;
   frame.onload=()=>{
    if(!frame)return;
    const doc=frame.contentDocument;
    if(attached){disable();return}
    if(!doc||section(doc.location.pathname)!==other||doc.location.search||doc.location.hash){
     clearTimeout(deadline);reject(Error('route'));return
    }
    attached=true;
    // Details, playback and account changes always run in the top document.
    frame.contentWindow.cmLeaveCatalog=leave;
    frame.contentWindow.addEventListener('click',click,true);
    for(const type of ['pointerdown','input','keydown'])frame.contentWindow.addEventListener(type,interrupt,true);
    const start=performance.now();
    function check(){
     if(!frame||performance.now()-start>6000)return;
     if(!ready(doc)){setTimeout(check,30);return}
     clearTimeout(deadline);resolve()
    }
    check()
   };
   frame.src='/'+other+'.html';root.append(frame)
  });
  return loading
 }
 function cancel(){generation++;controller?.abort();controller=null;pendingBack=false}
 function interrupt(){if(!pendingBack)cancel()}
 function leave(url){
  cancel();
  rememberList();
  const dest=new URL(url,location.origin);
  if(dest.origin===location.origin)location.assign(dest.href)
 }
 function disable(){
  disabled=true;cancel();
  frame?.remove();frame=null;loading=null;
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
   if(!loading)await load();
   else{await loading;if(token!==generation)return;await verify(path)}
   if(token!==generation||from!==location.href)return;
   const doc=frame.contentDocument;
   if(!doc||section(doc.location.pathname)!==other||doc.location.search||doc.location.hash||!clean(document)||!clean(doc))throw Error('inactive');
   const old=active===home?document:doc;
   focus.set(active,old.activeElement);
   if(active===home)homeY=scrollY;
   if(!pop){
    rememberList();
    history.replaceState({...history.state,cmPair:active},'',location.href);
    history.pushState({cmPair:key},'',path)
   }
   active=key;pendingBack=false;
   const inside=key===other;
   root.classList.toggle('cm-pair-open',inside);
   document.body.inert=inside;frame.inert=!inside;
   doc.body.inert=!inside;
   const visible=inside?frame.contentWindow:window;
   visible.dispatchEvent(new visible.Event('cinemate:catalog-resume'));
   document.title=inside?doc.title:originalTitle;
   if(!inside)scrollTo({top:homeY,behavior:'instant'});
   const target=focus.get(key);
   if(target?.isConnected)target.focus({preventScroll:true})
  }catch{
   if(token!==generation)return;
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
  if(!disabled&&key&&key!==active&&!a.search&&!a.hash&&a.closest('.mobile-nav')&&
    section(location.pathname)===active&&listRoute()&&
    clean(a.ownerDocument)&&ready(document)){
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
  e.stopImmediatePropagation();
  if(disabled||!frame||e.state?.cmPair!==key||!listRoute()||(key===home&&route()!==hostPath)){location.reload();return}
  show(route(),true)
 },true);
 addEventListener('storage',e=>{
  if(e.key===null||e.key==='cm-progress-profile-v1'){
   if(frame&&active===home){disable();location.reload()}
   else disable()
  }
 });
 addEventListener('pagehide',cancel);
 addEventListener('input',interrupt,true);
 addEventListener('keydown',interrupt,true);
 addEventListener('pageshow',e=>{if(e.persisted&&frame)verify(route()).catch(()=>location.reload())})
})();
