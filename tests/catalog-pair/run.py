import asyncio,json,ssl,os,sys,subprocess,tempfile,io,statistics,math
from aiohttp import web
from pathlib import Path
from playwright.async_api import async_playwright
from PIL import Image
root=Path('portal')
port=int(os.getenv('PORT','8443'))
origin=f'https://127.0.0.1:{port}'
buf=io.BytesIO()
Image.new('RGB',(342,513),'teal').save(buf,'JPEG')
def item(i,k):
 return dict(title=f'{k} {i}',genre=['Drama','Acción','Comedia','Terror','Suspenso'][i%5],year=1990+i%30,country='Argentina',poster=f'{origin}/art/{k}{i}.jpg')
data={'/api/catalog':dict(catalogVersion='lab',movies=[dict(item(i,'Film'),id=f'm{i}',provider='okru',url=f'https://ok.ru/video/{100000+i}') for i in range(1500)]),'/api/series-index':dict(indexVersion=2,series=[dict(item(i,'Serie'),slug=f's-{i}',playlist='PL123456789012',count=12) for i in range(500)]),'/collections-data.json':dict(items=[]),'/cartoons-data.json':dict(items=[]),'/api/accounts':dict(ready=False)}
data={k:json.dumps(v).encode() for k,v in data.items()}
cached={l[1:] for l in (root/'_headers').read_text().splitlines() if l.startswith('/') and l.endswith(('.css','.js'))}
async def serve(r):
 await asyncio.sleep(.055)
 p=r.path
 if p=='/':p='/index.html'
 if p in data:return web.Response(body=data[p],content_type='application/json',headers={"Cache-Control":"no-store","X-CM-Content":"lab-v1"})
 if p.startswith('/art/'):return web.Response(body=buf.getvalue(),content_type='image/jpeg',headers={'Cache-Control':'private,max-age=600'})
 f=root/p[1:]
 if f.parent!=root or not f.is_file():raise web.HTTPNotFound()
 return web.FileResponse(f,headers={'Cache-Control':'private,max-age=600' if f.name in cached else 'no-store'})
async def main():
 app=web.Application()
 app.router.add_route('*','/{tail:.*}',serve)
 runner=web.AppRunner(app);await runner.setup()
 with tempfile.TemporaryDirectory() as d:
  subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=localhost','-keyout',d+'/key','-out',d+'/crt'],stderr=subprocess.DEVNULL,check=True)
  sslctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);sslctx.load_cert_chain(d+'/crt',d+'/key')
 await web.TCPSite(runner,'127.0.0.1',port,ssl_context=sslctx).start()
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--enable-precise-memory-info'])
  print(b.version,flush=True)
  if 'sections' in sys.argv:
   from sections import run
   await run(b,pw,origin,data)
   await b.close();await runner.cleanup();return
  if 'posters' in sys.argv:
   from posters import run
   await run(b,pw,origin,data,buf.getvalue())
   await b.close();await runner.cleanup();return
  if 'visual' in sys.argv:
   from visual import run
   await run(b,pw,origin)
   await b.close();await runner.cleanup();return
  if 'cases' in sys.argv:
   from cases import run
   await run(b,pw,origin,data)
   await b.close();await runner.cleanup();return
  for home in sys.argv[1:] or ['peliculas','series']:
   await test(b,pw,home)
  await b.close()
 await runner.cleanup()

async def test(b,pw,home):
 c=await b.new_context(**pw.devices['Pixel 5'],ignore_https_errors=True,service_workers='block')
 p=await c.new_page()
 p.set_default_timeout(5000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('framenavigated',lambda f:print('nav',f.url,flush=True) if os.getenv('DEBUG') else None)
 other='series' if home=='peliculas' else 'peliculas'
 await p.add_init_script("addEventListener('click',e=>top.capture?.(e),true)")
 await p.goto(origin+'/'+home+'.html')
 await p.wait_for_selector('#grid .shelf-rail .poster')
 await p.wait_for_timeout(500)
 await p.evaluate("""()=>{window.identity=1;window.timings=[];window.capture=e=>{
  if(!e.target.closest('.mobile-nav a'))return
  const start=performance.now(),initial=document.body.inert
  function check(){
   if(performance.now()-start>4000)return
   const doc=document.body.inert?document.querySelector('.cm-pair').contentDocument:document
   if(document.body.inert!==initial&&[...doc.querySelectorAll('.film .poster')].some(n=>{
    const r=n.getBoundingClientRect()
    return n.contains(doc.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&n.checkVisibility({visibilityProperty:true,opacityProperty:true})
   })){timings.push(performance.now()-start);return}
   requestAnimationFrame(check)
  }
  requestAnimationFrame(check)
 }}""")
 def view(key):
  return p.main_frame if key==home else p.main_frame.child_frames[0]
 async def active(k):
  await p.wait_for_function('k=>document.body.inert===k',arg=k!=home)
  assert p.url.endswith('/'+k+'.html') and await p.evaluate('identity')
  assert await view(k).locator('.mobile-nav a[aria-current="page"]').first.is_visible()
  if k==home:
   assert not await p.locator('iframe.cm-pair').is_visible()
   assert await p.locator('iframe.cm-pair').evaluate('f=>f.inert')
  else:
   assert not await p.locator('.mobile-nav').is_visible()
   assert await p.locator('iframe.cm-pair').is_visible()
 async def tap(k):
  await view(other if k==home else home).locator('.mobile-nav a[href="/'+k+'.html"]').tap()
  await active(k)
 saved={}
 for i in range(int(os.getenv('N',52))):
  a,d=(home,other) if i%2==0 else (other,home)
  f=view(a)
  if i<2:
   await f.locator('.shelf-rail').first.evaluate('(e,x)=>e.scrollLeft=x',355+i*300)
   await p.wait_for_timeout(500)
   saved[a]=await f.locator('.shelf-rail').first.evaluate('e=>e.scrollLeft')
   assert saved[a]>0
  if i==2:
   requests=[]
   p.on('request',lambda r:requests.append(r.url) if r.method=='GET' and (r.resource_type=='document' or '/api/catalog' in r.url or '/api/series-index' in r.url or '-data.json' in r.url) else None)
  if i==10 and os.getenv('DELAY'):await p.wait_for_timeout(float(os.getenv('DELAY'))*1000)
  await tap(d)
  await p.wait_for_function('n=>timings.length>=n',arg=i+1)
  if i>0:assert await view(d).locator('.shelf-rail').first.evaluate('e=>e.scrollLeft')==saved[d]
  if i in (2,25,51):
   print(home,i,await p.evaluate('''()=>[performance.memory.usedJSHeapSize,document.querySelectorAll('*').length+document.querySelector('.cm-pair').contentDocument.querySelectorAll('*').length]'''),flush=True)
 values=await p.evaluate('timings')
 assert not requests,requests
 print(json.dumps(dict(home=home,offsets=saved,times=values[2:],first=values[0],median=statistics.median(values[2:]),p95=sorted(values[2:])[math.ceil(.95*(len(values)-2))-1],requests=requests,errors=errors)),flush=True)
 await p.go_back();await active(other)
 await p.go_forward();await active(home)
 await tap(other)
 await p.reload()
 assert await p.evaluate('!document.body.inert&&!window.identity')
 assert not errors,errors
 await c.close()
asyncio.run(main())
