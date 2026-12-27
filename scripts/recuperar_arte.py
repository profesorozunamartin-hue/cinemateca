import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {prepareBase} from './functions/api/catalog.js'
console.log(JSON.stringify(prepareBase([]).filter(x=>!x.poster)))
"""]))
def get(url,n):
 with urllib.request.urlopen(url,timeout=10) as r:return r.read(n)
alt={"15":"Payback","17":"Midnight Heat","18":"Crazy Six","25":"Never Let Go","43":"Doc","75":"Eliminators","82":"The Killers","94":"Heartbeast","96":"The Island: Between Tides","97":"Una mujer sin filtro","105":"The Mighty Quinn","109":"Pony Express","117":"Battle Over Britain","121":"Teaching Mrs. Tingle","123":"Blood Money","139":"The Comebacks","142":"Navy Seals vs Zombies","167":"2 Guns","184":"One in the Chamber","225":"Early Birds","246":"Sauvages","249":"The Exorcism of God","300":"In Fidelity","304":"O C'mon All Ye Faithful","318":"The Good Half","324":"L'Abbé Pierre: Une vie de combats","337":"Soft Love","395":"Breakfast with Tessa","401":"The Man Who Loved Yngve","408":"Un grito en silencio","430":"The Thin Red Line"}
import gzip,unicodedata
def fold(t):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',t.lower()).encode('ascii','ignore').decode())
names=collections.defaultdict(set)
for i,m in enumerate(movies):
 if str(i) not in alt:continue
 for t in [alt[str(i)]]:
  if t:names[fold(t)].add(i)
db={}
hits=collections.defaultdict(dict)
def find(k,t):
 for i in names.get(fold(t),()):
  m=movies[i];y,d,title,kind=db[k];diff=abs(y-int(m['year'] or 0));gap=abs(d-m['duration'])
  if diff>3 and i not in [430,437,180,196,442,1]:continue
  if diff>3 and gap>10:continue
  score=diff*4+(min(20,gap*.65) if d else 8)+(5 if kind=='tvSeries' else 0)
  hits[i][k]=[score,k,title,t,y,d,kind]
for line in gzip.open('/tmp/basics.gz'):
 if b'\ttvEpisode\t' in line[:38] and not any(x in line for x in [b'Katarinaberg',b'Vertrauen ist gut',b'Zur\xc3\xbcck ans Meer',b'Faithful']):continue
 a=line.decode().split('\t')
 if len(a)!=9 or a[4]!='0' or not a[5].isdigit():continue
 if a[1]=='short' and (not a[7].isdigit() or int(a[7])<25):continue
 db[a[0]]=(int(a[5]),int(a[7]) if a[7].isdigit() else 0,a[3],a[1])
 for t in set(a[2:4]):find(a[0],t)
for line in []:
 a=line.split(b'\t',3)
 if len(a)<4:continue
 k=a[0].decode()
 if k in db:find(k,a[2].decode())
res={i:sorted(v.values())[:3] for i,v in hits.items()}
ids=sorted({row[1] for a in res.values() for row in a[:2]})
def check(k):
 for url in ['https://images.metahub.space/poster/medium/'+k+'/img','https://v3-cinemeta.strem.io/meta/movie/'+k+'.json']:
  try:
   if url.endswith('json'):
    url=json.loads(get(url,600000))['meta']['poster']
    if not url.startswith(('https://image.tmdb.org/t/p/','https://m.media-amazon.com/images/')):continue
   b=get(url,5000000)
   im=Image.open(io.BytesIO(b));im.load()
   if im.width>=240 and im.height>=350 and .48<im.width/im.height<.85:return [url,im.width,im.height]
  except Exception:pass
with concurrent.futures.ThreadPoolExecutor(6) as pool:out=dict(zip(ids,pool.map(check,ids)))
def look(m):
 i=m['id'].split('editorial-ok-')[-1]
 row={}
 try:
  if i.isdigit():
   page=get('https://ok.ru/video/'+i,1600000).decode(errors='replace')
   for tag in re.findall('<meta [^>]+>',page):
    name=re.search(r'(?:property|name)="(?:og:)?(title|description|image)"',tag)
    content=re.search(r'content="([^"]+)"',tag)
    if name and content:row[name[1]]=html.unescape(content[1])[:500]
   url=row.pop('image','')
   if not re.match(r'https://[a-zA-Z0-9.-]+\.(?:mycdn\.me|okcdn\.ru|cdn-vk\.ru)/',url):return row
  else:
   url='https://i.ytimg.com/vi/'+m['id'][13:]+'/hqdefault.jpg'
  b=get(url,4000000)
  im=Image.open(io.BytesIO(b));im.load()
  if im.width<300 or im.height<160:return row
  row['dim']=im.size
  row['hash']=hashlib.sha256(b).hexdigest()
  row['preview']=base64.b64encode(b).decode()
 except Exception as e:row['error']=type(e).__name__
 return row
previews={i:look(movies[i]) for i in [235,267,268,349,356]}
json.dump([res,out,previews],open('portadas.json','w'))
