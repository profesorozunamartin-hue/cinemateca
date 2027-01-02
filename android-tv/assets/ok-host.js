(function(){
 if(window!==top||location.origin!=='https://cinemateca.pages.dev'||window.cmOKHost)return;
 let active=null,bypass=false;
 window.cmOKHost={
  ack(){if(!active)return false;clearTimeout(active.timer);return true},
  tick(time,ended){
   if(!active)return;
   const p=window.CineMATEProgress;
   if(!p||!active.scope||p.scope()!==active.scope)return;
   if(ended)p.remove(active.key);
   else if(time>=10)p.put(active.key,Math.floor(time));
   if(!active.seen&&time>0){
    active.seen=true;
    try{
     const row=JSON.parse(sessionStorage.getItem('cm-tv-play'));
     if(row?.path!==location.pathname||row.profile!==active.scope)return;
     const key='cm-tv-seen:'+active.scope;
     const ids=JSON.parse(localStorage.getItem(key)||'[]');
     localStorage.setItem(key,JSON.stringify([row.id,...ids.filter(i=>i!==row.id)].slice(0,50)));
    }catch{}
   }
  },
  close(fallback){
   if(!active)return;
   const {button,timer}=active;
   active=null;clearTimeout(timer);
   button.closest('#screen')?.classList.remove('cm-tv-playing');
   if(fallback){bypass=true;button.click();return}
   const ref=new URL(document.referrer||'/',location.origin);
   if(ref.origin===location.origin&&/^\/sala-tv(?:\.html)?\/?$/.test(ref.pathname))history.back();
   else location.replace('/sala-tv');
  }
 };
 window.addEventListener('click',e=>{
  if(bypass||!window.cmOkOpen||!location.pathname.startsWith('/pelicula/')||new URLSearchParams(location.search).get('cmSala')!=='1')return;
  const button=e.target.closest?.('#screen .player-cover-play:enabled');
  if(!button)return;
  if(active){e.stopImmediatePropagation();return}
  try{
   const m=detailMovie;
   if(!m||m.channel||m.provider!=='okru')return;
   const id=player(m)?.src?.match(/^https:\/\/ok\.ru\/videoembed\/(\d{1,24})$/)?.[1];
   if(!id)return;
   const p=window.CineMATEProgress,key='movie:'+m.id,scope=p?.scope();
   const offset=p?.get(key)?.time||0;
   window.cmOkOpen.postMessage(JSON.stringify({id,title:String(m.title).slice(0,200),offset}));
   e.preventDefault();e.stopImmediatePropagation();
   active={button,scope,key,timer:setTimeout(()=>window.cmOKHost.close(true),2500)};
   button.closest('#screen').classList.add('cm-tv-playing');
  }catch{} // Unsupported pages keep their own click handler.
 },true);
})();
