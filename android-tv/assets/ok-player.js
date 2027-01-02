(function(title,offset,recovery=false,volume=1,muted=false){
 if(window.cmMovie||!document.body)return;
 let video,started=false,focus=1,editing=false,until=0,suspended=false,resume=false;
 const layer=document.createElement('div');
 layer.style.cssText='position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:none';
 document.body.append(layer);
 const ui=layer.attachShadow({mode:'closed'});
 ui.innerHTML=`<style>
 :host{font:500 1.65vw system-ui;color:white}
 header,footer{position:absolute;left:0;right:0;padding:3vw 4vw;display:flex;gap:1.25vw;align-items:center}
 header{top:0;background:linear-gradient(#050a0ef5,transparent);padding-bottom:7vw}
 footer{bottom:0;background:linear-gradient(transparent,#050a0efc);padding-top:8vw}
 b{color:#efcf93;font-size:2vw}span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 i{font-style:normal;text-align:center;min-width:4vw;padding:.85vw;background:#12252ee8;border-radius:.75vw}
 .focus{background:#efcf93;color:#101b22}.edit{outline:.28vw solid white}
 #track{flex:1}progress{width:100%;height:.7vw;accent-color:#17bda6}
 </style><header><b>CineMATE</b>Estás viendo <span></span></header>
 <footer><i>−10 s</i><i></i><i>+10 s</i><small></small><i id="track"><progress max="1"></progress></i><small></small><i></i><i></i></footer>`;
 ui.querySelector('span').textContent=title;
 const buttons=ui.querySelectorAll('i'),times=ui.querySelectorAll('small');
 const clock=t=>[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(i=>String(i).padStart(2,'0')).join(':');
 function draw(){
  if(!video||!layer.style.display&&Date.now()>=until&&!editing&&!video.paused){layer.style.display='none';return}
  if(layer.style.display==='none')return;
  buttons.forEach((b,i)=>b.className=i===focus?'focus'+(editing?' edit':''):'');
  buttons[1].textContent=video.paused?'▶':'Ⅱ';
  buttons[4].textContent=video.muted?'Activar':'Silenciar';
  buttons[5].textContent=Math.round(video.volume*100)+' %';
  times[0].textContent=clock(video.currentTime);
  times[1].textContent=clock(video.duration);
  ui.querySelector('progress').value=video.currentTime/video.duration;
 }
 function reveal(){until=Date.now()+6000;layer.style.display='';draw()}
 function find(root){
  for(const v of root.querySelectorAll('video'))if(v.videoWidth&&Number.isFinite(v.duration)&&v.duration>3)return v;
  for(const el of root.querySelectorAll('*'))if(el.shadowRoot){
   const v=find(el.shadowRoot);if(v)return v;
  }
 }
 // Observe the media clock and the last frame sent to the compositor.
 // A single late frame, a seek or a short buffering event is not a fault.
 let manual=false,checkpoint=offset||0,lastTime=-1,lastMove=0,grace=0;
 let frame=null,frameAt=0,driftSince=0,driftSamples=0,lastSample=-1,corrected=0;
 let waiting=false,seekingSince=0;
 const now=()=>performance.now();
 function resetWatch(){
  lastMove=now();grace=lastMove+4000;driftSince=driftSamples=0;
  frame=null;frameAt=0;lastSample=-1;lastTime=-1;
 }
 function observe(v){
  resetWatch();
  if(!v.requestVideoFrameCallback)return;
  function presented(_,meta){
   if(video!==v||v.ended)return;
   if(!suspended&&!v.paused&&!v.seeking){
    frame=meta.mediaTime;frameAt=now();
   }
   v.requestVideoFrameCallback(presented);
  }
  v.requestVideoFrameCallback(presented);
 }
 function userPause(on){
  manual=on;resetWatch();
  if(on)video.pause();else play();
 }
 function monitor(){
  const t=now(),pos=video.currentTime;
  const lost=!video.isConnected||video.error||video.readyState===0;
  const result={started:true,time:checkpoint,ended:video.ended&&!lost};
  if(result.ended){result.time=pos;return result}
  if(suspended||manual||document.hidden){
   seekingSince=0;resetWatch();return result;
  }
  if(video.seeking&&!lost){
   if(!seekingSince)seekingSince=t;
   if(t-seekingSince>20000&&navigator.onLine!==false)result.recover=true;
   resetWatch();return result;
  }
  seekingSince=0;
  if(!lost&&video.paused&&video.readyState>=2){
   resetWatch();return result;
  }
  let fault=false;
  if(!lost&&Number.isFinite(pos)&&pos>0){
   if(lastTime<0||Math.abs(pos-lastTime)>.04){lastTime=pos;lastMove=t}
   const gap=frame===null?0:pos-frame;
   const late=frame!==null&&Math.abs(gap)>.65&&t>grace&&video.readyState>=2&&!video.paused;
   if(!late){driftSince=driftSamples=0}
   else if(t-frameAt<900&&lastSample!==frameAt){
    if(!driftSince)driftSince=t;
    lastSample=frameAt;driftSamples++;
   }
   const frozen=late&&gap>0&&t-frameAt>8000;
   const drift=late&&driftSamples>=3&&t-driftSince>=4000;
   if(!late&&video.readyState>=2){
    checkpoint=pos;result.time=pos;
    if(waiting){waiting=false;reveal()}
   }
   if(drift&&!frozen&&!corrected&&navigator.onLine!==false){
    // One decoder resync only after sustained divergence across moving frames.
    corrected=t;resetWatch();
    try{video.currentTime=pos}catch{}
    return result;
   }
   if(corrected&&t-corrected>60000&&!late)corrected=0;
   fault=frozen||drift;
  }
  if(fault||t-lastMove>=10000){
   waiting=true;
   if(navigator.onLine!==false)result.recover=true;
  }
  return result;
 }
 function play(){video.play().catch(()=>{})}
 function seek(d){resetWatch();video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+d))}
 function key(k){
  if(!started){
   if(k==='pause'){manual=true;video?.pause()}
   if(k==='play'||k==='playPause'||k==='ok'){manual=false;if(video)play()}
   return k==='back';
  }
  const hidden=layer.style.display==='none';
  if(k==='back'){
   if(!hidden&&!editing)return true;
   editing=false;
  }else if(k==='left'||k==='right'){
   const d=k==='right'?1:-1;
   if(!editing)focus=(focus+d+buttons.length)%buttons.length;
   else if(focus===3)seek(10*d);
   else{video.volume=Math.max(0,Math.min(1,video.volume+.05*d));video.muted=false}
  }else if(k==='up'||k==='down'){editing=false;focus=k==='up'?3:1}
  else if(k==='play')userPause(false);
  else if(k==='pause')userPause(true);
  else if(k==='rewind'||k==='forward')seek(k==='rewind'?-10:10);
  else if(k==='playPause'||k==='ok'){
   if(k==='playPause'||hidden||focus===1)userPause(!video.paused);
   else if(focus===0||focus===2)seek(focus===0?-10:10);
   else if(focus===4)video.muted=!video.muted;
   else editing=!editing;
  }
  reveal();return false;
 }
 function state(){
  if(!video?.isConnected){
   const found=find(document);
   if(!found&&!started)return {};
   if(found){video=found;observe(video)}
   if(!started){
    video.muted=muted;if(recovery)video.volume=volume;
    if((offset>=10||recovery&&offset>0)&&offset<video.duration-2)video.currentTime=offset;
    offset=0;
    if(suspended||manual)video.pause();else play();
   }
  }
  if(!started&&video.error)return {failed:true};
  if(!started&&manual&&video.readyState>=2){started=true;resetWatch();reveal()}
  if(!started&&video.readyState>=2&&!video.paused&&!video.seeking&&video.currentTime>0){
   started=true;resetWatch();reveal();
  }
  if(!started)return {started:false};
  const result=monitor();
  if(result.recover){result.volume=video.volume;result.muted=video.muted}
  return result;
 }
 window.cmMovie={state,key,suspend(on){
  suspended=on;resetWatch();
  if(on){resume=video&&!video.paused;video?.pause()}
  else if(video&&!manual&&(resume||!started))play();
 }};
 setInterval(()=>{if(started&&layer.style.display!=='none')draw()},250);
})
