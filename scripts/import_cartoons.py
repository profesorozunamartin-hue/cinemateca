#!/usr/bin/env python3
"""Index public bibliographic metadata only. No episode scraping or media extraction."""
import json,re,time,urllib.parse,urllib.request
from pathlib import Path
from bs4 import BeautifulSoup
BASE='https://www.lacartoons.com/'
HOSTS={'www.lacartoons.com','lacartoons.com'}
OUT=Path('portal/cartoons-data.json')
REPORT=Path('portal/cartoons-import-report.json')
NETWORKS={'Nickelodeon':'Nickelodeon','Cartoon Network':'Cartoon Network','Fox Kids':'Fox Kids','Hanna Barbera':'Hanna-Barbera','Hanna-Barbera':'Hanna-Barbera','Disney':'Disney','Warner Channel':'Warner Channel','Marvel':'Marvel','Otros':'Otros'}
CAT='|'.join(re.escape(x) for x in NETWORKS)
META=re.compile(r'^(.+?)\s+('+CAT+r')\s+((?:18|19|20)\d{2})(?:\s+\d+(?:[.,]\d+)?)?$',re.I)
NETWORK_BY_LOWER={k.casefold():v for k,v in NETWORKS.items()}
def get(url):
    for i in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'CineMATE catalog metadata index','Accept':'text/html'})
            with urllib.request.urlopen(req,timeout=25) as r:
                if urllib.parse.urlsplit(r.geturl()).hostname not in HOSTS:raise ValueError('Unexpected redirect')
                raw=r.read(4_000_001)
                if len(raw)>4_000_000:raise ValueError('Response too large')
                return BeautifulSoup(raw,'html.parser')
        except Exception:
            if i==2:raise
            time.sleep(2**i)
def img_url(node):
    for img in node.find_all('img'):
        for key in ('data-src','data-lazy-src','src'):
            v=img.get(key,'')
            if not v or v.startswith('data:'):continue
            u=urllib.parse.urlsplit(urllib.parse.urljoin(BASE,v))
            if u.scheme=='https' and u.hostname in HOSTS and not u.username and not u.password and not re.search(r'logo|placeholder|default|spinner',u.path,re.I):
                return u.geturl()
    return ''
def index_page(soup):
    rows={}
    for a in soup.select('a[href]'):
        u=urllib.parse.urlsplit(urllib.parse.urljoin(BASE,a['href']))
        m=re.fullmatch(r'/serie/(\d+)/?',u.path)
        if not m or u.hostname not in HOSTS:continue
        key='lacartoons-'+m[1]
        for node in [a,*list(a.parents)[:3]]:
            raw=' '.join(node.stripped_strings)
            if len(raw)>300:continue
            match=META.fullmatch(raw)
            if not match:continue
            title,network,year=match.groups()
            if not title.strip():continue
            row={'section':'infantil','slug':key,'title':title.strip(),'network':NETWORK_BY_LOWER[network.casefold()],'year':int(year),'count':0,'genre':'Dibujos clásicos','reference':True,'source':BASE+'serie/'+m[1],'poster':img_url(node)}
            if key not in rows or (row['poster'] and not rows[key]['poster']):rows[key]=row
            break
    return rows
def main():
    prev=json.loads(OUT.read_text(encoding='utf-8'))
    saved={s['slug']:s for s in prev['items']}
    counts={};errors={}
    for page in range(1,33):
        try:
            rows=index_page(get(BASE+'?page='+str(page)))
            if not rows:raise ValueError('No matching catalog cards')
            counts[str(page)]=len(rows)
            for k,r in rows.items():
                old=saved.get(k,{})
                if not r['poster']:r['poster']=old.get('poster','')
                if old.get('count'):r['count']=old['count']
                saved[k]=r
            print('Page',page,len(rows),flush=True)
        except Exception as exc:
            errors[str(page)]=str(exc)
            print('Skipped page',page,str(exc),flush=True)
        time.sleep(.7)
    rows=sorted(saved.values(),key=lambda x:(x['network'],x['title'].casefold()))
    OUT.write_text(json.dumps({'items':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    REPORT.write_text(json.dumps({'pages_expected':32,'pages_parsed':counts,'errors':errors,'titles':len(rows),'categories':{n:sum(x['network']==n for x in rows) for n in sorted(set(NETWORKS.values()))}},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    if not counts:raise SystemExit('No pages parsed; existing data preserved')
if __name__=='__main__':main()
