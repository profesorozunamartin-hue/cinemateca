#!/usr/bin/env python3
"""Import public official video references, not video files."""
import json,re,time,urllib.parse
from pathlib import Path
from import_series import get, txt, slug, image_id
OUT=Path('portal/collections-data.json')
REPORT=Path('portal/collections-import-report.json')
BASE='https://hiox.com.ar'
SECTIONS=('infantil','documentales')
def parse(soup,key,section,card):
    h=soup.find('h1')
    title=txt(h)
    if not title:raise ValueError('Missing title')
    body=txt(soup)
    official=re.search(r'Publicad[ao]\s+por\s+(.{1,160}?)\s+en\s+su\s+canal\s+oficial\s+de\s+YouTube',body,re.I)
    if not official:raise ValueError('Missing official publication declaration')
    publisher=official[1].split(',')[0].strip()
    pl=re.search(r'Fuente:\s*YouTube\s*·\s*(?:https?://)?(?:www\.)?youtube\.com/playlist\?list=([\w-]{10,100})',body,re.I)
    vd=re.search(r'Fuente:\s*YouTube\s*·\s*(?:https?://)?(?:www\.)?youtube\.com/watch\?v=([\w-]{11})\b',body,re.I)
    if not pl and not vd:raise ValueError('No supported original media')
    n=re.search(r'Episodios\s+(\d+)',body,re.I)
    count=int(n[1]) if pl and n else 1 if vd else 0
    if not 0<count<=2000:raise ValueError('Invalid count')
    raw=txt(card)
    genre=raw.split(title,1)[-1].split(publisher,1)[0].strip(' ·') if title in raw else ''
    if not genre or len(genre)>100:genre='Infantil' if section=='infantil' else 'Documental'
    duration=re.search(r'(?:(\d+)\s*h\s*)?(?:(\d+)\s*min)?',raw)
    dm=re.search(r'(?:(\d+)\s*h(?:\s*(\d+)\s*min)?|(\d+)\s*min)',raw)
    minutes=int(dm[1] or 0)*60+int(dm[2] or dm[3] or 0) if dm and vd else 0
    episodes=[{} for _ in range(count)] if pl else []
    for a in soup.select('a[href]'):
        u=urllib.parse.urlsplit(urllib.parse.urljoin(BASE+'/tv/ver/'+key+'/',a['href']))
        if u.hostname!='hiox.com.ar' or u.path.rstrip('/')!='/tv/ver/'+key:continue
        ep=urllib.parse.parse_qs(u.query).get('e',[''])[0]
        if not ep.isdigit() or not 1<=int(ep)<=len(episodes):continue
        i=int(ep)-1
        vid=image_id(a)
        if vid:episodes[i]['id']=vid
    pic=vd[1] if vd else (episodes[0].get('id') or image_id(card)) if episodes else image_id(card)
    return dict(section=section,slug=key,title=title,genre=genre,publisher=publisher,count=count,playlist=pl[1] if pl else '',video=vd[1] if vd else '',minutes=minutes,image=pic or '',episodes=episodes,source=BASE+'/tv/ver/'+key+'/')
def main():
    old=json.loads(OUT.read_text(encoding='utf-8'))
    saved={(r['section'],r['slug']):r for r in old['items']}
    failed={};counts={}
    for section in SECTIONS:
        index=get(BASE+'/tv/'+section+'/')
        cards={}
        for a in index.select('a[href]'):
            k=slug(a['href'])
            if k and (k not in cards or len(txt(a))>len(txt(cards[k]))):cards[k]=a
        counts[section]=len(cards)
        if len(cards)<20:
            failed[section]='Incomplete index; kept previous catalog'
            continue
        for key,card in cards.items():
            try:
                row=parse(get(BASE+'/tv/ver/'+key+'/'),key,section,card)
                previous=saved.get((section,key),{})
                if previous.get('synopsis'):row['synopsis']=previous['synopsis']
                if not row['image']:row['image']=previous.get('image','')
                saved[(section,key)]=row
                print('Imported',section,key,flush=True)
            except Exception as exc:
                failed[section+'/'+key]=str(exc)
                print('Skipped',section,key,str(exc),flush=True)
            time.sleep(.2)
    rows=sorted(saved.values(),key=lambda r:(r['section'],r['title'].casefold()))
    OUT.write_text(json.dumps({'items':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    REPORT.write_text(json.dumps({'source_counts':counts,'imported':{s:sum(r['section']==s for r in rows) for s in SECTIONS},'failed':failed},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':main()
