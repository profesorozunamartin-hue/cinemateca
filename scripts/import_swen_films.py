#!/usr/bin/env python3
"""Import verified films from the official Swen Spanish channel via public APIs.
No video downloads. Fail closed if credentials or source data are unavailable."""
import json, os, re, unicodedata, urllib.parse, urllib.request, time
from pathlib import Path
from difflib import SequenceMatcher

CHANNEL = 'UC416zKOTzMTIHxRtUeN6Ciw'
PLAYLISTS = {
'PLJZdEGSkfuLwytkKONKlFtGYxnmxY2TiR',
'PLJZdEGSkfuLzA7RvEdPK_6TH-4ZCl173R',
'PLJZdEGSkfuLw5YX2927bFn1rIH0RSlVGm',
'PLJZdEGSkfuLyvOPnJDg-YAiRTWBcnT1Xm',
'PLJZdEGSkfuLzaYJB3F8eSS-ls5RFUdAqK',
'PLJZdEGSkfuLyRLgnx_KOPNgU_EJrbUxkZ',
'PLJZdEGSkfuLxir3M0II4YSfVkEa3Vrenu',
'PLJZdEGSkfuLzGdyLnSIs-UWZUAlBGZG9y',
'PLJZdEGSkfuLxRNx5QISZLNDVmBo83sK_9',
'PLJZdEGSkfuLwG_MI-nn9jWw86hNWcFAer',
'PLJZdEGSkfuLyvrOoCNcVq5M_6U7kA1oqb',
'PLJZdEGSkfuLzWvQgUuDAh_C9wRDpyaByh'}
CAT = Path('functions/_data/editorial-films.js')
REPORT = Path('portal/swen-import-report.json')
UPSTREAM = 'https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec'
YT = os.getenv('YOUTUBE_API_KEY','').strip()
TM = os.getenv('TMDB_API_KEY','').strip()
TOKEN = os.getenv('TMDB_READ_ACCESS_TOKEN','').strip()

def fold(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD',str(s or '').casefold()) if not unicodedata.combining(c))
    return ' '.join(re.sub(r'[^a-z0-9]+',' ',s).split())
def get(url, params=None, headers=None):
    if params: url += '?' + urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'Accept':'application/json','User-Agent':'CineMATE/1.0',**(headers or {})}),timeout=25) as r:
                return json.load(r)
        except Exception as e:
            if attempt == 2: raise RuntimeError('API request failed: '+str(getattr(e,'code',type(e).__name__))) from None
            time.sleep(2**attempt)
def yt(endpoint, **params):
    return get('https://www.googleapis.com/youtube/v3/'+endpoint,{**params,'key':YT})
def pages(endpoint, **params):
    token=None
    seen=set()
    while True:
        d=yt(endpoint,**params,**({'pageToken':token} if token else {}))
        if not isinstance(d.get('items'),list): raise ValueError('Invalid YouTube response')
        yield from d['items']
        token=d.get('nextPageToken')
        if not token: break
        if token in seen: raise ValueError('Repeated page token')
        seen.add(token)
def tm(endpoint, **params):
    return get('https://api.themoviedb.org/3/'+endpoint,{'language':'es-AR',**params,**({'api_key':TM} if TM else {})},{'Authorization':'Bearer '+TOKEN} if TOKEN else {})
def duration(s):
    m=re.fullmatch(r'PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?',s or '')
    return sum(int(x or 0)*n for x,n in zip(m.groups(),[3600,60,1])) if m else 0
def video_id(url):
    u=urllib.parse.urlsplit(str(url or ''))
    if u.hostname=='youtu.be': return u.path.strip('/')
    if u.hostname in ('youtube.com','www.youtube.com','m.youtube.com'):
        return urllib.parse.parse_qs(u.query).get('v',[''])[0] or (u.path.split('/')[2] if u.path.startswith('/embed/') else '')
    return ''
def parse_title(raw):
    # Explicit title/year only: promotional headlines are left for editorial review.
    m=re.match(r'^(.{2,110}?)\s*\((18\d{2}|19\d{2}|20\d{2})\)',raw)
    if not m: return None
    title=re.sub(r'^(?:pel[ií]cula completa\s*[:|\-]\s*)','',m[1],flags=re.I).strip(' |–-·')
    return (title,int(m[2])) if len(title)>1 else None
def match_movie(title,year,minutes):
    result=tm('search/movie',query=title,year=year,include_adult='false').get('results',[])
    # Require exact normalized title or original title and release year.
    candidates=[m for m in result if fold(title) in {fold(m.get('title')),fold(m.get('original_title'))} and str(m.get('release_date',''))[:4]==str(year) and not m.get('adult')]
    if len(candidates)!=1: return None
    m=tm('movie/'+str(candidates[0]['id']),append_to_response='credits')
    if not m.get('poster_path') or not m.get('overview') or not m.get('runtime') or abs(m['runtime']-minutes)>15: return None
    if not m.get('genres') or not m.get('credits',{}).get('cast'): return None
    return m
