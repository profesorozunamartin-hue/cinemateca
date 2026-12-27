import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies={"235":{"id":"editorial-ok-7613218163380"},"267":{"id":"editorial-ok-8061802842804"},"268":{"id":"editorial-ok-8061803760308"},"349":{"id":"editorial-ok-9224179419713"},"356":{"id":"editorial-ok-9237156465217"}}
def get(url,n):
 with urllib.request.urlopen(url,timeout=12) as r:return r.read(n)
ids=["tt0119871","tt0110803","tt0112266","tt0113814","tt0118897","tt3833474","tt0067003","tt0454813","tt4587366","tt0058262","tt15740768","tt14445366","tt0097880","tt0046198","tt18829674","tt0133046","tt1753521","tt2246595","tt0790804","tt4511566","tt1272878","tt1881024","tt27727621","tt10695672","tt10362566","tt22899346","tt22011464","tt34791030","tt27544281","tt15789074","tt33889574","tt35461488","tt0120863"]
res={}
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
previews={i:look(movies[str(i)]) for i in [235,267,268,349,356]}
json.dump([res,out,previews],open('portadas.json','w'))
