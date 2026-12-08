"""Prepare a local copy only after matching the supplied photograph."""
from pathlib import Path
from PIL import Image, ImageOps
from urllib.request import Request, urlopen
import io
import time

SOURCE = 'https://www.elgrafico.com.ar/media/cache/pub_news_details_large/media/i/55/cf/55cf80f25f713.jpg'
ARTICLE = 'https://www.elgrafico.com.ar/articulo/las-entrevistas-de-el-grafico/8511/tomas-abraham-filosofo-y-futbolero'
EXPECTED = '0111101010110010111100101111101011101100111001101011110010110101'
def dhash(im):
    gray = im.convert('L').resize((9, 8))
    return ''.join('1' if gray.getpixel((x,y)) > gray.getpixel((x+1,y)) else '0' for y in range(8) for x in range(8))
def fetch_photo():
    candidates = [SOURCE, SOURCE.replace('/cache/pub_news_details_large/media/', '/'), SOURCE+'?v=20150909']
    for url in candidates:
        for referer in (ARTICLE, 'https://www.elgrafico.com.ar/'):
            try:
                req = Request(url, headers={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36','Accept':'image/avif,image/webp,image/apng,image/*,*/*;q=0.8','Referer':referer})
                with urlopen(req,timeout=18) as r:
                    raw=r.read(10_000_001)
                if len(raw)>10_000_000:raise ValueError('Image too large')
                im=ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert('RGB')
                distance=sum(a!=b for a,b in zip(dhash(im),EXPECTED))
                if im.width<850 or im.height<500 or not 1.42<im.width/im.height<1.58 or distance>8:
                    raise ValueError(f'Unexpected photograph: {im.size}, difference {distance}')
                print('Verified photograph', im.size, 'difference',distance,flush=True)
                return im
            except Exception as exc:
                print('Rejected source:',url,str(exc),flush=True)
                time.sleep(.5)
    raise RuntimeError('Could not obtain matching photograph; refusing to publish a placeholder.')
def main():
    im=fetch_photo()
    out=Path('portal/featured');out.mkdir(exist_ok=True)
    full=im.copy();full.thumbnail((1140,1140),Image.Resampling.LANCZOS)
    full.save(out/'abraham-poster.webp','WEBP',quality=86,method=6)
    w,h=im.size
    left=round(w*.16);right=w;top=round(h*.035)
    crop_height=round((right-left)*9/16)
    hero=im.crop((left,top,right,top+crop_height))
    hero.save(out/'abraham-hero.webp','WEBP',quality=88,method=6)
    for p in (out/'abraham-poster.webp',out/'abraham-hero.webp'):
        print(p,Image.open(p).size,p.stat().st_size,flush=True)
if __name__=='__main__':main()
