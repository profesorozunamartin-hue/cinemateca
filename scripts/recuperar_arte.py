import json,subprocess,urllib.request,concurrent.futures,html,re,io,time,base64,collections,hashlib
from PIL import Image
movies=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {prepareBase} from './functions/api/catalog.js'
console.log(JSON.stringify(prepareBase([]).filter(x=>!x.poster)))
"""]))
def get(url,n):
 with urllib.request.urlopen(url,timeout=10) as r:return r.read(n)
alt={"8":"Valley of the Dead","9":"Among the Living","10":"The End of the Line","11":"The Saint of Fort Washington","12":"High Noon","13":"Ring of the Nibelungs","14":"New Fist of Fury","16":"The Legend","17":"Midnight Heat","18":"The Faculty","19":"The Group","21":"A Dark Story","22":"Black Dog","23":"The Beast Within","27":"Jason and the Argonauts","29":"Island of Fire","30":"First Strike","31":"The Last of the Finest","32":"Behind Enemy Lines","34":"The Taking of Pelham One Two Three","35":"Disciples of Death","37":"The Next Three Days","38":"Deacons for Defense","39":"The Mean Season","41":"Life-Size","42":"Stranger on Horseback","45":"Naked Vengeance","46":"Special Forces","48":"Apocalypse Tomorrow","50":"Stockholm Bloodbath","51":"Nowhere","52":"Dragon Blade","53":"The Ballad of Davy Crockett","54":"Cop","55":"Nightmare at Noon","56":"Jessy and Nessy","58":"Vietnamese Horror Story","61":"Wagon Master","62":"Run Man Run","63":"Medusa's Child","69":"Us or Them","72":"The Man with the Silver Gun","74":"The Nest","75":"Deadly Pursuit","77":"The Hillside Strangler","78":"Blood","79":"Skinwalkers","81":"The Son of Jesse James","82":"The Coup de Grâce","86":"Bastard Sons","89":"The Triangle","90":"The Chairman","92":"Goldilocks and the Three Bears: Death and Porridge","98":"Forgive Me Father","99":"Hostile Waters","102":"Yogi's Great Escape","103":"Blue Ice","108":"Centurion","110":"Das Boot","111":"Moby Dick","112":"Jungle Emperor Leo","113":"Branded","116":"New Fist of Fury","118":"Cage","119":"Unstoppable","120":"Robotix: The Movie","122":"Cold Pursuit","123":"Blood Money","128":"Unbroken: Path to Redemption","130":"Forever My Girl","131":"Persecuted","135":"Michael Jackson: Searching for Neverland","136":"Siren","137":"Wish Upon a Unicorn","143":"Sniper","144":"Back to Back","145":"The Outlaw Josey Wales","146":"Pride and Glory","148":"Turbulent Skies","149":"Priceless","151":"Joseph","154":"Abraham","155":"Moses","156":"Samson and Delilah","157":"Jesus","158":"The Last Templar","160":"Faith Under Fire","161":"Troubled Waters","163":"San Antonio","166":"Bait","168":"Ordeal in the Arctic","169":"The Hurt Locker","170":"The Tempest","173":"Drumline","174":"Rzhev","176":"The Sicilian Clan","177":"Nick Fury: Agent of Shield","179":"Savior","181":"Operation Golden Phoenix","182":"Little Secrets","185":"Winning","186":"Shark Lake","189":"Hitler: The Rise of Evil","190":"Runaway Train","192":"ALF's Special Christmas","195":"No Way Out","196":"The Red Beret","197":"Hunt to Kill","204":"Joshua Tree","205":"Attila","207":"A Christmas Carol","208":"Phantom Force","211":"Nick of Time","213":"Mother Teresa & Me","215":"Horror in the High Desert 3: Firewatch","216":"Bonnie & Clyde: The Musical","217":"Brian Scolaro: I Don't Know Who I Am Either","220":"You Shall Not Sleep Tonight","223":"Nightmare Radio: The Night Stalker","226":"Eine Million Minuten","228":"Hunting Games","229":"Rusty Blade","231":"God of Pain","233":"The Devil Comes at Night","234":"The Funeral","236":"When Mom Becomes a Murderer","238":"Falling Together","239":"Lassie: A New Adventure","241":"The Duel","243":"Esme My Love","244":"Skinford: The Curse","246":"Sauvages","253":"Rare Objects","255":"Helen of Troy","256":"The Bodyguard","257":"Never on Sunday","260":"High School Musical: El Desafío","261":"High School Musical: El Desafío","262":"Les Misérables","265":"Alpha and Omega: Journey to Bear Kingdom","266":"Paradise Is Burning","268":"Cuando lloran los valientes","269":"A Gunfight","274":"Así luchan los valientes","275":"Blind Justice","276":"The Curse of Bridge Hollow","278":"She Came from the Woods","280":"Freaky Friday","281":"The Assassination Bureau","284":"Last Night at Terrace Lanes","285":"The Stranger","286":"The Lost Children","287":"Zuzubalândia: O Filme","288":"Play Dead","290":"The Order","293":"The Greatest Pain","298":"Midwives","303":"The Charisma Killers","304":"O C'mon All Ye Faithful","305":"The Front Room","306":"The Ghost Trap","309":"The Way My Way","312":"I Left My Heart in Colombia","313":"A Little Family Drama","316":"A Brooklyn Love Story","319":"Alone in Venice","320":"Look Into My Eyes","321":"Lantern's Lane","324":"L'Abbé Pierre: Une vie de combats","326":"The Dark and the Wicked","327":"The Beast Within","328":"The Flats","330":"Dating Horror Stories","332":"Ennio Doris: C'è anche domani","334":"The Collective","338":"Nobody Dumps My Daughter","339":"Bite","340":"The Blare Rabbit Project","341":"777 Charlie","344":"Don't Make a Sound","345":"Who's Cheating Who?","348":"War on Terror: KL Anarki","351":"Une pointe d'amour","354":"Chico Bento e a Goiabeira Maraviosa","358":"The Legend of Doc Mays","360":"Words of War","366":"In the Summers","368":"Dawn of the Great Steppe","370":"Beyond the Chamber of Terror","372":"Blue Devils","373":"Ambrogio: The First Vampire","378":"Negligence","379":"Nymphomaniac: Vol. I","380":"The Last Days","383":"Killer Kites","384":"The Curse of Medea","385":"Til Death Do Us Part","386":"Birdeater","388":"Sight: Extended","390":"Gunfight at Rio Bravo","392":"The Old Way","393":"Oluja","394":"The Inheritance","395":"Breakfast with Tessa","396":"Becho, o la extraordinaria aparición de la Cumparsita","398":"The Legend of Saint Joseph","400":"Strange Darling","404":"Tall Tale","406":"When the Screaming Starts","408":"A Silent Scream","414":"The Great Experiment","415":"The Night of the Iguana","416":"The Whooper Returns","426":"Street Corner Justice","430":"Raging Bull","432":"Sin él","433":"Island of Lost Girls","435":"The Jungle Book: Mowgli's Story","436":"She Fought Alone","437":"Mean Girls","439":"Spontaneous Combustion","440":"Shrek the Halls","442":"The Happy Prince"}
import gzip,unicodedata
def fold(t):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',t.lower()).encode('ascii','ignore').decode())
names=collections.defaultdict(set)
for i,m in enumerate(movies):
 for t in [m['title'],alt.get(str(i)),m.get('original')]:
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
for line in gzip.open('/tmp/akas.gz'):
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
