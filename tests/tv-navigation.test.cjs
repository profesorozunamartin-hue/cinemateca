'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME});
 try{
  const p=await browser.newPage({userAgent:'CineMATE-TV/0.6'});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const key=(...keys)=>p.evaluate(keys=>keys.forEach(k=>k==='back'?cmAndroidTVBack():cmAndroidTVKey(k)),keys);
  const series=[1,2,3].map(n=>({slug:'demo-'+n,title:'Demo Temporada '+n,count:3,provider:n===3?'drive':'okru',directEpisodes:true,episodes:[1,2,3].map(i=>({title:'Capítulo '+i}))}));
  let grouped=false;
  const single={slug:'single',title:'Single',provider:'okru',count:3,directEpisodes:true,
   episodes:[{season:1,title:'Uno'},{season:1,title:'Dos'},{season:2,title:'Tres'}]};
  const playlist={slug:'long',title:'Serie de prueba',count:117,playlist:'list',episodes:Array.from({length:117},()=>({minutes:40}))};
  let long=false;
  const root=path.join(__dirname,'../portal');
  let release;
  const delayed=new Promise(r=>release=r);
  await p.addInitScript(()=>sessionStorage.setItem('cm-tv-intro-seen','1'));
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   if(file==='episode-thumbs/long.json')return r.fulfill({json:{playlist:'list',ids:Array(117).fill('abcdefghijk')}});
   if(file==='scene.svg'||url.hostname==='i.ytimg.com')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#284158"/></svg>'});
   if(file==='api/accounts')return r.fulfill({json:{ok:true,user:{username:'demo'}}});
   if(file==='api/series-index')return r.fulfill({json:{series:long?[playlist]:grouped?[single]:series}});
   if(file==='api/sala'){
    const k=url.searchParams.get('seccion');
    if(k==='series')await delayed;
    return r.fulfill({json:k==='series'?(long?[playlist]:grouped?[single]:series.slice(0,2)).map(s=>({id:s.slug,title:s.title,genre:'Drama',wide:'/scene.svg'})):
     Array.from({length:10},(_,i)=>({id:k+i,title:k+' '+i,genre:'Drama',wide:'/scene.svg',poster:'/demo.png'}))})
   }
   if(/^serie(\.html)?$/.test(file))return r.fulfill({contentType:'text/html',body:'<button id="playSeries" onclick="window.chosen=0">Play</button><div id="episodeGrid">'+[1,2,3].map(n=>'<button class="episode-card" onclick="window.chosen='+n+'">E</button>').join('')+'</div>'});
   if(/^[a-z-]+\.(css|html|js)$/.test(file)&&fs.existsSync(path.join(root,file)))return r.fulfill({path:path.join(root,file)});
   return r.fulfill({status:404,body:''})
  });
  await p.goto('https://cinemateca.pages.dev/sala-tv.html');
  await p.waitForSelector('#wall button');
  const before=await p.locator('#name').textContent();
  const open=()=>p.locator('nav [aria-label="Series"]').click();
  await open();
  await p.waitForTimeout(450);
  assert.equal(await p.locator('#name').textContent(),before);
  assert(await p.locator('#wall button').count());
  await key('back');
  release();
  await p.waitForTimeout(150);
  assert.equal(await p.locator('#name').textContent(),before);
  await open();
  await p.waitForSelector('#wall button:focus');
  await key('ok','ok');
  await p.waitForSelector('#episodesTV section button:focus');
  assert.equal(await p.locator('#episodesTV strong').textContent(),'Temporada 1');
  await key('right');
  await p.waitForFunction(()=>document.querySelector('#episodesTV strong').textContent==='Temporada 2');
  await key('right','down');
  assert.equal(await p.locator('#episodesTV button:focus').textContent(),'Capítulo 2');
  await key('back');
  assert(await p.locator('#play:focus').count());
  await key('ok');
  await p.waitForSelector('#episodesTV section button:focus');
  await key('right');
  await p.waitForFunction(()=>document.querySelector('#episodesTV strong').textContent==='Temporada 2');
  await key('down','ok');
  await p.waitForURL('**/serie.html?*');
  const q=new URL(p.url()).searchParams;
  assert.equal(q.get('id'),'demo-2');assert.equal(q.get('episodio'),'2');
  await p.evaluate(()=>{window.cmAndroidTVBack=()=>false;window.cmAndroidTVKey=()=>false});
  await p.addScriptTag({path:path.join(root,'tv-stage.js')});
  await p.waitForFunction(()=>window.chosen===2);
  await key('back');
  await p.waitForSelector('#play:focus');
  assert.match(await p.locator('#name').textContent(),/Demo Temporada 1/);
  grouped=true;
  await p.goto('https://cinemateca.pages.dev/sala-tv.html');
  await p.waitForSelector('#wall button');
  await open();
  await p.waitForSelector('#wall button:focus');
  await key('ok','ok');
  await p.waitForSelector('#episodesTV section button:focus');
  await key('right');
  assert.equal(await p.locator('#episodesTV button:focus').textContent(),'Tres');
  await key('ok');
  await p.waitForURL('**/serie.html?*');
  assert.equal(new URL(p.url()).searchParams.get('episodio'),'3');
  long=true;
  await p.evaluate(()=>localStorage.setItem('cm-progress-v1:demo',JSON.stringify([
   {key:'series:long',episode:2,time:0},{key:'series:long:episode:2',time:1200}
  ])));
  await p.goto('https://cinemateca.pages.dev/sala-tv.html');
  await p.waitForSelector('#wall button');
  await open();
  await p.waitForSelector('#wall button:focus');
  await key('ok','ok');
  const selected=p.locator('#episodesTV section button:focus');
  await p.waitForSelector('#episodesTV section button:focus img[src*="ytimg"]');
  assert.equal(await selected.textContent(),'Episodio 3');
  assert.equal(await selected.locator('i').evaluate(el=>el.style.getPropertyValue('--played')),'50%');
  assert.equal(await p.locator('#episodesTV section button').count(),5);
  assert(await p.locator('#name').isVisible());
  assert(await p.locator('#wall').isHidden());
  assert.equal(await p.locator('dialog[open]').count(),0);
  await key(...Array(118).fill('down'));
  assert.equal(await selected.textContent(),'Episodio 117');
  assert.equal(await p.locator('#episodesTV section button').count(),5);
  await key(...Array(118).fill('up'));
  assert.equal(await selected.textContent(),'Episodio 1');
  await key(...Array(8).fill('down'),'ok');
  await p.waitForURL('**/serie.html?*');
  assert.equal(new URL(p.url()).searchParams.get('episodio'),'9');
  assert.deepEqual(errors,[]);
  console.log('PASS slow feed, cancel, seasons, episodes, playback selection and return');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
