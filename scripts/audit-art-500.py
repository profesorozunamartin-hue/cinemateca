#!/usr/bin/env python3
"""Continue verified image upgrades through the entire editorial catalog."""
import concurrent.futures as cf
import datetime as dt
import io
import json
import os
import pathlib
import re
import unicodedata
import urllib.parse
import urllib.request
from PIL import Image

ROOT=pathlib.Path(__file__).resolve().parents[1]
CAT=ROOT/'functions/_data/editorial-films.js'
REPORT=ROOT/'portal/art-audit-500.json'
TARGET=None
PAT=re.compile(r'const FILMS=(\[[\s\S]*?\n\]);')
YT=re.compile(r'https://(?:i\d?\.ytimg\.com|img\.youtube\.com)/vi/([\w-]{11})/(?:hqdefault|mqdefault|sddefault|default)\.jpg(?:\?.*)?')
TM=re.compile(r'https://image\.tmdb\.org/t/p/(?:w780|original)/[\w-]+\.(?:jpg|png|webp|jpeg)',re.I)
LOW_TM=re.compile(r'https://image\.tmdb\.org/t/p/w(?:92|154|185|342|500)/([\w-]+\.(?:jpg|png|webp|jpeg))',re.I)
TOKEN=os.environ.get('TMDB_READ_TOKEN','').strip()
API='https://api.themoviedb.org/3/'
Image.MAX_IMAGE_PIXELS=40000000

def get(url,limit,headers=None):
    req=urllib.request.Request(url,headers={'User-Agent':'CineMATE-ArtAudit/1.0',**(headers or {})})
    with urllib.request.urlopen(req,timeout=9) as res:
        data=res.read(limit+1)
    if len(data)>limit: raise ValueError('large response')
    return data

def size(url):
    raw=get(url,12000000)
    with Image.open(io.BytesIO(raw)) as im:
        w,h=im.size
        im.verify()
    return w,h

def film_art(url,kind):
    w,h=size(url)
    if kind=='poster':
        if w<720 or h<1000 or not 0.48<=w/h<=0.85: return None
    elif w<1280 or h<720 or not 1.4<=w/h<=2.05: return None
    return {'poster':url,'width':w,'height':h,'type':kind}

def fold(s):
    return ' '.join(re.sub(r'[^\w]+',' ',''.join(c for c in unicodedata.normalize('NFD',str(s or '').casefold()) if unicodedata.category(c)!='Mn')).split())

def api(path,params):
    return json.loads(get(API+path+'?'+urllib.parse.urlencode(params),2000000,{'Authorization':'Bearer '+TOKEN,'Accept':'application/json'}))

def tmdb(m):
    if not TOKEN or not re.fullmatch(r'\d{4}',str(m.get('year',''))): return None
    year=str(m['year']); titles={fold(m.get('title')),fold(m.get('original'))}-{''}
    candidates={}
    for name in dict.fromkeys(filter(None,[m.get('original'),m.get('title')])):
        data=api('search/movie',{'query':name,'year':year,'language':'es-ES','include_adult':'false'})
        for x in data.get('results',[]):
            if str(x.get('release_date',''))[:4]==year and titles.intersection({fold(x.get('title')),fold(x.get('original_title'))}):
                candidates[x['id']]=x
    if len(candidates)!=1: return None
    tid=next(iter(candidates))
    info=api('movie/'+str(tid),{'append_to_response':'images,credits','include_image_language':'es,en,null','language':'es-ES'})
    director=fold(m.get('director'))
    if director and director not in {fold(x.get('name')) for x in info.get('credits',{}).get('crew',[]) if x.get('job')=='Director'}: return None
    imgs=[x for x in info.get('images',{}).get('posters',[]) if re.fullmatch(r'/[\w-]+\.(?:jpg|png|jpeg|webp)',str(x.get('file_path','')),re.I) and x.get('width',0)>=720 and x.get('height',0)>=1000 and 0.48<=x['width']/x['height']<=0.85]
    imgs.sort(key=lambda x:(x.get('iso_639_1')=='es',x.get('vote_average',0),x.get('width',0)),reverse=True)
    for x in imgs[:2]:
        try:
            result=film_art('https://image.tmdb.org/t/p/w780'+x['file_path'],'poster')
            if result: return {**result,'tmdb_id':tid}
        except Exception: pass
    return None

