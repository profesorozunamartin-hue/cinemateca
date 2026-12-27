import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {prepareBase} from './functions/api/catalog.js'
console.log(JSON.stringify(prepareBase([]).filter(x=>!x.poster)))
"""]))
def get(url,n):
 with urllib.request.urlopen(url,timeout=10) as r:return r.read(n)
def look(m):
 i=m['id'].split('editorial-ok-')[-1]
 row={}
 try:
  if i.isdigit():
   page=get('https://ok.ru/video/'+i,420000).decode(errors='replace')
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
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 out=dict(zip((m['id'] for m in movies),pool.map(look,movies)))
print(len(out),sum('preview' in x for x in out.values()))
json.dump(out,open('portadas.json','w'))
