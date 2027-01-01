"""Compare repeated renders in the same context, with synthetic posters only."""
import os,io
from PIL import Image,ImageChops
async def run(b,pw,origin):
 c=await b.new_context(**pw.devices['Pixel 5'],ignore_https_errors=True,service_workers='block')
 p=await c.new_page()
 p.set_default_timeout(5500)
 await p.goto(origin+'/peliculas.html')
 await p.wait_for_selector('#grid .shelf-rail .poster')
 async def capture():
  await p.wait_for_timeout(850)
  return await p.screenshot(scale='css')
 async def go(f,k):
  await f.locator('.mobile-nav a[href="/'+k+'.html"]').tap()
  await p.wait_for_url('**/'+k+'.html')
  await p.wait_for_function('k=>document.body.inert===k',arg=k=='series')
 first=await capture()
 await go(p,'series')
 second=await capture()
 await go(p.frames[1],'peliculas')
 third=await capture()
 await go(p,'series')
 fourth=await capture()
 for name,a,z in [('Peliculas',first,third),('Series',second,fourth)]:
  left,right=[Image.open(io.BytesIO(pic)).convert('RGB') for pic in (a,z)]
  assert left.size==right.size
  diff=ImageChops.difference(left,right)
  changed=sum(1 for rgb in zip(*[channel.tobytes() for channel in diff.split()]) if any(rgb))
  print(name,'changed pixels',changed,'bounds',diff.getbbox())
  assert changed/(left.width*left.height)<0.001
  assert diff.crop((0,left.height-60,left.width,left.height)).getbbox() is None
 if os.environ.get('CAPTURE'):
  from pathlib import Path
  for n,img in enumerate([first,second,third,fourth]):
   (Path(os.environ['CAPTURE'])/('view%d.png'%n)).write_bytes(img)
 await c.close()
