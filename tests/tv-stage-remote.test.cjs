'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const p=await browser.newPage();
  const errors=[];
  p.on('pageerror',e=>{if(!errors.length)console.error(e.message);errors.push(e.message)});
  const host='https://cinemateca.pages.dev';
  const key=(...ks)=>p.evaluate(ks=>ks.map(k=>k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k)),ks);
  const stage=path.join(process.env.TV_PORTAL||path.resolve(__dirname,'../portal'),'tv-stage.js');
  const live='<div id="tvTheater" class="tv-expanded"><div id="tvMedia"><video></video></div><button id="tvNext" onclick="window.steps++"></button><button id="tvPrevious" onclick="window.steps--"></button><div class="tv-sidebar"><div id="tvChannels"><div class="active"><button class="tv-tune">Uno</button></div><div><button class="tv-tune" onclick="window.chosen=2">Dos</button></div></div></div></div>';
  const film='<div id="screen" class="cm-tv-playing"><video></video></div>';
  await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<body>'+(r.request().url().includes('/canal/')?live:film)+'</body>'}));
  async function open(route,initialList=false){
   await p.goto(host+route);
   await p.evaluate(()=>{
    window.cmAndroidTVBack=()=>false;window.cmAndroidTVKey=()=>false;window.steps=0;
    sessionStorage.setItem('cm-tv-play',JSON.stringify({path:location.pathname,id:'peliculas:a',profile:'demo',copies:['/pelicula/cine--b','/pelicula/cine--c']}));
   });
   if(initialList)await p.evaluate(()=>document.querySelector('.tv-sidebar').classList.add('is-open'));
   await p.addScriptTag({path:stage});
   await p.waitForSelector('html.tvReady',{state:'attached',timeout:2500});
  }
  await open('/canal/uno');
  await p.evaluate(()=>document.querySelector(".tv-sidebar").classList.add("is-open"));
  await key('down','ok','up');
  assert.deepEqual(await p.evaluate(()=>[window.chosen,window.steps,document.activeElement.textContent]),[2,0,'Uno']);
  console.log('PASS channel menu keeps focus and selects with OK');
  await p.evaluate(()=>document.querySelector('.tv-sidebar').classList.remove('is-open'));
  if(!process.env.BASELINE){
   await key('up','up','down');
   assert.equal(await p.evaluate(()=>window.steps),1);
   await p.evaluate(()=>document.body.append(document.createElement('dialog')));
   await p.evaluate(()=>document.querySelector('dialog').showModal());
   await key('up');assert.equal(await p.evaluate(()=>window.steps),1)
  }
  if(!process.env.BASELINE){
   await open('/canal/uno',true);
   await key('down','ok');assert.equal(await p.evaluate(()=>window.chosen),2)
  }
  await open('/pelicula/cine--a');
  await p.locator('video').dispatchEvent('playing');
  await p.waitForSelector('.cm-tv-asleep',{state:'attached',timeout:8500});
  assert.equal((await key('back'))[0],true);
  assert.equal(await p.locator('.cm-tv-asleep').count(),0);
  console.log('PASS 6s and first Back reveals controls');
  if(!process.env.BASELINE){
   await p.locator('video').dispatchEvent('error');
   await p.waitForURL('**/pelicula/cine--b?cmSala=1',{timeout:3000});
   assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cm-tv-play')).copies),['/pelicula/cine--c']);
   console.log('PASS zapping, dialog priority and bounded fallback')
  }
  if(!process.env.BASELINE){
   const film=await browser.newContext({userAgent:'CineMATE-TV/0.6'});
   await film.route('**/*',r=>r.fulfill({contentType:'text/html',body:r.request().isNavigationRequest()&&r.request().frame().parentFrame()===null?
   '<body><section id="player"><div id="screen"><iframe id="yt" src="https://www.youtube.com/embed/abcdefghijk"></iframe><div class="cm-captain-controls"><button class="cm-captain-toggle">Pause</button><input type="range" min="0" max="100" class="cm-captain-seek" value="40"><button class="cm-captain-mute">Mute</button><input type="range" min="0" max="100" class="cm-captain-volume" value="60"></div></div></section></body>':''}));
   for(const route of ['/pelicula/example','/serie']){
   const movie=await film.newPage();
   await movie.goto('https://cinemateca.pages.dev'+route+'?cmSala=1');
   await movie.addScriptTag({path:path.resolve(__dirname,'../android-tv/assets/remote.js')});
   await movie.addScriptTag({path:stage});
   await movie.waitForSelector('.cm-tv-hold');
   await movie.waitForSelector('.cm-tv-hold',{state:'detached',timeout:9000});
   await movie.evaluate(()=>{
   const frame=document.querySelector('iframe');
   window.player={state:1,time:40,volume:60,getIframe:()=>frame,getPlayerState(){return this.state},pauseVideo(){this.state=2},playVideo(){this.state=1}};
   window.YT={get:()=>player};
   document.querySelector('.cm-captain-seek').onchange=e=>player.time=e.target.valueAsNumber;
   document.querySelector('.cm-captain-volume').oninput=e=>player.volume=e.target.valueAsNumber;

   frame.focus();
   });
   // Signal the first frame before testing a later buffering pulse.
   await movie.waitForSelector('#screen:not(.cm-stage-loading)',{state:'attached',timeout:2500});
   await movie.evaluate(()=>{player.state=3});
   const press=k=>movie.evaluate(k=>k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k),k);
   const readPlayer=()=>movie.evaluate(route=>[player.state,player.time,player.volume,location.pathname!==route],route);
   await press('ok');assert.deepEqual(await readPlayer(),[2,40,60,false]);
   await press('ok');assert.equal((await readPlayer())[0],1);
   await press('ok');assert.equal((await readPlayer())[0],2);
   await press('ok');assert.equal((await readPlayer())[0],1);
   await press('right');await press('ok');await press('right');
   assert.deepEqual(await readPlayer(),[1,50,60,false]);
   await press('back');assert(await movie.locator('.cm-captain-seek:focus').count());
   await press('right');await press('ok');await press('left');
   assert.deepEqual(await readPlayer(),[1,50,55,false]);
   await movie.waitForTimeout(6200);
   assert.equal(await movie.locator('.cm-tv-asleep').count(),0);
   await press('back');assert.equal((await readPlayer())[3],false);
   await movie.waitForTimeout(6300);
   assert.equal(await movie.locator('.cm-tv-asleep').count(),1);
   await press('back');assert.equal(await movie.locator('.cm-tv-asleep').count(),0);
   await press('back');await movie.waitForURL('**/sala-tv');
   await movie.close();
   console.log('PASS',route,'pause/resume, seek, volume, adjustment focus and Back');
   }
   await film.close();

  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
