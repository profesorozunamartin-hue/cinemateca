const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const {versioned}=await import(process.cwd()+'/functions/_web-cache.js');
 const b=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 try{
 for(const w of [1366,390,360,1280]){
 const p=await b.newPage({userAgent:w===1280?'CineMATE-TV/1.0':w<500?'Android Mobile Chrome/138':'Chrome/138',viewport:{width:w,height:840},isMobile:w<500});
 if(w===360)await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000);
 let v=1,logs=[],pics=0,busy=0,max=0,failed=false;
 await p.route('**/*',async r=>{
  let req=r.request(),u=new URL(req.url()),path=u.pathname.slice(1);
  if(u.hostname==='image.tmdb.org'){
   pics++;max=Math.max(max,++busy);await new Promise(ok=>setTimeout(ok,30));busy--;
   return r.fulfill({path:'portal/mate-transparent-hd.webp',headers:{'Access-Control-Allow-Origin':'*','Content-Type':'image/webp'}})
  }
  if(['api/catalog','api/series-index','cartoons-data.json','collections-data.json','api/collection-index'].includes(path)){
   const payload=path==='api/catalog'?{movies:Array.from({length:60},(_,i)=>({id:String(i+1),title:'Film '+i+' v'+v,genre:'Drama',year:'1997',provider:'okru',url:'https://ok.ru/video/'+(i+1),poster:'https://image.tmdb.org/t/p/original/'+i+'.jpg'}))}:path==='api/series-index'?{series:[]}:{items:[]};
   const out=await versioned(new Request(req.url(),{headers:req.headers()}),failed?Response.json({error:true},{status:401}):Response.json(payload));
   logs.push([path,out.status]);
   return r.fulfill({status:out.status,headers:Object.fromEntries(out.headers),body:await out.text()});
  }
  if(path==='api/accounts')return r.fulfill({json:{ok:true,user:{username:'demo'}}});
  if(path==='probe')return r.fulfill({contentType:'text/html',body:'<script src="/catalog-cache.js"></script><script src="/poster-cache.js"></script><script src="/art-quality.js"></script><a id="next" href="/probe?two">next</a><div id="cards"></div>'});
  if(/^[\w-]+\.(js|css|webp|html)$/.test(path)&&fs.existsSync('portal/'+path))return r.fulfill({path:'portal/'+path});
  return r.fulfill({status:404,body:''})
 });
 await p.goto('https://local.test/probe');
 if(w===1280){assert.equal(await p.evaluate(()=>!!window.CineMATECache),false);console.log('TV excluded');await p.close();continue}
 const get=()=>p.evaluate(async()=>{const keys=['/api/catalog','/api/catalog','/api/series-index?v=2','/api/collection-index?section=musica','/cartoons-data.json','/collections-data.json'];const res=await Promise.all(keys.map(k=>CineMATECache.request(k)));return (await res[0].json()).movies[0].title});
 const art=async()=>{await p.evaluate(()=>{for(let i=0;i<9;i++){let a=document.createElement('div');a.className='poster';a.style='height:55px;width:90px';document.getElementById('cards').append(a);CineMATEArt.poster(a,'Test','https://image.tmdb.org/t/p/original/'+i+'.jpg')}});
 await p.waitForFunction(()=>[...document.images].filter(i=>i.naturalWidth>0).length===9);await p.waitForTimeout(150)};
 assert.equal(await get(),'Film 0 v1');assert.equal(logs.length,5);await art();assert.equal(pics,9);assert.ok(max<=(w<500?3:5));
 await p.click('#next');await p.waitForURL('**/probe?two');await get();assert.equal(logs.length,5);await art();assert.equal(pics,9);
 await p.reload();await get();assert.deepEqual(logs.slice(5).map(x=>x[1]),Array(5).fill(204));
 v++;await p.reload();assert.equal(await get(),'Film 0 v2');assert.equal(logs.slice(10).filter(x=>x[1]===200).length,1);
 failed=true;await p.reload();assert.equal(await p.evaluate(async()=>(await CineMATECache.request('/api/catalog')).status),401);
 assert.deepEqual(errors,[]);console.log('PASS',w,{pics,max});await p.close();
 }
 }finally{await b.close()}
})()
