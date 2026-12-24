'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const test=require('node:test');
const root=path.resolve(__dirname,'../portal');
const films=['Titanic 1997','Matrix 1999','Batman 2022','Gladiador 2000','Terminator 2 1991','Casablanca 1942','Laura 1944','Perdición 1944','El tercer hombre 1949','Ciudadano Kane 1941','Titanic 1953'].map((s,i)=>({
 id:String(i+1),title:s.slice(0,-5),year:s.slice(-4),section:'peliculas',provider:'okru',url:'https://ok.ru/video/'+(i+1),poster:'https://example.org/poster.jpg',wide:'https://example.org/wide.jpg',backdrop:'https://example.org/wide.jpg'
}));
const hits='Grandes éxitos de taquilla', classics='Clásicos que hicieron historia';
test('Inicio y navegación con un catálogo simulado',async t=>{
 const browser=await chromium.launch({executablePath:process.env.TV_CHROME||undefined});
 t.after(()=>browser.close());
 for(const width of [320,390,1366,1280]){
  const tv=width===1280;
  const page=await browser.newPage({viewport:{width,height:tv?720:844},isMobile:width<500,hasTouch:width<500,userAgent:width<500?'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36':undefined});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>sessionStorage.setItem('cm-tv-intro-seen','1'));
  await page.route('**/*',r=>{
   const url=new URL(r.request().url()),file=url.pathname.slice(1)||'index.html';
   if(file==='api/catalog')return r.fulfill({json:{movies:films}});
   if(file==='api/sala')return r.fulfill({json:films});
   if(file==='api/accounts')return r.fulfill({json:{ok:true,user:{username:'demo'}}});
   if(url.hostname==='example.org')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080"/>'});
   if(/^[a-z0-9.-]+\.(html|css|js)$/.test(file)&&require('fs').existsSync(path.join(root,file)))return r.fulfill({path:path.join(root,file)});
   return r.fulfill({status:404,body:''});
  });
  await page.goto('https://cinemateca.pages.dev/'+(tv?'sala-tv.html':''));
  if(tv){
   await page.waitForSelector('#play:visible');
   assert.equal(await page.locator('#group').textContent(),hits);
   await page.keyboard.press('ArrowLeft');
   await page.waitForSelector('.navOpen #rail span:visible');
   assert.equal(await page.locator('#rail button').count(),11);
   await page.keyboard.press('ArrowRight');
   await page.waitForSelector('#rail span',{state:'hidden'});
   await page.keyboard.press('ArrowDown');
   await page.keyboard.press('ArrowDown');
   assert.equal(await page.locator('#group').textContent(),classics);
   assert.match(await page.locator('#wall').innerText(),/^Perdición/);
   await page.reload();
   await page.waitForSelector('#play:visible');
   assert.equal(await page.locator('#group').textContent(),hits);
  }else{
   await page.waitForSelector('#heroPlay:visible');
   assert.deepEqual((await page.locator('#grid .shelf-title').allTextContents()).slice(0,2),[hits,classics]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   assert.equal(await page.evaluate(()=>window.CMDiscover.rank({title:'Titanic',year:1953})),Infinity);
   if(width<500)assert(await page.locator('.mobile-nav').isVisible());
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
});
