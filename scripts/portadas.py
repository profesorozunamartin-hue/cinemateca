import json,subprocess,gzip,re,unicodedata,io,urllib.request,concurrent.futures,collections,time
from PIL import Image
films=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {mergeOkFilms} from './functions/_data/ok-films-20261223.js';
import {mergeEditorialFilms} from './functions/_data/editorial-films.js';
console.log(JSON.stringify(mergeOkFilms(mergeEditorialFilms([])).filter(x=>!x.poster)));
"""]))
series=json.load(open('portal/series-data.json'))['series']
tv={'Angel':'Angel','El fugitivo':'The Fugitive','ER: Sala de emergencias':'ER','Xena, la princesa guerrera':'Xena: Warrior Princess','Friends':'Friends','Escalofríos':'Goosebumps','Matrimonio con hijos':'Married... with Children','Misterios sin resolver':'Unsolved Mysteries','Tres por tres':'Full House','Star Trek':'Star Trek','Viajeros':'Voyagers!','Cinco en familia':'Party of Five','Academia espacial':'Space Academy','Automan':'Automan','El Avispón Verde':'The Green Hornet','V: Invasión extraterrestre':'V','El Auto Fantástico':'Knight Rider'}
def fold(s):
 return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode())
want=collections.defaultdict(list)
for f in films:
 for t in [f['title'],f.get('original')]:
  if t and f.get('year'):want[fold(t)].append((f['id'],str(f['year']),str(f.get('duration','')),False))
for s in series:
 t=s['title'].split(' — ')[0]
 if not s.get('poster') and t in tv:want[fold(tv[t])].append((s['slug'],str(s['year']),'',True))
print('missing',len(films))
import difflib
data={}
variants=collections.defaultdict(set)
for name in want:
 if len(name)>=8:
  for i in range(len(name)):variants[name[:i]+name[i+1:]].add(name)
  variants[name].add(name)
def match_more(k,t):
 if data[k][2]:return
 n=fold(t)
 if not n:return
 y,d,_,_=data[k]
 names={n} if n in want else set()
 if len(n)>=8:
  names.update(variants.get(n,()))
  for j in range(len(n)):names.update(variants.get(n[:j]+n[j+1:],()))
 for name in names:
  for id,year,dur,tv in want[name]:
   if tv or not dur.isdigit() or not year.isdigit():continue
   delta=abs(int(dur)-d)
   if year==y and ((n==name and delta<=24) or (delta<=8 and difflib.SequenceMatcher(None,n,name).ratio()>=.87)) or (n==name and abs(int(year)-int(y))==1 and delta<=6 and len(n)>=6):
    more[id][k]=t
more=collections.defaultdict(dict)

matches=collections.defaultdict(set)
def match(k,n):
 if n not in want:return
 y,d,istv,title=data[k]
 for id,year,dur,series in want[n]:
  if series!=istv or year!=y:continue
  if istv or (dur.isdigit() and abs(int(dur)-d)<=7):matches[id].add(k)
years={v[1] for vs in want.values() for v in vs}
for line in gzip.open('/tmp/basics.gz'):
 if not any(x in line[:38] for x in (b'\tmovie\t',b'\ttvMovie\t',b'\ttvSeries\t',b'\ttvMiniSeries\t')):continue
 a=line.decode().rstrip('\n').split('\t')
 if len(a)!=9 or a[4]!='0' or a[5] not in years:continue
 istv=a[1] in ('tvSeries','tvMiniSeries')
 if not istv and not a[7].isdigit():continue
 k=a[0]
 data[k]=(a[5],int(a[7]) if a[7].isdigit() else 0,istv,a[3])
 for t in a[2:4]:match(k,fold(t));match_more(k,t)
print('basics',len(matches))
pat=re.compile(rb'\t(?:ES|AR|MX|CL|PE|UY|VE|CO|EC|US|XSA|es)\t')
for line in gzip.open('/tmp/akas.gz'):
 if not pat.search(line):continue
 a=line.decode().split('\t')
 if a[0] in data and not data[a[0]][2]:match(a[0],fold(a[2]));match_more(a[0],a[2])
suggest={id:v for id,v in more.items() if not matches.get(id) and len(v)==1}
matches={id:set(v) for id,v in suggest.items()}
ids=sorted({next(iter(v)) for v in matches.values() if len(v)==1})
print('unique',len(ids))
errors=collections.Counter()
def check(k):
 try:
  time.sleep(.2)
  with urllib.request.urlopen('https://images.metahub.space/poster/medium/'+k+'/img',timeout=8) as r:
   b=r.read(4000000)
  im=Image.open(io.BytesIO(b))
  if im.width<250 or im.height<370 or not .5<im.width/im.height<.84:raise ValueError('dimensions')
  im.load()
  return [*data[k],im.width,im.height]
 except Exception as e:errors[str(e)[:50]]+=1
out={}
with concurrent.futures.ThreadPoolExecutor(8) as pool:
 for i in range(0,len(ids),200):
  group=ids[i:i+200]
  for k,v in zip(group,pool.map(check,group)):
   if v:out[k]=v
  print(i,len(out),errors.most_common(3))
  if not out:break
json.dump(dict(suggest=suggest,total=len(films),matches={i:list(v)[0] for i,v in matches.items() if len(v)==1},images=out,errors=errors),open('portadas.json','w'))
