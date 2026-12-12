#!/usr/bin/env python3
"""One-time metadata import. No video downloads; public official YouTube playlists only."""
import json, re, time, urllib.request, urllib.parse, urllib.error
from pathlib import Path
from bs4 import BeautifulSoup

BASE='https://hiox.com.ar'
INDEX=BASE+'/tv/series/'
OUT=Path('portal/series-data.json')
REPORT=Path('portal/series-import-report.json')
PUBLISHERS={'eltrece':'Argentina','Telefe':'Argentina','Televisión Pública':'Argentina','El Nueve':'Argentina','Canal Encuentro':'Argentina','RTVE Archivo':'España','RTVE':'España','TVN (Chile)':'Chile','Chilevisión':'Chile','Caracol Televisión':'Colombia'}
def get(url):
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'CineMATE public catalog metadata import','Accept':'text/html'})
            with urllib.request.urlopen(req,timeout=30) as res:
                if urllib.parse.urlsplit(res.geturl()).hostname!='hiox.com.ar': raise ValueError('Unexpected redirect')
                raw=res.read(12_000_001)
                if len(raw)>12_000_000: raise ValueError('Oversized response')
                return BeautifulSoup(raw,'html.parser')
        except (OSError,urllib.error.URLError) as e:
            if attempt==2: raise
            time.sleep(2**attempt)
def txt(node):
    return node.get_text(' ',strip=True) if node else ''
def slug(href):
    u=urllib.parse.urlsplit(urllib.parse.urljoin(INDEX,href))
    m=re.fullmatch(r'/tv/ver/([a-z0-9-]{1,150})/?',u.path)
    return m[1] if m and u.hostname=='hiox.com.ar' and not u.query else None
def image_id(node):
    for im in ([node] if getattr(node,'name','')=='img' else node.find_all('img')):
        for attr in ('src','data-src','data-lazy-src','srcset'):
            m=re.search(r'(?:i\d?\.ytimg\.com|img\.youtube\.com)/(?:vi|vi_webp)/([\w-]{11})/',str(im.get(attr,'')))
            if m:return m[1]
    return None
def parse_index(soup):
    cards={}
    for a in soup.select('a[href]'):
        key=slug(a['href'])
        if not key:continue
        if key not in cards:
            cards[key]={'count':0,'publisher':'','country':'','raw':'','image':None}
        row=cards[key]
        for node in [a,*list(a.parents)[:3]]:
            raw=txt(node)
            if len(raw)>600:continue
            count=re.search(r'(\d+)\s*episodios?',raw,re.I)
            if not count:continue
            publisher=next((p for p in PUBLISHERS if p.casefold() in raw.casefold()),'')
            if not row['count']:
                row.update(count=int(count[1]),publisher=publisher,country=PUBLISHERS.get(publisher,''),raw=raw,image=image_id(node))
            break
    print('Index links:',len(cards),'title:',txt(soup.title),'anchors:',len(soup.select('a[href]')),flush=True)
    if len(cards)<100:
        print('Sample public hrefs:',[a.get('href') for a in soup.select('a[href]')[:30]],flush=True)
        print('Page text:',txt(soup)[:350],flush=True)
    return cards
