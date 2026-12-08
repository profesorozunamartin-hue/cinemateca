import json,re,urllib.request,io
from pathlib import Path
from PIL import Image,ImageOps
src="https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg/3840px-Jos%C3%A9_Pablo_Feinmann_%28Buenos_Aires%2C_2014-11-06%29.jpg"
req=urllib.request.Request(src,headers={'User-Agent':'CineMATE artwork optimization (https://cinemateca.pages.dev/)'})
with urllib.request.urlopen(req,timeout=45) as r:
    raw=r.read(20_000_001)
if len(raw)>20_000_000:raise ValueError('Image too large')
im=ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB')
if im.width<1280:raise ValueError('Source too small')
out=Path('portal/featured');out.mkdir(exist_ok=True)
for width,name,quality in [(1600,'feinmann.webp',84),(960,'feinmann-mobile.webp',80)]:
    copy=im.copy();copy.thumbnail((width,3000),Image.Resampling.LANCZOS);copy.save(out/name,'WEBP',quality=quality,method=6)
    print(name,copy.size,(out/name).stat().st_size)
p=Path('portal/app.js');s=p.read_text();m=re.search(r'const PINNED_HERO=Object\.freeze\((\{[^\n]+\})\);',s)
if not m:raise ValueError('Pinned hero missing')
row=json.loads(m[1])
if row['id']!='featured-filosofia-aqui-y-ahora':raise ValueError('Unexpected pinned hero')
if row['poster']!='/featured/feinmann.webp':
    row['posterFallbacks']=list(dict.fromkeys([row['poster'],*row.get('posterFallbacks',[])]))
    row['poster']='/featured/feinmann.webp'
p.write_text(s[:m.start()]+'const PINNED_HERO=Object.freeze('+json.dumps(row,ensure_ascii=False,separators=(',',':'))+');'+s[m.end():])
p=Path('portal/index.html');s=p.read_text()
s=re.sub(r'<link id="feinmannPreload"[^>]*>', '<link id="feinmannPreload" rel="preload" as="image" href="/featured/feinmann.webp" media="(min-width:601px)" fetchpriority="low"><link id="feinmannMobilePreload" rel="preload" as="image" href="/featured/feinmann-mobile.webp" media="(max-width:600px)" fetchpriority="low">',s)
s=re.sub(r'<link id="feinmannMobilePreload"[^>]*>(<link id="feinmannMobilePreload"[^>]*>)+',r'\g<0>',s) if False else s
s=re.sub(r'/app\.js\?v=[^"\']+', '/app.js?v=20261208-feinmann-local',s)
p.write_text(s)
