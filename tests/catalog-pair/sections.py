import json,statistics
async def run(browser,pw,origin,data):
 sections=['infantil','musica','documentales']
 rows=[dict(slug=k+str(i),title=k+' '+str(i),section=k,count=1,genre='Grupo '+str(i%4),network='Otros',playlist='PL123456789012',image='12345678901') for k in sections for i in range(80)]
 data['/collections-data.json']=data['/api/collection-index']=json.dumps(dict(items=rows)).encode()
 c=await browser.new_context(**pw.devices['Pixel 5'],ignore_https_errors=True,service_workers='block')
 p=await c.new_page()
 p.set_default_timeout(6500)
 errors=[];intros=[];latencies=[]
 p.on('request',lambda r:intros.append(r.url) if 'cinemate-intro.mp4' in r.url else None)
 p.on('pageerror',lambda e:errors.append(str(e)))
 await p.add_init_script("""window.addEventListener('click',e=>{
 if(e.target.closest('a')){
  top.clicked=top.performance.now()
  const expected=e.target.closest('a').pathname
  top.rowTime=null
  function measure(){
   if(top.location.pathname===expected){
    const doc=top.document.body.inert?top.document.querySelector('.cm-pair:not([inert])')?.contentDocument:top.document
    const card=doc?.querySelector('#grid .film .poster,#collectionGrid .film .poster')
    if(card&&card.getBoundingClientRect().width&&!doc.body.inert){
     top.rowTime=top.performance.now()-top.clicked;return
    }
   }
   if(top.performance.now()-top.clicked<4500)top.requestAnimationFrame(measure)
  }
  top.requestAnimationFrame(measure)
 }
 },true)""")
 def path(k):return '/' if k=='inicio' else '/'+k+'.html'
 async def start(k):
  await p.goto(origin+path(k))
  await p.wait_for_selector('#grid .film .poster,#collectionGrid .film .poster')
  await p.wait_for_timeout(700)
  await p.locator(".cm-intro-overlay").wait_for(state="detached",timeout=16000)
  await p.evaluate('window.alive=1')
 async def view():
  if not await p.evaluate('document.body.inert'):return p.main_frame
  return await (await p.query_selector('iframe.cm-pair:not([inert])')).content_frame()
 async def check(k):
  await p.wait_for_url(origin+path(k))
  assert await p.evaluate('window.alive===1'),('document reload',k,p.url,errors)
  v=await view()
  assert v.url.endswith(path(k)),v.url
  assert len(p.frames)<=3
  assert await p.evaluate("""()=>Number(!document.body.inert)+document.querySelectorAll('.cm-pair:not([inert])').length===1""")
  assert await v.locator('.mobile-nav').is_visible()
  assert not await v.locator('video,audio,.cm-intro-overlay').count()
  assert await v.locator('#grid .film .poster,#collectionGrid .film .poster').count()
  return v
 async def go(k):
  v=await view()
  nav='.header-menu' if k in sections else '.mobile-nav'
  a=v.locator(nav+' a[href="'+path(k)+'"]').first
  await a.tap()
  v=await check(k)
  await p.wait_for_function('window.rowTime>0')
  t=await p.evaluate('window.rowTime')
  latencies.append(t)
  print(k,round(t),len(p.frames),flush=True)
  return v
 await start('inicio')
 assert len(intros)==1,intros
 await p.evaluate('window.firstRail=document.querySelector("#grid .shelf-rail");firstRail.scrollLeft=420')
 await p.wait_for_timeout(400)
 x=await p.evaluate('firstRail.scrollLeft')
 assert x>0
 for k in ['peliculas','series','peliculas','inicio','series','inicio']:
  await go(k)
 latencies.clear()
 for i in range(50):await go(['series','peliculas','inicio'][i%3])
 print('WARM',len(latencies),statistics.median(latencies),sorted(latencies)[47],max(latencies),flush=True)
 await go('inicio')
 assert len(intros)==1,intros
 assert await p.evaluate("firstRail===document.querySelector('#grid .shelf-rail')&&firstRail.scrollLeft")==x
 await p.go_back();await check('peliculas')
 await p.go_forward();await check('inicio')
 for k in sections+['peliculas','series','infantil','inicio']:
  await go(k)
 await p.go_back();await check('infantil')
 await p.go_back();await check('series')
 await p.go_back();await check('peliculas')
 await p.go_forward();await check('series')
 await start('series')
 for k in ['inicio','series','inicio','peliculas','documentales','musica','inicio','series']:
  await go(k)
 assert len(intros)==1,intros
 await go('inicio')
 await (await view()).locator('#searchToggle').click()
 await p.wait_for_url('**/?buscar=*')
 await p.locator('#search').wait_for()
 await start('peliculas')
 v=await go('infantil')
 await v.locator('#collectionGrid .poster').first.tap()
 await p.wait_for_url('**/infantil.html?id=*')
 assert await p.evaluate('!window.alive')
 await start('inicio')
 await p.locator('.mobile-nav a[href="/peliculas.html"]').first.evaluate("a=>a.click()")
 await p.locator('.mobile-nav a[href="/series.html"]').first.evaluate("a=>a.click()")
 await check('series')
 await p.wait_for_timeout(650)
 await check('series')
 await go('inicio')
 await go('peliculas')
 await go('musica')
 await go('inicio')
 await p.go_back();await check('musica')
 assert not errors,errors
 await c.close()
 print('PASS sections')