def commons(m):
    titles={fold(m.get('title')),fold(m.get('original'))}-{''}
    year=str(m.get('year',''))
    if not re.fullmatch(r'\d{4}',year): return None
    def query(base,params):
        return json.loads(get(base+'?'+urllib.parse.urlencode(dict(params,format='json')),2000000))
    wd='https://www.wikidata.org/w/api.php'
    cm='https://commons.wikimedia.org/w/api.php'
    ids=set()
    for title in dict.fromkeys(filter(None,[m.get('original'),m.get('title')])):
        for lang in ('es','en'):
            for x in query(wd,{'action':'wbsearchentities','search':title,'language':lang,'limit':5}).get('search',[]):
                if fold(x.get('label')) in titles: ids.add(x['id'])
    if not ids:return None
    entities=query(wd,{'action':'wbgetentities','ids':'|'.join(sorted(ids)[:20]),'props':'claims|labels|aliases','languages':'es|en'}).get('entities',{})
    matches=[]
    for e in entities.values():
        claims=e.get('claims',{})
        def vals(p):
            return [x.get('mainsnak',{}).get('datavalue',{}).get('value') for x in claims.get(p,[])]
        if not any(isinstance(x,dict) and x.get('time','')[1:5]==year for x in vals('P577')):continue
        if not any(isinstance(x,dict) and x.get('id')=='Q11424' for x in vals('P31')):continue
        matches.append(vals('P18'))
    if len(matches)!=1:return None
    for name in matches[0]:
        if not isinstance(name,str) or not re.search(r'poster|affiche|cartel|afiche|locandina|plakat',name,re.I):continue
        pages=query(cm,{'action':'query','titles':'File:'+name,'prop':'imageinfo','iiprop':'url|size|extmetadata','iiurlwidth':780}).get('query',{}).get('pages',{})
        for page in pages.values():
            for info in page.get('imageinfo',[]):
                meta=info.get('extmetadata',{})
                license=meta.get('LicenseShortName',{}).get('value','')
                if license.casefold() not in ('public domain','cc0','cc0 1.0'):continue
                url=info.get('thumburl') or info.get('url')
                if not url or urllib.parse.urlsplit(url).hostname!='upload.wikimedia.org':continue
                result=film_art(url,'poster')
                if result:return {**result,'source_page':info.get('descriptionurl'),'license':license}
    return None

def check(m,seed):
    url=m.get('poster') or ''
    if seed:
        try: return film_art(url,'poster'), 'prior upgrade'
        except Exception: return None,'image unavailable'
    if m.get('posterSource'): return None,'manual artwork preserved'
    low=YT.fullmatch(url); small=LOW_TM.fullmatch(url)
    if not (low or small or not url or 'encrypted-tbn' in url): return None,'existing artwork preserved'
    # Prefer genuine matching posters when the repository already has a TMDB token.
    if TOKEN:
        try:
            result=tmdb(m)
            if result: return result,'TMDB matched'
        except Exception: pass
    if small:
        try:
            result=film_art('https://image.tmdb.org/t/p/w780/'+small.group(1),'poster')
            if result:return result,'same poster, higher resolution'
        except Exception: pass
    # A thumbnail must belong to the same source video, never a different film.
    if low:
        try:
            u=urllib.parse.urlsplit(m.get('url',''))
            vid=(u.path.lstrip('/') if u.hostname=='youtu.be' else urllib.parse.parse_qs(u.query).get('v',[''])[0] if u.hostname in ('youtube.com','www.youtube.com') else '')
            if vid==low.group(1):
                result=film_art('https://i.ytimg.com/vi/'+vid+'/maxresdefault.jpg','thumbnail')
                if result:return result,'same video, HD source'
        except Exception: pass
    try:
        result=commons(m)
        if result:return result,'Wikidata matched / Wikimedia Commons'
    except Exception: pass
    return None,'no verified HD alternative (Commons checked)'