def parse_detail(soup,key,card):
    heading=txt(soup.find('h1'))
    text=txt(soup)
    if not heading:raise ValueError('Missing title')
    # Require source declaration and original playlist in the series page.
    src=re.search(r'Fuente:\s*YouTube\s*·\s*(?:https?://)?(?:www\.)?youtube\.com/playlist\?list=([\w-]{10,100})',text,re.I)
    if not src:raise ValueError('No official playlist declaration')
    official=re.search(r'Publicad[ao]\s+por\s+(.{1,100}?)\s+en\s+su\s+canal\s+oficial',text,re.I)
    if not official:raise ValueError('No official publisher declaration')
    publisher=next((p for p in PUBLISHERS if p.casefold()==official[1].strip().casefold()),None)
    if not publisher:raise ValueError('Unrecognized publisher: '+official[1])
    card=dict(card,publisher=publisher,country=PUBLISHERS[publisher])
    count=next((re.search(r'^Episodios\s+(\d+)$',txt(h),re.I) for h in soup.find_all(['h2','h3']) if re.search(r'^Episodios\s+(\d+)$',txt(h),re.I)),None)
    fallback=re.search(r'Episodios\s*(\d+)',text,re.I)
    n=int(count[1]) if count else int(fallback[1]) if fallback else card['count']
    if not 0<n<=2000:raise ValueError('Invalid episode count')
    raw=card['raw']
    rest=re.sub(r'^\d+\s+episodios?\s*','',raw,flags=re.I)
    if rest.startswith(card['country']+' '):rest=rest[len(card['country'])+1:]
    genre=rest[len(heading):].strip() if rest.startswith(heading) else ''
    if genre.endswith(card['publisher']):genre=genre[:-len(card['publisher'])].strip(' ·')
    episodes=[{} for _ in range(n)]
    for a in soup.select('a[href]'):
        u=urllib.parse.urlsplit(urllib.parse.urljoin(BASE+'/tv/ver/'+key+'/',a['href']))
        if u.hostname!='hiox.com.ar' or u.path.rstrip('/')!='/tv/ver/'+key:continue
        ep=urllib.parse.parse_qs(u.query).get('e',[''])[0]
        if not ep.isdigit() or not 1<=int(ep)<=n:continue
        i=int(ep)-1
        vid=image_id(a)
        if vid:episodes[i]['id']=vid
        parent=a.find_parent('li')
        duration=re.search(r'(?:(\d+)\s*h\s*)?(\d+)\s*min\b',txt(parent or a))
        if duration:episodes[i]['minutes']=int(duration[1] or 0)*60+int(duration[2])
    first=episodes[0].get('id') or card.get('image')
    # Only use images actually present in the source, not guessed chapter ids.
    poster='https://i.ytimg.com/vi/'+first+'/hqdefault.jpg' if first else ''
    return {'slug':key,'title':heading,'count':n,'genre':genre,'publisher':card['publisher'],'country':card['country'],'playlist':src[1],'poster':poster,'source':BASE+'/tv/ver/'+key+'/','episodes':episodes}
def main():
    current=json.loads(OUT.read_text(encoding='utf-8'))
    saved={x['slug']:x for x in current['series']}
    index=parse_index(get(INDEX))
    if len(index)<100:raise SystemExit(f'Index unexpectedly incomplete: {len(index)}; existing catalog preserved')
    errors={}
    for key,card in index.items():
        if key=='el-puntero' or saved.get(key,{}).get('provider')=='drive':continue
        try:
            row=parse_detail(get(BASE+'/tv/ver/'+key+'/'),key,card)
            old=saved.get(key,{})
            if not row['poster']:row['poster']=old.get('poster','')
            if old.get('playlist')==row['playlist']:
                for i,ep in enumerate(old.get('episodes',[])):
                    if i<len(row['episodes']):row['episodes'][i]={**ep,**row['episodes'][i]}
            saved[key]=row
            print('Imported',key,row['count'],flush=True)
        except Exception as exc:
            errors[key]=str(exc)
            print('Skipped',key,str(exc),flush=True)
        time.sleep(.2)
    rows=sorted(saved.values(),key=lambda x:x['title'].casefold())
    assert len(rows)==len({r['slug'] for r in rows})
    assert all(0<r['count']<=2000 and (re.fullmatch(r'[\w-]{10,100}',r.get('playlist','')) or (r.get('directEpisodes') is True and len(r.get('episodes',[]))==r['count'] and all(re.fullmatch(r'[\w-]{20,100}' if r.get('provider')=='drive' else r'[\w-]{11}',e.get('id','')) for e in r['episodes']))) for r in rows)
    OUT.write_text(json.dumps({'series':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    REPORT.write_text(json.dumps({'source_fiches':len(index),'imported':len(rows)+1,'failed':errors},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Catalog stored:',len(rows)+1,'including El puntero; failed:',len(errors),flush=True)
if __name__=='__main__':main()
