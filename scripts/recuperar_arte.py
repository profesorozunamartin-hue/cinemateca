import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {prepareBase} from './functions/api/catalog.js'
console.log(JSON.stringify(prepareBase([]).filter(x=>!x.poster)))
"""]))
def get(url,n):
 with urllib.request.urlopen(url,timeout=10) as r:return r.read(n)
alt={"6":"The Adventures of Petey and Friends","10":"The End of the Rope","16":"Fong Sai Yuk","20":"Eyes of Europe","23":"Consumed","24":"Screwed","26":"Manhunter","33":"Blue Collar","36":"Class of 1999 II: The Substitute","39":"Screamplay","44":"Miami Blues","47":"Vendetta","51":"Nowhere","56":"Jessie and the Elf Boy","60":"Silence of the Prey","64":"The Justice","65":"The Bell Keeper","68":"Get Fast","70":"Firecracker","71":"Murder at the Murder Mystery Party","73":"Over the Top","80":"Dark Asset","84":"Hayride to Hell","85":"Black Noise","86":"The Bastard Sons","87":"Shaolin vs Evil Dead","91":"Posse","95":"Saint Patrick's Day Massacre","99":"Hostile Waters","100":"Nine Dog Christmas","101":"From the Hip","102":"Yogi's Great Escape","106":"A Hole in the Head","107":"The Yakuza Way","114":"Cleopatra's Final Secret","115":"Hoodlum","118":"Do or Die","120":"Robotix","124":"Moana","125":"Hell or High Water","126":"Hollywood Heist","132":"The Sign of the Cross","134":"Into the Sun","136":"The Mermaid","138":"Ironheart","147":"Excessive Force","148":"Flight of Fury","150":"Final Exit","153":"Broders","158":"XIII: The Conspiracy","162":"The Great Race","164":"True Heart","165":"Desperate Trail","170":"Storm Chasers","171":"The Philly Kid","172":"Desert Saints","175":"Out of Sight","178":"Ultimate Justice","180":"The Hand of Death","181":"The Quest","185":"On Her Majesty's Secret Service","187":"Direct Action","188":"A Disney Halloween","191":"Night of the Running Man","192":"ALF's Special Christmas","193":"Nine Dog Christmas","194":"Blind Horizon","198":"Days of Heaven","199":"Good Fellas","200":"The Over the Hill Gang","201":"The Critical Hour","203":"The Insider","206":"Bloodrunners","209":"Band of the Hand","213":"Mother Teresa and Me","216":"Bonnie and Clyde The Musical","218":"The Best Weeks of My Life","221":"Swallowed","230":"The Flood","232":"Bring Him to Me","237":"The Last Thing Mary Saw","240":"Blood Night","241":"The Duel","242":"Libertate","244":"Skinford: Chapter Two","245":"Accident Man: Hitman's Holiday","247":"No Way Out","250":"Blood for Dust","256":"The Bodyguard","257":"The Unforgiven","260":"High School Musical El Desafio","261":"High School Musical El Desafio","264":"Invasie","270":"Babes","271":"Naked Lunch","277":"Fortress","279":"Battle for the Western Front","282":"Aire","283":"Marmalade","286":"The Lost Children","288":"All Fun and Games","291":"Life Size","293":"The Good Half","295":"Winner","296":"The Mistress","298":"Midwives","299":"Come un gatto in tangenziale","304":"O C'mon All Ye Faithful","307":"Animal Adventures: Save the Forest","308":"I Saw Black Clouds","310":"Wasabi","315":"A Midsummer Night's Dream","322":"The Island","325":"The X-Treme Riders","326":"Darkest of Sorrows","327":"The Beast Inside","335":"Nowhere Man","339":"Bite","341":"777 Charlie","343":"Dating My Past","347":"4 Kings 2","350":"4 Kings","352":"Uppercut","353":"Demise","357":"Date at Your Own Risk","363":"The Piper","365":"Shrapnel","369":"Ashgrove","374":"Clawfoot","382":"Get Away","383":"Easter Bloody Easter","386":"Birdeater","388":"Sight Extended","390":"River Wild","392":"Showdown in Yesteryear","396":"Becho","398":"The Haunting of Saint Joseph","400":"Strange Darling","403":"A Father's Choice","409":"Cover-Up","411":"I'll Sleep When I'm Dead","412":"Running on Empty","413":"Jeopardy","422":"The War Below","427":"Malum","428":"Blazing Saddles","429":"The Being","430":"Raging Bull","431":"Monster Summer","434":"Reverse the Curse","436":"Above the Rim","437":"Bad Girls","438":"The Young Savages","439":"Live Wire","440":"Shrek the Halls","441":"The Leprechauns' Christmas Gold"}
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
  if diff>3 and i not in [199,430,188,203,201]:continue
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
json.dump([res,out],open('portadas.json','w'))