def main():
    raw=CAT.read_text(encoding='utf-8')
    found=PAT.search(raw)
    films=json.loads(found.group(1))
    assert len({m['id'] for m in films})==len(films),'Duplicate ID'
    report=json.loads(REPORT.read_text(encoding='utf-8'))
    seeds={x['id']:x for x in report['previous_upgrades']}
    verified=report.get('verified',{})
    outcomes={k:v for k,v in report.get('outcomes',{}).items() if v!='no verified HD alternative'}
    # Recheck whether earlier verified URLs still match the catalog.
    current={m['id']:m for m in films}
    verified={k:v for k,v in verified.items() if k in current and current[k].get('poster')==v['poster']}
    target=len(films)
    candidates=[m for m in films if m['id'] not in verified and m['id'] not in outcomes and (m['id'] in seeds or YT.fullmatch(m.get('poster') or '') or LOW_TM.fullmatch(m.get('poster') or '') or not m.get('poster') or 'encrypted-tbn' in (m.get('poster') or ''))]
    candidates.sort(key=lambda m:m['id'] not in seeds)
    # Limit each run to a bounded batch; scheduled runs continue from saved report.
    candidates=candidates[:80]
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        for i in range(0,len(candidates),48):
            batch=candidates[i:i+48]
            results=pool.map(lambda m:check(m,seeds.get(m['id'])),batch)
            for m,(result,reason) in zip(batch,results):
                if len(verified)>=target:break
                mid=m['id']
                if not result:
                    outcomes[mid]=reason
                    continue
                old=m.get('poster') or ''
                previous=seeds[mid]['previous'] if mid in seeds else old
                if result['poster']==previous:continue
                if old!=result['poster']:
                    m['poster']=result['poster']
                    m['posterFallbacks']=list(dict.fromkeys(filter(None,[*(m.get('posterFallbacks') or []),old])))
                verified[mid]={**result,'title':m['title'],'year':m.get('year'),'previous':previous,'method':reason}
            if len(verified)>=target: break
    report.update({'target':target,'verified_count':len(verified),'poster_count':sum(x['type']=='poster' for x in verified.values()),'thumbnail_count':sum(x['type']=='thumbnail' for x in verified.values()),'verified':verified,'outcomes':outcomes,'last_check':dt.datetime.now(dt.timezone.utc).isoformat(),'status':'catalog_complete' if len(verified)>=target else 'scanning' if any(m['id'] not in verified and m['id'] not in outcomes for m in candidates) or len(candidates)==80 else 'sources_exhausted','tmdb_configured':bool(TOKEN)})
    CAT.write_text(raw[:found.start(1)]+json.dumps(films,ensure_ascii=False,indent=2)+raw[found.end(1):],encoding='utf-8')
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:report[k] for k in ['status','verified_count','poster_count','thumbnail_count','tmdb_configured']},ensure_ascii=False))

if __name__=='__main__':main()
,license,re.I):continue
                url=info.get('thumburl') or info.get('url')
                if not url or urllib.parse.urlsplit(url).hostname!='upload.wikimedia.org':continue
                result=film_art(url,'poster')
                if result:return {**result,'source_page':info.get('descriptionurl'),'license':license,'artist':meta.get('Artist',{}).get('value','')}
    return None

