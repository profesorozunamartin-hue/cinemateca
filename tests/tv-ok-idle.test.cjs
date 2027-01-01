'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const page=await browser.newPage({userAgent:'Android CineMATE-TV/0.6'});
  page.on('pageerror',e=>console.error(e.message));
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:r.request().url().startsWith('https://ok.ru/')?'<body>':'<body><div id="player"><div id="screen" class="cm-tv-playing"><iframe src="https://ok.ru/videoembed/18470249106077"></iframe></div></div>'}));
  await page.goto('https://cinemateca.pages.dev/pelicula/volver-al-futuro--demo?cmSala=1');
  await page.addScriptTag({path:path.resolve(__dirname,'../portal/continuity.js')});
  await page.evaluate(()=>{
   const s=document.querySelector('#screen'),f=s.querySelector('iframe');
   localStorage.setItem('cm-progress-profile-v1','demo');
   window.report=(event,time)=>dispatchEvent(new MessageEvent('message',{source:f.contentWindow,origin:'https://ok.ru',data:{event,time,duration:6900}}));
   CineMATEContinuity.attachOk(s,f,{film:{title:'Volver al futuro'},progressKey:'movie:demo'});
   report('started',40);
   s.classList.add('cm-tv-asleep');
   window.writes=0;
   new MutationObserver(records=>window.writes+=records.length).observe(s.querySelector('.cm-captain-controls'),{attributes:true,subtree:true,childList:true});
   report('timeupdate',42);
  });
  await page.waitForTimeout(950);
  const writes=await page.evaluate(()=>window.writes);
  console.log('Hidden control mutations:',writes);
  assert.equal(writes,0);
  await page.evaluate(()=>document.querySelector('#screen').classList.remove('cm-tv-asleep'));
  assert.equal(await page.locator('.cm-captain-seek').inputValue(),'42');
  await page.evaluate(()=>report('paused',43));
  await page.waitForFunction(()=>CineMATEProgress.get('movie:demo')?.time===43,null,{timeout:1500});
  console.log('PASS restored progress and pause checkpoint');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
