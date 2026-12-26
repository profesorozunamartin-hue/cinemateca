import json,subprocess,gzip,re,unicodedata,io,urllib.request,concurrent.futures,collections,time,base64,zlib
from PIL import Image
from rapidfuzz import fuzz
films=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {mergeOkFilms} from './functions/_data/ok-films-20261223.js';
import {mergeEditorialFilms} from './functions/_data/editorial-films.js';
import {mergeDecember26} from './functions/_data/ok-films-20261226.js';
console.log(JSON.stringify(mergeDecember26(mergeOkFilms(mergeEditorialFilms([]))).filter(x=>!x.poster)));
"""]))
for m in films:m['id']=m['id'].removeprefix('editorial-ok-')
try:
 cards=json.load(urllib.request.urlopen("https://cinemateca.pages.dev/api/sala?v=17&seccion=peliculas",timeout=30))
 films.extend(m for m in cards if not m.get('poster') and not m['id'].startswith('editorial-'))
except Exception:pass
def norm(s):
 s=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()
 return ' '.join(re.sub('[^a-z0-9]',' ',s).split())
index=collections.defaultdict(set)
wanted={}
for m in films:
 if not str(m.get('year')).isdigit():continue
 k=m['id']
 t=norm(m['title'])
 wanted[k]=(t,int(m['year']),int(m.get('duration') or 0))
 for word in t.split():
  if len(word)>2 or len(t)<6:index[word[:4]].add(k)
print('Pendientes',len(wanted))
db={}
cand=collections.defaultdict(dict)
def match(i,name):
 n=norm(name)
 if not n:return
 y,d,orig=db[i]
 for k in set().union(*(index.get(w[:4],()) for w in n.split())):
  t,year,dur=wanted[k]
  if abs(year-y)>2 or (dur and d and abs(dur-d)>18):continue
  score=max(fuzz.ratio(t,n),fuzz.token_sort_ratio(t,n),fuzz.token_set_ratio(t,n)*.92 if min(len(t),len(n))>6 else 0)
  if score<78:continue
  score=round(score-4*abs(year-y)-(.4*abs(dur-d) if dur and d else 4),1)
  if score<72:continue
  if score>cand[k].get(i,[0])[0]:cand[k][i]=[score,name]
for line in gzip.open('/tmp/basics.gz'):
 if not any(x in line[:38] for x in (b'\tmovie\t',b'\ttvMovie\t',b'\tvideo\t')):continue
 a=line.decode().split('\t')
 if len(a)!=9 or a[4]!='0' or not a[5].isdigit() or not a[7].isdigit() or int(a[7])<45:continue
 db[a[0]]=(int(a[5]),int(a[7]),a[3])
 for t in set(a[2:4]):match(a[0],t)
print('Titulos',len(cand))
pat=re.compile(rb'\t(?:ES|AR|MX|CL|PE|UY|VE|CO|EC|US|XSA|es|BO|CR|PR|PA)\t')
for line in gzip.open('/tmp/akas.gz'):
 if not pat.search(line):continue
 a=line.decode().split('\t')
 if a[0] in db:match(a[0],a[2])
res={}
for k,v in cand.items():
 res[k]=[[i,*v[i],*db[i]] for i in sorted(v,key=lambda i:-v[i][0])[:3]]
ids=set(v[0][0] for v in res.values())|{'tt0088763','tt0096874','tt0099088'}
print('Candidatos',len(res),len(ids))
def check(k):
 for size in ['large','medium']:
  try:
   with urllib.request.urlopen('https://images.metahub.space/poster/'+size+'/'+k+'/img',timeout=9) as r:b=r.read(6000000)
   im=Image.open(io.BytesIO(b))
   if im.width<250 or im.height<370 or not .5<im.width/im.height<.84:continue
   im.load()
   return [size,im.width,im.height]
  except Exception:pass
with concurrent.futures.ThreadPoolExecutor(6) as pool:out=dict(zip(ids,pool.map(check,ids)))
data=json.dumps([wanted,res,out],ensure_ascii=False).encode()
open('portadas.json','wb').write(data)
s=base64.b64encode(zlib.compress(data)).decode()
for i in range(0,len(s),2500):print('PART',i,s[i:i+2500])
print('Verificadas',sum(bool(v) for v in out.values()))
