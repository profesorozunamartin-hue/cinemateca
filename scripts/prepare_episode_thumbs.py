#!/usr/bin/env python3
"""Prepare static episode image references without changing the catalog or video links."""
import json, re, time
from pathlib import Path
from import_series import get, image_id, txt, BASE
from concurrent.futures import ThreadPoolExecutor

OUT=Path('portal/episode-thumbs')
VIDEO=re.compile(r'^[A-Za-z0-9_-]{11}$')
def valid(x): return isinstance(x,str) and VIDEO.fullmatch(x)
def duration(s):
    m=re.search(r'(?:(\d+)\s*h\s*)?(\d+)\s*min\b',s,re.I)
    return int(m[1] or 0)*60+int(m[2]) if m else None

def visible_ids(soup,row):
    n=row['count']
    head=next((h for h in soup.find_all(['h2','h3','h4']) if re.fullmatch(r'Episodios\s*'+str(n),txt(h),re.I)),None)
    if not head:return {}
    nodes=[]
    for item in head.find_all_next(['li','button','a','h1','h2','h3','h4']):
        if item.name in ('h1','h2','h3','h4'):break
        if item.name not in ('li','button','a') or not image_id(item):continue
        if not duration(txt(item)):continue
        if any(p in nodes for p in item.parents):continue
        nodes.append(item)
    # Only accept the initial uninterrupted list of numbered episode cards.
    out={}
    for i,node in enumerate(nodes[:n]):
        raw=txt(node)
        expected=(row.get('episodes') or [{}]*n)[i].get('minutes') if i<len(row.get('episodes',[])) else None
        found=duration(raw)
        numbers=re.findall(r'(?:episodio|cap[ií]tulo|cap\.?)\s*(\d+)|\b(\d+)\.\s*(?:(?:\d+)\s*h\s*)?\d+\s*min',raw,re.I)
        explicit={int(a or b) for a,b in numbers}
        if explicit and i+1 not in explicit:break
        if expected and found and abs(expected-found)>1:break
        if not explicit and not expected:break
        vid=image_id(node)
        if not valid(vid):break
        out[i]=vid
    return out

def json_ids(soup,row,anchors):
    """Accept a complete embedded list only if its ordering agrees with visible image references."""
    n=row['count']
    if not anchors:return None
    decoder=json.JSONDecoder()
    for node in soup.find_all('script'):
        raw=node.string or node.get_text()
        if not raw or len(raw)>8_000_000:continue
        for m in re.finditer(r'\[\s*(?:\{|\")',raw):
            try: seq,_=decoder.raw_decode(raw[m.start():])
            except (ValueError,RecursionError):continue
            if not isinstance(seq,list) or len(seq)!=n:continue
            ids=[]
            for item in seq:
                if valid(item):ids.append(item);continue
                if not isinstance(item,dict):break
                v=None
                for k in ('videoId','video_id','youtubeId','youtube_id','ytId','yt_id','yt','video','id'):
                    if valid(item.get(k)):v=item[k];break
                if not v:
                    for k in ('thumbnail','thumb','image','poster','url'):
                        val=item.get(k)
                        match=re.search(r'(?:i\d?\.ytimg\.com|img\.youtube\.com)/(?:vi|vi_webp)/([A-Za-z0-9_-]{11})/',str(val or ''))
                        if match:v=match[1];break
                if not v:break
                ids.append(v)
            if len(ids)!=n or len(set(ids))!=n:continue
            if len(anchors)>=min(2,n) and all(ids[i]==v for i,v in anchors.items()):return ids
    return None

def process(row):
    slug=row['slug'];n=row['count'];playlist=row['playlist']
    if not re.fullmatch(r'[a-z0-9-]{1,150}',slug):return slug,0,'Invalid slug'
    path=OUT/(slug+'.json')
    ids=[None]*n
    for i,ep in enumerate(row.get('episodes',[])[:n]):
        if valid(ep.get('id')):ids[i]=ep['id']
    try:
        if path.exists():
            saved=json.loads(path.read_text())
            if saved.get('playlist')==playlist and len(saved.get('ids',[]))==n:
                for i,v in enumerate(saved['ids']):
                    if valid(v):ids[i]=v
        soup=get(BASE+'/tv/ver/'+slug+'/')
        if not re.search(r'youtube\.com/playlist\?list='+re.escape(playlist)+r'(?![\w-])',txt(soup)):raise ValueError('Playlist mismatch')
        anchors=visible_ids(soup,row)
        full=json_ids(soup,row,anchors)
        for i,v in enumerate(full or []):
            if valid(v):ids[i]=v
        for i,v in anchors.items():
            ids[i]=v
        # Preserve known IDs when source does not offer the entire list.
        if any(ids):path.write_text(json.dumps({'playlist':playlist,'ids':ids},separators=(',',':'))+'\n')
        return slug,sum(bool(v) for v in ids),'complete' if all(ids) else 'partial'
    except Exception as e:
        if any(ids):path.write_text(json.dumps({'playlist':playlist,'ids':ids},separators=(',',':'))+'\n')
        return slug,sum(bool(v) for v in ids),str(e)

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    data=[row for row in json.loads(Path('portal/series-data.json').read_text())['series'] if not row.get('hidden')]
    data.append({'slug':'el-puntero','count':39,'playlist':'PL-4I35YERBxJyxPiusQ-cyhJiJtCRQY6w','episodes':[{'minutes':x} for x in [57,54,56,52,51,52,50,49,56,53,54,52,51,50,49,51,50,52,48,50,51,51,48,49,47,49,48,47,47,49,47,50,46,50,49,47,51,54,48]]})
    report={}
    # Limit concurrency: public metadata only, no video requests.
    for row in data:
        slug,count,status=process(row)
        report[slug]={'known':count,'total':row['count'],'status':status}
        print(slug,count,'/',row['count'],status,flush=True)
        time.sleep(.2)
    (OUT/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print('Thumbnail references:',sum(x['known'] for x in report.values()),'/',sum(x['total'] for x in report.values()),flush=True)
if __name__=='__main__':main()