def main():
    if not YT or not (TM or TOKEN): raise SystemExit('Missing YOUTUBE_API_KEY or TMDB_API_KEY / TMDB_READ_ACCESS_TOKEN; catalog unchanged.')
    raw=CAT.read_text(encoding='utf8')
    match=re.search(r'const FILMS=(\[[\s\S]*?\n\]);',raw)
    films=json.loads(match[1])
    upstream=get(UPSTREAM).get('movies')
    if not isinstance(upstream,list) or not upstream: raise ValueError('Existing catalog unavailable; no write')
    existing=films+upstream
    seen_ids={video_id(m.get('url')) for m in existing}
    seen_keys={(fold(name),str(m.get('year'))) for m in existing for name in [m.get('title'),m.get('original'),*(m.get('aliases') or [])] if name}
    seen_tm={str(m.get('tmdbId')) for m in existing if m.get('tmdbId')}
    pl=list(pages('playlists',part='snippet,contentDetails',channelId=CHANNEL,maxResults=50))
    selected=[p for p in pl if p['id'] in PLAYLISTS or 'estrenos recientes' in fold(p['snippet']['title'])]
    if len(selected)!=13 or not PLAYLISTS.issubset({p['id'] for p in selected}):
        raise ValueError('Could not verify all 13 source playlists; no catalog write')
    entries={}
    counts=[]
    for p in selected:
        rows=list(pages('playlistItems',part='contentDetails,snippet',playlistId=p['id'],maxResults=50))
        counts.append({'id':p['id'],'title':p['snippet']['title'],'listed':len(rows)})
        for row in rows:
            vid=row.get('contentDetails',{}).get('videoId','')
            if re.fullmatch(r'[\w-]{11}',vid): entries.setdefault(vid,[]).append(p['snippet']['title'])
    items={}
    ids=list(entries)
    for i in range(0,len(ids),50):
        for v in yt('videos',part='snippet,contentDetails,status',id=','.join(ids[i:i+50]),maxResults=50)['items']: items[v['id']]=v
    accepted=[]; review=[]; skipped=[]
    def note(bucket,vid,reason,title=''):
        bucket.append({'id':vid,'title':title,'url':'https://www.youtube.com/watch?v='+vid,'reason':reason,'playlists':entries[vid]})
    for vid in ids:
        v=items.get(vid)
        if not v:
            note(skipped,vid,'Unavailable'); continue
        sn=v['snippet']; st=v['status']; details=v['contentDetails']; title=sn.get('title','')
        region=details.get('regionRestriction',{})
        if st.get('privacyStatus')!='public' or st.get('embeddable') is not True or st.get('uploadStatus')!='processed' or ('allowed' in region and 'AR' not in region['allowed']) or 'AR' in region.get('blocked',[]) or details.get('contentRating',{}).get('ytRating')=='ytAgeRestricted':
            note(skipped,vid,'Playback restriction',title); continue
        if sn.get('channelId')!=CHANNEL:
            note(review,vid,'Different publisher',title); continue
        if vid in seen_ids:
            note(skipped,vid,'Existing video',title); continue
        seconds=duration(details.get('duration'))
        if seconds<60*60 or re.search(r'\b(tr[aá]iler|teaser|shorts|avance|detr[aá]s de c[aá]maras|episodio|cap[ií]tulo)\b',title,re.I):
            note(skipped,vid,'Not a verified feature film',title); continue
        audio=sn.get('defaultAudioLanguage','').lower()
        if audio and not audio.startswith('es'):
            note(review,vid,'Spanish audio not confirmed',title); continue
        if not audio and not re.search(r'espa[nñ]ol|latino',title+' '+sn.get('description',''),re.I):
            note(review,vid,'Spanish audio not confirmed',title); continue
        parsed=parse_title(title)
        if not parsed:
            note(review,vid,'Title and year require identification',title); continue
        name,year=parsed
        if (fold(name),str(year)) in seen_keys:
            note(skipped,vid,'Existing title and year',title); continue
        m=match_movie(name,year,round(seconds/60))
        if not m:
            note(review,vid,'TMDB identity, runtime, or full artwork/metadata not confirmed',title); continue
        names=[name,m.get('title'),m.get('original_title')]
        keys={(fold(n),str(year)) for n in names if n}
        if seen_keys.intersection(keys) or str(m['id']) in seen_tm:
            note(skipped,vid,'Existing film',title); continue
        directors=[x['name'] for x in m['credits'].get('crew',[]) if x.get('job')=='Director']
        cast=[x['name'] for x in m['credits'].get('cast',[])[:10]]
        if not directors:
            note(review,vid,'Director not confirmed',title); continue
        row={'id':'editorial-swen-'+vid,'title':m['title'],'year':str(year),'original':m['original_title'],'director':', '.join(directors),'genre':', '.join(g['name'] for g in m['genres']),'duration':m['runtime'],'synopsis':m['overview'],'castNames':cast,'tmdbId':m['id'],'poster':'https://image.tmdb.org/t/p/original'+m['poster_path'],'posterFallbacks':[],'posterSource':'https://www.themoviedb.org/movie/'+str(m['id']),'url':'https://www.youtube.com/watch?v='+vid,'rightsSource':'https://www.youtube.com/@SwenFilms','provider':'youtube','license':'Official channel embed','featured':False,'channel':False,'order':0,'playerCover':True,'published':True}
        if m.get('backdrop_path'): row['backdrop']='https://image.tmdb.org/t/p/original'+m['backdrop_path']
        accepted.append(row); seen_ids.add(vid); seen_keys.update(keys); seen_tm.add(str(m['id']))
    report={'playlists':counts,'appearances':sum(x['listed'] for x in counts),'unique':len(ids),'added':len(accepted),'review':review,'skipped':skipped,'films':[{k:f[k] for k in ['id','title','year','genre','duration','poster','url']} for f in accepted]}
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    if accepted:
        CAT.write_text(raw[:match.start(1)]+json.dumps(films+accepted,ensure_ascii=False,indent=2)+raw[match.end(1):],encoding='utf8')
    print(json.dumps({'playlists':len(counts),'unique':len(ids),'added':len(accepted),'review':len(review),'skipped':len(skipped)}))
if __name__=='__main__': main()
