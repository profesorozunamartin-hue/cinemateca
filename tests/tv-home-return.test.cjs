'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME});
 try{
  const p=await browser.newPage({userAgent:'CineMATE-TV/0.6'});
  const root=path.resolve(__dirname,'../portal');
  const errors=[];
  let requests=0,release;
  const slow=new Promise(resolve=>release=resolve);
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  await p.addInitScript(()=>{
   sessionStorage.setItem('cm-tv-intro-seen','1');
   window.calls={};
  });
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1);
   if(file==='api/accounts')return r.fulfill({json:{ok:true,user:{username:'demo'}}});
   if(file==='api/sala'){
    const k=url.searchParams.get('seccion');
    if(k==='peliculas'&&++requests>1)await slow;
    return r.fulfill({json:Array.from({length:k==='peliculas'?3000:30},(_,i)=>({
     id:k+i,title:k+' '+i,genre:'Drama',wide:'/picture.svg',poster:'/picture.svg'
    }))})
   }
   if(file==='picture.svg')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50"/></svg>'});
   if(file==='sala-tv.js'){
    const body=fs.readFileSync(process.env.TV_SCRIPT||path.join(root,file),'utf8')
     .replace(/function (homeRows|organize|drawSlides|tile|cacheHome)\([^)]*\)\{/g,(m,n)=>m+'calls.'+n+'=(calls.'+n+'||0)+1;');
    return r.fulfill({contentType:'application/javascript',body})
   }
   if(/^[a-z-]+\.(css|html|js)$/.test(file)&&fs.existsSync(path.join(root,file)))return r.fulfill({path:path.join(root,file)});
   return r.fulfill({status:404,body:''})
  });
  await p.goto('https://cinemateca.pages.dev/sala-tv.html');
  await p.waitForSelector('#photo img');
  const key=(...ks)=>p.evaluate(ks=>ks.forEach(k=>k==='back'?cmAndroidTVBack():cmAndroidTVKey(k)),ks);
  const section=label=>p.evaluate(label=>{
   const b=document.querySelector('nav [aria-label="'+label+'"]');
   b.focus();b.click()
  },label);
  const name=()=>p.locator('#name').textContent();
  const original=await name();
  await p.evaluate(()=>{window.first=document.querySelector('#wall button');window.art=document.querySelector('#photo img:last-child')});
  await section('Películas');
  await p.waitForSelector('#wall button:focus');
  await key('right','right');
  const selected=await name();
  await section('Series');
  await p.waitForFunction(()=>document.querySelector('#name').textContent.startsWith('series'));
  await key('right');
  const series=await name();
  await p.evaluate(()=>window.calls={});
  const times=[];
  for(let i=0;i<4;i++){
   times.push(await p.evaluate(async()=>{
    const home=document.querySelector('nav [aria-label="Destacados"]');
    home.focus();
    const focused=new Promise(resolve=>document.getElementById('play').addEventListener('focus',()=>resolve(performance.now()),{once:true}));
    const start=performance.now();
    home.click();
    return Math.round(((await focused)-start)*10)/10
   }));
   await p.waitForSelector('#play:focus');
   assert.equal(await name(),original);
   await section('Películas');
   await p.waitForSelector('#wall button:focus');
   assert.equal(await name(),selected);
   await section('Series');
   await p.waitForSelector('#wall button:focus');
   assert.equal(await name(),series)
  }
  await key('back','back');
  await p.waitForSelector('#play:focus');
  const metrics=await p.evaluate(()=>({calls,sameRow:first===document.querySelector('#wall button'),sameArt:art===document.querySelector('#photo img:last-child')}));
  console.log({requests,...metrics,times});
  if(process.env.BASELINE)return;
  assert.equal(requests,1);assert.deepEqual(metrics.calls,{});
  assert(metrics.sameRow&&metrics.sameArt);
  await key('down','right','ok');
  const detail=await name();
  await key('ok');
  await p.waitForURL('**/pelicula/**');
  await p.goBack({waitUntil:'domcontentloaded'});
  await p.waitForSelector('#wall .tile');
  assert.equal(await name(),detail);
  assert.equal(await p.locator('#wall .tile').count(),5);
  release();
  await p.waitForSelector('#play:focus');
  assert.equal(await name(),detail);
  await key('back');
  assert.equal(await name(),detail);
  assert(await p.locator('#wall button:focus').count());
  assert.deepEqual(errors,[]);
  console.log('PASS menu, Back, slow player return and focus')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
