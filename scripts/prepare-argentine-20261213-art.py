#!/usr/bin/env python3
"""Verify original film posters for the December 13 Argentine batch."""
import concurrent.futures
import io
import json
import pathlib
import re
import unicodedata
from urllib.parse import urljoin, urlsplit, unquote
import requests
from bs4 import BeautifulSoup
from PIL import Image

ROOT=pathlib.Path(__file__).resolve().parents[1]
CAT=ROOT/'functions/_data/editorial-films.js'
REPORT=ROOT/'portal/argentine-20261213-art-report.json'
PAT=re.compile(r'const FILMS=(\[[\s\S]*?\n\]);')
PREFIX='editorial-transfer-20261213-'
BASE='https://cinenacional.com/pelicula/'
OVERRIDES={'las-puertitas-del-senor-lopez':['las-puertitas-del-sr-lopez'],
'el-romance-del-aniceto-y-la-francisca':['este-es-el-romance-del-aniceto-y-la-francisca-de-como-quedo-trunco-comenzo-la-tristeza-y-unas-pocas-cosas-mas','este-es-el-romance-del-aniceto-y-la-francisca','el-romance-del-aniceto-y-la-francisca'],
'gatica-el-mono':['gatica-el-mono','gatica-el-mono-1993'],
'sangre-de-virgenes':['sangre-de-virgenes'],
'rosaura-a-las-diez':['rosaura-a-las-diez','rosaura-a-las-10']}
HEADERS={'User-Agent':'Mozilla/5.0 (compatible; CineMATE/1.0)','Accept':'text/html,application/xhtml+xml,image/*;q=0.8'}
Image.MAX_IMAGE_PIXELS=40000000
def fold(v):
    return ' '.join(re.sub(r'[^a-z0-9]+',' ',''.join(c for c in unicodedata.normalize('NFD',str(v or '').lower()) if unicodedata.category(c)!='Mn')).split())
def slug(v): return fold(v).replace(' ','-')
def request(url,maxbytes=5000000):
    with requests.get(url,headers=HEADERS,timeout=(7,12),stream=True) as r:
        r.raise_for_status()
        data=bytearray()
        for chunk in r.iter_content(65536):
            data.extend(chunk)
            if len(data)>maxbytes: raise ValueError('size limit')
        return bytes(data)
def verify(url):
    with Image.open(io.BytesIO(request(url,10000000))) as im:
        w,h=im.size
        im.verify()
    if w>=260 and h>=390 and .45<=w/h<=.9: return (w,h)
    return None
def source(f):
    title=f['title']
    names=[title,f.get('original',''),*f.get('aliases',[])]
    keys={fold(v) for v in names if v}
    years={str(f['year']),*map(str,f.get('dedupeYears',[]))}
    paths=list(dict.fromkeys([*OVERRIDES.get(slug(title),[]),*[slug(v) for v in names if v]]))
    for path in paths[:5]:
        page=BASE+path
        try: soup=BeautifulSoup(request(page),'html.parser')
        except Exception: continue
        heading=[h.get_text(' ',strip=True) for h in soup.select('h1')]
        matches=False
        for h in heading:
            m=re.fullmatch(r'(.*?)\s*\((\d{4})\)\s*',h)
            if m and m.group(2) in years and (fold(m.group(1)) in keys or slug(m.group(1))==path): matches=True
        if not matches: continue
        candidates=[]
        for img in soup.find_all('img'):
            alt=fold(img.get('alt'))
            if 'poster' not in alt and 'afiche' not in alt: continue
            if not any(k in alt for k in keys) and slug(title) not in paths: continue
            a=img.find_parent('a',href=True)
            if a: candidates.append(a['href'])
            candidates.extend([img.get('data-src'),img.get('src')])
            for srcset in [img.get('srcset'),img.get('data-srcset')]:
                if srcset:
                    candidates.extend([x.strip().split(' ')[0] for x in reversed(srcset.split(',')) if x.strip()])
        # Only use an explicitly labelled poster from the matching film page.
        valid=[]
        for u in dict.fromkeys(x for x in candidates if x):
            url=urljoin(page,u)
            if urlsplit(url).hostname!='img.cinenacional.com' or '/posters/' not in unquote(url): continue
            try:
                dimensions=verify(url)
                if dimensions: valid.append((dimensions[0]*dimensions[1],url,*dimensions))
            except Exception: continue
        if valid:
            _,u,w,h=max(valid)
            return {'poster':u,'posterSource':page,'width':w,'height':h,'kind':'original film poster'}
    # Retain the existing playable-video image; never substitute a different film.
    return {'reason':'no verified poster located'}
def main():
    raw=CAT.read_text(encoding='utf8')
    match=PAT.search(raw)
    films=json.loads(match.group(1))
    targets=[f for f in films if f['id'].startswith(PREFIX)]
    assert len(targets)==40
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        results=list(pool.map(source,targets))
    report=[]
    for f,result in zip(targets,results):
        if 'poster' in result:
            old=f.get('poster')
            f['poster']=result['poster']
            f['posterSource']=result['posterSource']
            f['posterFallbacks']=list(dict.fromkeys(x for x in [*f.get('posterFallbacks',[]),old] if x and x!=f['poster']))
        report.append({'id':f['id'],'title':f['title'],**result})
    CAT.write_text(raw[:match.start(1)]+json.dumps(films,ensure_ascii=False,indent=2)+raw[match.end(1):],encoding='utf8')
    summary={'total':len(report),'verified':sum('poster' in x for x in report),'hd_dimensions':sum(x.get('width',0)>=720 and x.get('height',0)>=1000 for x in report),'films':report}
    REPORT.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps({k:v for k,v in summary.items() if k!='films'}))
if __name__=='__main__': main()
