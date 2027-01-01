"""Measure card readiness with local, simulated TMDB images. No provider requests."""
import asyncio, json, os, collections
async def run(browser,pw,origin,data,picture):
 strict=not os.environ.get('BASE')
 for key,endpoint,field in [('peliculas','/api/catalog','movies'),('series','/api/series-index','series')]:
  catalog=json.loads(data[endpoint])
  for i,entry in enumerate(catalog[field]):
   entry['poster']=f'https://image.tmdb.org/t/p/original/{key}{i}.jpg'
  data[endpoint]=json.dumps(catalog).encode()
  for save in (False,True):
   c=await browser.new_context(**pw.devices['Pixel 5'],ignore_https_errors=True,service_workers='block')
   p=await c.new_page()
   await p.add_init_script("""Math.random=()=>0.123;
   const old=URL.createObjectURL;window.blobs=new Set();
   URL.createObjectURL=b=>{const u=old.call(URL,b);blobs.add(u);return u};
   const drop=URL.revokeObjectURL;URL.revokeObjectURL=u=>{blobs.delete(u);drop.call(URL,u)}""")
   if save:await p.add_init_script("Object.defineProperty(navigator.connection,'saveData',{value:true})")
   seen=[];errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   async def image(r):
    seen.append(r.request.url.split('/')[-1])
    await asyncio.sleep(.085)
    await r.fulfill(body=picture,content_type='image/jpeg',headers={'Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=3600'})
   await p.route('https://image.tmdb.org/**',image)
   await p.goto(origin+'/'+key+'.html',wait_until='domcontentloaded')
   rail=p.locator('#grid .shelf-rail').first
   await rail.wait_for(timeout=4500)
   ready="r=>[...r.querySelectorAll('img')].slice(0,10).map(i=>i.naturalWidth>0?1:0).join('')"
   await p.wait_for_timeout(850)
   before=await rail.evaluate(ready)
   first=len(seen)
   await rail.evaluate("r=>r.scrollLeft=400")
   await p.wait_for_timeout(450)
   after=await rail.evaluate(ready)
   print(key,'save',save,'before',before,'initial requests',first,'after',after,'total',len(seen),'duplicates',len(seen)-len(set(seen)),flush=True)
   if strict:
    # El puntero uses an external, non-TMDB fallback in the first series slot.
    n=2 if key=='peliculas' else 1
    assert before.startswith('1'*(n+(0 if save else 2))) and after.startswith('1'*(n+2)),(before,after)
    if save:assert before[n:]=='0'*(10-n)
    assert len(seen)==len(set(seen))
    await rail.evaluate('r=>r.scrollLeft=0')
    await p.wait_for_timeout(450)
    assert len(seen)==len(set(seen))
    await p.reload(wait_until='domcontentloaded')
    await rail.wait_for(timeout=4500)
    await p.wait_for_timeout(900)
    assert (await rail.evaluate(ready)).startswith('1'*n)
    assert len(seen)==len(set(seen)),seen
    assert not errors and not await p.evaluate('blobs.size'),errors
   await c.close()
