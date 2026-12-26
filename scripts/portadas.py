import json,subprocess,gzip,re,unicodedata,io,urllib.request,concurrent.futures,collections,time
from PIL import Image
films=[{"id":"La rubia Mireya","title":"La rubia Mireya","year":"1948"},{"id":"Pobre mi madre querida","title":"Pobre mi madre querida","year":"1948"},{"id":"¡Fúlmine!","title":"¡Fúlmine!","year":"1949"},{"id":"La nona","title":"La nona","year":"1979"},{"id":"La fiaca","title":"La fiaca","year":"1969"},{"id":"Barrio gris","title":"Barrio gris","year":"1954"},{"id":"Shunko","title":"Shunko","year":"1960"},{"id":"La de los ojos color del tiempo","title":"La de los ojos color del tiempo","year":"1952"},{"id":"Los martes, orquídeas","title":"Los martes, orquídeas","year":"1941"},{"id":"El dependiente","title":"El dependiente","year":"1969"},{"id":"El morocho del Abasto","title":"El morocho del Abasto","year":"1950"},{"id":"Juan Manuel de Rosas","title":"Juan Manuel de Rosas","year":"1972"},{"id":"La Patagonia rebelde","title":"La Patagonia rebelde","year":"1974"},{"id":"Cinco locos en la pista","title":"Cinco locos en la pista","year":"1950"},{"id":"Plata dulce","title":"Plata dulce","year":"1982"},{"id":"Crecer de golpe","title":"Crecer de golpe","year":"1977"},{"id":"Pampa bárbara","title":"Pampa bárbara","year":"1945"},{"id":"Alias Gardelito","title":"Alias Gardelito","year":"1961"},{"id":"Alto Paraná","title":"Alto Paraná","year":"1958"},{"id":"Gran Valor","title":"Gran Valor","year":"1980"},{"id":"La última escuadrilla","title":"La última escuadrilla","year":"1951"},{"id":"Los muchachos de antes no usaban gomina","title":"Los muchachos de antes no usaban gomina","year":"1937"},{"id":"El trueno entre las hojas","title":"El trueno entre las hojas","year":"1958"},{"id":"La guerra gaucha","title":"La guerra gaucha","year":"1942"},{"id":"El último payador","title":"El último payador","year":"1950"},{"id":"Darse cuenta","title":"Darse cuenta","year":"1984"},{"id":"Juvenilia","title":"Juvenilia","year":"1943"},{"id":"Safo, historia de una pasión","title":"Safo, historia de una pasión","year":"1943"},{"id":"Señora de nadie","title":"Señora de nadie","year":"1982"},{"id":"Made in Argentina","title":"Made in Argentina","year":"1987"},{"id":"Hay que educar a Niní","title":"Hay que educar a Niní","year":"1940"},{"id":"Los caballeros de la cama redonda","title":"Los caballeros de la cama redonda","year":"1973"},{"id":"El casamiento de Laucha","title":"El casamiento de Laucha","year":"1977"},{"id":"Paula cautiva","title":"Paula cautiva","year":"1963"},{"id":"El hincha","title":"El hincha","year":"1951"},{"id":"El asalto","title":"El asalto","year":"1960"},{"id":"Los troperos","title":"Los troperos","year":"1953"},{"id":"Y el demonio creó a los hombres","title":"Y el demonio creó a los hombres","year":"1960"},{"id":"De eso no se habla","title":"De eso no se habla","year":"1993"},{"id":"El bonaerense","title":"El bonaerense","year":"2002"},{"id":"Piel de verano","title":"Piel de verano","year":"1961"},{"id":"Pelota de trapo","title":"Pelota de trapo","year":"1948"},{"id":"Martín Fierro","title":"Martín Fierro","year":"1968"},{"id":"La tregua","title":"La tregua","year":"1974"},{"id":"El curandero","title":"El curandero","year":"1955"},{"id":"Mundo grúa","title":"Mundo grúa","year":"1999"},{"id":"Por cuatro días locos","title":"Por cuatro días locos","year":"1953"},{"id":"Avengers: era de Ultrón","title":"Avengers: era de Ultrón","year":"2015"},{"id":"Avengers: Infinity War","title":"Avengers: Infinity War","year":"2018"},{"id":"Temblores 5: Líneas de sangre","title":"Temblores 5: Líneas de sangre","year":"2015"}]
series=[]
def fold(s):
 return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode())
want=collections.defaultdict(list)
for f in films:
 for t in [f['title'],{'Avengers: era de Ultrón':'Avengers: Age of Ultron','Temblores 5: Líneas de sangre':'Tremors 5: Bloodlines'}.get(f['title'])]:
  if t and f.get('year'):want[fold(t)].append((f['id'],str(f['year']),str(f.get('duration','')),False))
for s in series:
 t=s['title'].split(' — ')[0]
 if not s.get('poster') and t in tv:want[fold(tv[t])].append((s['slug'],str(s['year']),'',True))
print('missing',len(films))
data={}
matches=collections.defaultdict(set)
def match(k,n):
 if n not in want:return
 y,d,istv,title=data[k]
 for id,year,dur,series in want[n]:
  if series!=istv or year!=y:continue
  if not istv:matches[id].add(k)
years={v[1] for vs in want.values() for v in vs}
for line in gzip.open('/tmp/basics.gz'):
 if not any(x in line[:38] for x in (b'\tmovie\t',b'\ttvMovie\t',b'\ttvSeries\t',b'\ttvMiniSeries\t')):continue
 a=line.decode().rstrip('\n').split('\t')
 if len(a)!=9 or a[4]!='0' or a[5] not in years:continue
 istv=a[1] in ('tvSeries','tvMiniSeries')
 
 k=a[0]
 data[k]=(a[5],int(a[7]) if a[7].isdigit() else 0,istv,a[3])
 for t in a[2:4]:match(k,fold(t))
print('basics',len(matches))
pat=re.compile(rb'\t(?:ES|AR|MX|CL|PE|UY|VE|CO|EC|US|XSA|es)\t')
for line in gzip.open('/tmp/akas.gz'):
 if not pat.search(line):continue
 a=line.decode().split('\t')
 if a[0] in data and not data[a[0]][2]:match(a[0],fold(a[2]))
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
json.dump(dict(names={m['id']:m['title'] for m in films},total=len(films),matches={i:list(v)[0] for i,v in matches.items() if len(v)==1},images=out,errors=errors),open('portadas.json','w'))
