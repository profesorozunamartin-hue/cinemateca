'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const read=file=>fs.readFileSync(file,'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
 const p=await browser.newPage({userAgent:'CineMATE-TV/0.6',viewport:{width:1280,height:720}});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 const html=read('portal/tv.html').replace(/<script src=[^>]*><\/script>/g,'');
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.request().url().includes('/tv.css')?r.fulfill({path:'portal/tv.css'}):r.abort());
 await p.goto('https://cinemateca.pages.dev/canal/demo?cmSala=1');
 await p.addStyleTag({content:read('functions/_middleware.js').split('head.prepend(`<style>')[1].split('</style>')[0]});
 await p.evaluate(()=>{
  const el=id=>document.getElementById(id);
  el('tvCover').hidden=true;el('tvMedia').append(document.createElement('video'));
  window.tuned=1;window.renderList=()=>{
   el('tvChannels').innerHTML=Array.from({length:800},(_,i)=>'<div class="tv-channel '+(i+1===window.tuned?'active':'')+'"><button class="tv-tune"><span class="tv-number">'+(i+1)+'</span> Canal</button></div>').join('');
   for(const b of el('tvChannels').querySelectorAll('button'))b.onclick=()=>{window.tuned=Number(b.firstChild.textContent);window.renderList()}
  };window.renderList();
 });
 await p.addScriptTag({path:'android-tv/assets/remote.js'});
 await p.addScriptTag({path:'portal/tv-stage.js'});
 await p.waitForSelector('html.tvReady',{state:'attached',timeout:2200});
 const key=(k,n=1)=>p.evaluate(([k,n])=>{for(let i=0;i<n;i++)k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k,'down',i>0)},[k,n]);
 await p.locator('#tvMedia video').dispatchEvent('playing');
 await key('menu');await p.waitForSelector('.tv-sidebar.is-open',{timeout:2000});
 const active=()=>p.evaluate(()=>document.querySelector('.tv-sidebar.is-open .tv-tune:focus .tv-number')?.textContent);
 for(let i=0;i<14;i++){await key('down',30);await p.waitForTimeout(485);assert.equal(await active(),String(1+30*(i+1)),'scroll batch '+i)}
 await p.evaluate(()=>window.renderList());assert.equal(await active(),'421');
 await key('up',70);await p.waitForTimeout(6300);
 assert.equal(await active(),'351');assert.equal(await p.evaluate(()=>window.tuned),1);
 await key('ok');assert.equal(await p.evaluate(()=>window.tuned),351);
 assert.equal(await p.locator('.tv-sidebar.is-open').count(),0);
 await key('menu');assert.equal(await active(),'351');await key('channelDown');assert.equal(await active(),'352');
 await key('back');assert.equal(await p.locator('.tv-sidebar.is-open').count(),0);
 assert.equal(await p.evaluate(()=>window.tuned),351);
 assert.equal(await p.locator('#tvFullscreen').isVisible(),false);
 for(const width of [1280,1920]){
  await p.setViewportSize({width,height:width*9/16});
  const [a,b]=await Promise.all(['Next','Previous'].map(id=>p.locator('#tv'+id).boundingBox()));
  assert(a&&b&&a.y+a.height<=b.y+1&&Math.abs(a.x-b.x)<2);
 }
 assert.deepEqual(errors,[]);console.log('PASS APK remote: long scroll, idle, redraw, OK, Back, vertical controls');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
