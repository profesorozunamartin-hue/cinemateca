const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const {versioned}=await import(process.cwd()+'/functions/_web-cache.js');
const b=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});try{
for(const w of [390,360,1366]){
 const p=await b.newPage({viewport:{width:w,height:844},isMobile:w<600,hasTouch:w<600,userAgent:w<600?'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/142 Mobile Safari/537.36':'Chrome/138'});
 let logs=[],slow=false,errors=[];
 const films=Array.from({length:1000},(_,i)=>({id:String(i+1),title:'Titanic '+i,year:'1997',genre:['Drama','Acción','Comedia','Terror'][i%4],section:'peliculas',provider:'okru',url:'https://ok.ru/video/'+(i+1),poster:'https://example.org/p.jpg',backdrop:'https://image.tmdb.org/t/p/w1280/art'+i+'.jpg'}));
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);
 await p.addInitScript(w=>{if(w===360)Object.defineProperty(navigator,'standalone',{value:true});window.flash=0;const tick=()=>{const e=document.querySelector('#heroLoading span');if(e?.getClientRects().length&&+getComputedStyle(e).opacity>.05)flash++;requestAnimationFrame(tick)};requestAnimationFrame(tick)},w);
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),path=u.pathname.slice(1)||'index.html';
  if(['api/catalog','api/series-index','cartoons-data.json','collections-data.json','api/collection-index'].includes(path)){
   const json=path==='api/catalog'?{movies:films}:path==='api/series-index'?{series:[]}:{items:[]};
   const out=await versioned(new Request(r.request().url(),{headers:r.request().headers()}),Response.json(json));
   logs.push([path,out.status]);return r.fulfill({status:out.status,headers:Object.fromEntries(out.headers),body:await out.text()});
  }
  if(path==='api/accounts')return r.fulfill({json:{ok:true,user:{username:'demo'}}});
  if(path==='intro.js')return r.fulfill({contentType:'application/javascript',body:"document.documentElement.classList.remove('cm-intro-pending')"});
  if(/^[\w-]+\.(js|css|webp|html)$/.test(path)&&fs.existsSync('portal/'+path))return r.fulfill({path:'portal/'+path});
  if(r.request().resourceType()==='image'||u.hostname==='image.tmdb.org'){
   if(slow&&u.hostname==='image.tmdb.org')await new Promise(ok=>setTimeout(ok,1800));
   return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"/>'})}
  return r.fulfill({status:404,body:''})
 });
 await p.goto('https://local.test/');await p.waitForSelector('#heroPlay:visible');await p.waitForFunction(async()=>!!(await (await caches.open('cm-browse-v1')).match('/__cm-home-slide')));
 const initial=await p.textContent('#heroTitle');
 await p.locator('.header-menu a[href="/series.html"]').first().evaluate(x=>x.click());await p.waitForURL('**/series.html');await p.waitForTimeout(300);
 slow=true;logs=[];
 await p.locator('.mobile-nav a[href="/"]').first().evaluate(x=>x.click());await p.waitForURL('https://local.test/',{waitUntil:'commit'});
 await p.waitForSelector('#heroImage:visible');
 assert.equal(await p.textContent('#heroTitle'),initial);
 assert.equal(await p.evaluate(()=>document.querySelector('#heroImage').src.startsWith('blob:')),true);
 assert.equal(await p.evaluate(()=>flash),0);
 assert.deepEqual(logs,[]);assert.deepEqual(errors,[]);
 await p.evaluate(()=>{window.card=document.querySelector('#grid .film');document.querySelector('[data-browse-home]').click()});
 assert.equal(await p.evaluate(()=>!!window.card&&window.card===document.querySelector('#grid .film')),true);
 console.log(w,await p.evaluate(()=>({loaded:document.querySelector('#heroImage').src.startsWith('blob:'),ms:Math.round(performance.now()),flash,rows:document.querySelectorAll('#grid .film').length,title:document.querySelector('#heroTitle').textContent})),logs,errors);
 await p.close();
}
}finally{await b.close()}
})()
