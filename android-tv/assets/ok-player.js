(function(title,offset){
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
 function play(){video.play().catch(()=>{})}
 function seek(d){video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+d))}
 function key(k){
  if(!started)return k==='back';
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
  else if(k==='play')play();
  else if(k==='pause')video.pause();
  else if(k==='rewind'||k==='forward')seek(k==='rewind'?-10:10);
  else if(k==='playPause'||k==='ok'){
   if(k==='playPause'||hidden||focus===1)video.paused?play():video.pause();
   else if(focus===0||focus===2)seek(focus===0?-10:10);
   else if(focus===4)video.muted=!video.muted;
   else editing=!editing;
  }
  reveal();return false;
 }
 function state(){
  if(!video?.isConnected){
   const found=find(document);
   if(!found)return {};
   video=found;
   if(!started){
    video.muted=false;
    if(offset>=10&&offset<video.duration-2)video.currentTime=offset;
    offset=0;
    if(!suspended)play();
   }
  }
  if(video.error)return {failed:true};
  if(!started&&video.readyState>=2&&!video.paused&&!video.seeking&&video.currentTime>0){
   started=true;reveal();
  }
  return {started,time:video.currentTime,ended:video.ended};
 }
 window.cmMovie={state,key,suspend(on){
  suspended=on;
  if(on){resume=video&&!video.paused;video?.pause()}
  else if(video&&(resume||!started))play();
 }};
 setInterval(()=>{if(started&&layer.style.display!=='none')draw()},250);
})