def check(m,seed):
    url=m.get('poster') or ''
    if seed:
        try: return film_art(url,'poster'), 'prior upgrade'
        except Exception: return None,'image unavailable'
    if m.get('posterSource'): return None,'manual artwork preserved'
    low=YT.fullmatch(url); small=LOW_TM.fullmatch(url)
    if not (low or small or not url or 'encrypted-tbn' in url): return None,'existing artwork preserved'
    # Prefer genuine matching posters when the repository already has a TMDB token.
    if TOKEN:
        try:
            result=tmdb(m)
            if result: return result,'TMDB matched'
        except Exception: pass
    if small:
        try:
            result=film_art('https://image.tmdb.org/t/p/w780/'+small.group(1),'poster')
            if result:return result,'same poster, higher resolution'
        except Exception: pass
    # A thumbnail must belong to the same source video, never a different film.
    if low:
        try:
            u=urllib.parse.urlsplit(m.get('url',''))
            vid=(u.path.lstrip('/') if u.hostname=='youtu.be' else urllib.parse.parse_qs(u.query).get('v',[''])[0] if u.hostname in ('youtube.com','www.youtube.com') else '')
            if vid==low.group(1):
                result=film_art('https://i.ytimg.com/vi/'+vid+'/maxresdefault.jpg','thumbnail')
                if result:return result,'same video, HD source'
        except Exception: pass
    return None,'no verified HD alternative'

def main():
    raw=CAT.read_text(encoding='utf-8')
    found=PAT.search(raw)
    films=json.loads(found.group(1))
    assert len({m['id'] for m in films})==len(films),'Duplicate ID'
    report=json.loads(REPORT.read_text(encoding='utf-8'))
    seeds={x['id']:x for x in report['previous_upgrades']}
    verified=report.get('verified',{})
    outcomes=report.get('outcomes',{})
    # Recheck whether earlier verified URLs still match the catalog.
    current={m['id']:m for m in films}
    verified={k:v for k,v in verified.items() if k in current and current[k].get('poster')==v['poster']}
    target=len(films)
    candidates=[m for m in films if m['id'] not in verified and m['id'] not in outcomes and (m['id'] in seeds or YT.fullmatch(m.get('poster') or '') or LOW_TM.fullmatch(m.get('poster') or '') or not m.get('poster') or 'encrypted-tbn' in (m.get('poster') or ''))]
    candidates.sort(key=lambda m:m['id'] not in seeds)
    # Limit each run to a bounded batch; scheduled runs continue from saved report.
    candidates=candidates[:1000]
    with cf.ThreadPoolExecutor(max_workers=12 if TOKEN else 24) as pool:
        for i in range(0,len(candidates),48):
            batch=candidates[i:i+48]
            results=pool.map(lambda m:check(m,seeds.get(m['id'])),batch)
            for m,(result,reason) in zip(batch,results):
                if len(verified)>=target:break
                mid=m['id']
                if not result:
                    outcomes[mid]=reason
                    continue
                old=m.get('poster') or ''
                previous=seeds[mid]['previous'] if mid in seeds else old
                if result['poster']==previous:continue
                if old!=result['poster']:
                    m['poster']=result['poster']
                    m['posterFallbacks']=list(dict.fromkeys(filter(None,[*(m.get('posterFallbacks') or []),old])))
                verified[mid]={**result,'title':m['title'],'year':m.get('year'),'previous':previous,'method':reason}
            if len(verified)>=target: break
    report.update({'target':target,'verified_count':len(verified),'poster_count':sum(x['type']=='poster' for x in verified.values()),'thumbnail_count':sum(x['type']=='thumbnail' for x in verified.values()),'verified':verified,'outcomes':outcomes,'last_check':dt.datetime.now(dt.timezone.utc).isoformat(),'status':'catalog_complete' if len(verified)>=target else 'scanning' if any(m['id'] not in verified and m['id'] not in outcomes for m in candidates) or len(candidates)==1000 else 'sources_exhausted','tmdb_configured':bool(TOKEN)})
    CAT.write_text(raw[:found.start(1)]+json.dumps(films,ensure_ascii=False,indent=2)+raw[found.end(1):],encoding='utf-8')
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:report[k] for k in ['status','verified_count','poster_count','thumbnail_count','tmdb_configured']},ensure_ascii=False))

if __name__=='__main__':main()
