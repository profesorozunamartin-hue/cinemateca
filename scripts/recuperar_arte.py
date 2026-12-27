import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {prepareBase} from './functions/api/catalog.js'
console.log(JSON.stringify(prepareBase([]).filter(x=>!x.poster)))
"""]))
def get(url,n):
 with urllib.request.urlopen(url,timeout=12) as r:return r.read(n)
movies=[m for m in movies if m['id'] in ["editorial-ok-10032462301761","editorial-ok-10089547631284","editorial-ok-10107330562740","editorial-ok-10107331611316","editorial-ok-10129185573441","editorial-ok-10129236560449","editorial-ok-10185806580404","editorial-ok-10413521046196","editorial-ok-10455532636838","editorial-ok-10492814756532","editorial-ok-10563548351156","editorial-ok-10570104375873","editorial-ok-10686490282561","editorial-ok-11015248677556","editorial-ok-11229734308532","editorial-ok-12298518202945","editorial-ok-12306306763329","editorial-ok-12306323212865","editorial-ok-12306331011649","editorial-ok-13474042546868","editorial-ok-14513691232948","editorial-ok-14524563589812","editorial-ok-15222878833332","editorial-ok-15815209585332","editorial-ok-15911541738164","editorial-ok-15913082161844","editorial-ok-3103279024820","editorial-ok-3109644143284","editorial-ok-3124688390836","editorial-ok-3252328532660","editorial-ok-3845271915188","editorial-ok-4227627813556","editorial-ok-6889381759668","editorial-ok-7045490739892","editorial-ok-7372730403508","editorial-ok-7404220123713","editorial-ok-7445564688961","editorial-ok-7456183749185","editorial-ok-7613218163380","editorial-ok-7653179263553","editorial-ok-7676367538753","editorial-ok-7691224812097","editorial-ok-7777553222209","editorial-ok-7802931120705","editorial-ok-7803676920385","editorial-ok-8042767583924","editorial-ok-8054775941812","editorial-ok-8061802842804","editorial-ok-8061803760308","editorial-ok-8425974860353","editorial-ok-8808904002113","editorial-ok-8830322870849","editorial-ok-8964793043521","editorial-ok-9013810825793","editorial-ok-9044653115969","editorial-ok-9180687501889","editorial-ok-9186994489921","editorial-ok-9189776296513","editorial-ok-9218178288193","editorial-ok-9224179419713","editorial-ok-9237155875393","editorial-ok-9237156465217","editorial-ok-9246597188161","editorial-ok-9247295801921","editorial-ok-9250403650113","editorial-ok-9300153535041","editorial-ok-9372190640705","editorial-ok-9374492002881","editorial-ok-9396341574209","editorial-ok-9492222511681","editorial-ok-9567431166529"]]
def look(m):
 i=m['id'].split('editorial-ok-')[-1]
 row={}
 try:
  if i.isdigit():
   page=get('https://ok.ru/video/'+i,1600000).decode(errors='replace')
   row['page']=len(page)
   row['heading']=re.findall('<title>(.*?)</title>',page)[:1]
   for tag in re.findall('<meta [^>]+>',page):
    name=re.search(r'(?:property|name)="(?:og:)?(title|description|image)"',tag)
    content=re.search(r'content="([^"]+)"',tag)
    if name and content:row[name[1]]=html.unescape(content[1])[:500]
   url=row.pop('image','')
   row['domain']=urllib.request.urlparse(url).hostname
   if not url or 'st-ok.' in url or m['id'] in ["editorial-ok-8042767583924","editorial-ok-8061802842804","editorial-ok-8061803760308"]:
    embed=get('https://ok.ru/videoembed/'+i,1200000).decode(errors='replace')
    for src in [embed,page]:
     src=html.unescape(html.unescape(src)).replace('\\/','/').replace('\\u0026','&')
     links=re.findall(r'https://[a-zA-Z0-9.-]+/(?:getVideoPreview|getVideoPreviewV2|videoPreview)[^"<> \x27\\]+',src)
     if links:
      url=next((l for l in links if i in l),links[0])
      row['same']=i in url
      break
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
