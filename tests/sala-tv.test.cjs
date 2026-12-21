// Run with Node and Playwright from the repository root. No external requests.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=process.env.TV_PORTAL||path.resolve(__dirname,'../portal');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  p.setDefaultTimeout(4500);
  const errors=[],counts={};
  p.on('pageerror',e=>errors.push(e.message));
  let mode='user',pauseTV=true;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const host='https://cinemateca.pages.dev';
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),file=u.pathname.slice(1);
   if(file==='api/accounts'){
    const state=mode;
    if(state==='slow')await wait(450);
    return r.fulfill({status:state==='offline'?503:200,json:{ok:true,user:state==='guest'?null:{name:'Prueba'}}})
   }
   if(file==='api/sala'){
    const k=u.searchParams.get('seccion');
    counts[k]=(counts[k]||0)+1;
    if(k==='tv'&&pauseTV)await wait(650);
    const size=k==='tv'?800:k==='peliculas'?1200:50;
    return r.fulfill({json:Array.from({length:size},(_,i)=>({
     id:k+i,title:k+' '+i+' '+(i===size-1?'Un extraordinario viaje al centro de la Tierra':'Historia'),
     cast:[k==='series'?'Úrsula Gómez':'Juan'],genre:'Aventura',wide:'/mock'
    }))})
   }
   if(/^sala-tv[.](css|js|html)$/.test(file)||file==='sala-tv')
    return r.fulfill({path:path.join(root,file==='sala-tv'?'sala-tv.html':file)});
   return r.fulfill({contentType:'text/html',body:'<body></body>'})
  });
  const key=(...keys)=>p.evaluate(keys=>{for(const k of keys)k==='back'?window.cmAndroidTVBack():window.cmAndroidTVKey(k)},keys);
  const title=()=>p.locator('#name').textContent();
  const active=()=>p.evaluate(()=>document.activeElement.id);
  const start=async()=>{await p.goto(host+'/sala-tv');await p.waitForSelector('#play:visible')};
  await start();
  await p.waitForFunction(()=>document.getElementById('account').textContent==='Prueba');
  const first=await title();
  mode='slow';await key('ok');await p.waitForSelector('#play:text("Verificando")');
  await key('back');await wait(550);
  assert.equal(p.url(),host+'/sala-tv');assert.equal(await title(),first);
  mode='offline';await key('ok');await p.waitForSelector('#play:text("Reintentar")');
  assert.equal(await p.locator('#account').textContent(),'Prueba');
  assert.equal(await p.locator('#shade').isVisible(),false);
  mode='guest';await key('ok');await p.waitForSelector('#shade:visible');
  await key('ok');await p.waitForSelector('#pad:visible');await key('back','back');
  assert.equal(await p.locator('#shade').isVisible(),false);
  console.log('PASS cancel, retry, session, guest and keyboard');
  mode='user';
  const order=[first];
  for(let i=1;i<8;i++){await key('right');order.push(await title())}
  assert.equal(new Set(order).size,8);
  await key('left','left','ok');await p.waitForURL('**/pelicula/**');
  await p.goBack();await p.waitForSelector('#play:visible');
  for(let i=5;i>=0;i--){assert.equal(await title(),order[i]);await key('left')}
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Destacados');
  await key('right','down');await wait(260);
  for(const width of [1280,1920]){
   await p.setViewportSize({width,height:width*9/16});
   assert(await p.evaluate(()=>{const f=document.querySelector('.tile .caption');return f.scrollHeight<=f.clientHeight+1&&f.getBoundingClientRect().bottom<=f.parentElement.getBoundingClientRect().bottom+1}))
  }
  await key('down','right','up','back','down');
  await p.waitForFunction(()=>document.activeElement.getAttribute('aria-label')==='TV en vivo');
  await wait(100);assert.equal(counts.tv,1);
  await key('ok');assert.equal(await title(),'');assert.equal(await p.locator('.tile').count(),0);
  await p.waitForSelector('.tile.live');assert.equal(counts.tv,1);assert.equal(await p.locator('.tile').count(),7);
  assert.match(await title(),/^tv 0 /);await key('down','down','down','down','down','down');assert.match(await title(),/^tv 6 /);
  console.log('PASS carousel return, menu, captions, transitions, prefetch and 800 channels');
  await key('back','up','up','ok');await p.waitForSelector('#finder:visible');
  await p.keyboard.type('ursula');
  await p.waitForSelector('#covers span:text("series")');
  assert.equal(await p.locator('#covers button').count(),6);
  await key(...Array(7).fill('right'),'ok');await p.waitForSelector('#finder[hidden]',{state:'attached'});
  assert.match(await title(),/^series /);await key('back');
  await p.waitForSelector('#covers button:focus');
  assert.equal(await p.locator('#phrase').textContent(),'ursula');
  await key('back');await p.waitForSelector('.tile.live');
  assert.match(await title(),/^tv 6 /);assert.equal(await p.locator('#covers button').count(),0);
  assert(!counts.biblioteca&&!counts.juegos);
  assert.deepEqual(errors,[]);
  console.log('PASS search, cast, focus, restored position, cleanup and TV-only sections');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
