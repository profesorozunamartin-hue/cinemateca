'use strict';
(() => {
  const series = Object.freeze({title:'El puntero',year:2011,genre:'Drama político',episodeCount:39,playlistId:'PL-4I35YERBxJyxPiusQ-cyhJiJtCRQY6w'});
  const el = id => document.getElementById(id);
  let player=null, ready=false, selected=0, generation=0, ids=[];
  const list=el('episodeGrid'), buttons=[];
  for(let i=0;i<series.episodeCount;i++){
    const button=document.createElement('button');
    button.type='button'; button.className='episode-card'; button.setAttribute('aria-pressed',String(i===0));
    const art=document.createElement('span'); art.className='episode-art';
    const number=document.createElement('span'); number.className='episode-number'; number.textContent=String(i+1).padStart(2,'0');
    const play=document.createElement('span');play.className='episode-play';play.textContent='▶';play.setAttribute('aria-hidden','true');
    art.append(number,play);
    const title=document.createElement('strong');title.textContent='Episodio '+(i+1);
    button.append(art,title);button.addEventListener('click',()=>openEpisode(i));list.append(button);buttons.push(button);
  }
  function mark(i){
    if(i<0||i>=buttons.length)return;
    selected=i; buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
    el('watchTitle').textContent=series.title+' · Episodio '+(i+1);
  }
  function sync(){
    if(!ready||!player)return;
    try {
      const playlist=player.getPlaylist();
      if(Array.isArray(playlist)&&playlist.length){
        ids=playlist;
        ids.slice(0,buttons.length).forEach((id,i)=>{
          if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;
          const art=buttons[i].querySelector('.episode-art');
          if(art.querySelector('img'))return;
          const img=document.createElement('img');img.alt='';img.loading='lazy';img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
          img.addEventListener('error',()=>img.remove(),{once:true});art.prepend(img);
        });
        buttons.forEach((b,i)=>{b.disabled=i>=ids.length;});
      }
      const i=player.getPlaylistIndex();if(Number.isInteger(i)&&i>=0)mark(i);
    } catch (_) {}
  }
  const apiReady=new Promise(resolve=>{
    if(window.YT&&window.YT.Player){resolve(true);return;}
    window.onYouTubeIframeAPIReady=()=>resolve(true);
    const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    script.onerror=()=>resolve(false);document.head.append(script);
    setTimeout(()=>resolve(Boolean(window.YT&&window.YT.Player)),10000);
  });
  function openEpisode(i){
    if(!Number.isInteger(i)||i<0||i>=buttons.length)return;
    mark(i);
    el('hero').hidden=true;el('player').hidden=false;
    if(ready&&player){
      try{player.playVideoAt(i);return;}catch(_){}
    }
    const token=++generation;
    if(player){try{player.destroy();}catch(_){}player=null;ready=false;}
    const frame=document.createElement('iframe');
    const url=new URL('https://www.youtube.com/embed/videoseries');
    url.searchParams.set('list',series.playlistId);
    url.searchParams.set('index',String(i+1));
    url.searchParams.set('autoplay','1');url.searchParams.set('playsinline','1');
    url.searchParams.set('enablejsapi','1');url.searchParams.set('origin',location.origin);
    frame.id='ytSeriesPlayer';frame.src=url.href;frame.title=series.title+' — Episodio '+(i+1);
    frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
    frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    el('screen').replaceChildren(frame);el('player').scrollIntoView({block:'start',behavior:'smooth'});
    apiReady.then(ok=>{
      if(!ok||token!==generation||!frame.isConnected)return;
      try{player=new YT.Player(frame,{events:{
        onReady:event=>{if(token!==generation)return;ready=true;try{event.target.playVideoAt(selected);}catch(_){}},
        onStateChange:()=>{if(token===generation)sync();}
      }});}catch(_){}
    });
  }
  el('playSeries').addEventListener('click',()=>openEpisode(selected));
  el('close').addEventListener('click',()=>{
    generation++;ready=false;
    if(player){try{player.destroy();}catch(_){}player=null;}
    el('screen').replaceChildren();el('player').hidden=true;el('hero').hidden=false;
    el('hero').scrollIntoView({block:'start'});
  });
})();
