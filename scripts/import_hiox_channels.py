"""Import HIOX's public directory of official YouTube channel links.
No video downloads, stream extraction, proxying or HIOX player embedding."""
import concurrent.futures
import json
import pathlib
import re
import urllib.parse
import urllib.request
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "https://hiox.com.ar/tv/en-vivo/"
CATALOG = ROOT / "portal/tv-channels.json"
HTML = ROOT / "portal/tv.html"
# Names and categories from the public HIOX directory; keep existing signals verbatim.
GROUPS = [
("Argentina", "Aire", "TV Pública|Telefe|eltrece|América TV|El Nueve|Canal de la Ciudad|Net TV|El Doce (Córdoba)|Canal 10 Córdoba|Canal 7 Mendoza|El Tres (Rosario)"),
("Argentina", "Noticias", "TN|C5N|A24|LN+|Crónica TV|Canal 26|Senado TV|Diputados TV|Infobae|Argentina 12|Canal E|Radio Mitre|El Destape|Neura|Carajo"),
("Argentina", "Streaming", "Luzu TV|Olga|Blender|Gelatina|Vorterix|Urbana Play|Futurock|Bondi"),
("Argentina", "Radios", "La 100|Radio con Vos|Somos Radio AM 530|Radio Nacional AM 870"),
("Argentina", "Deportes", "DeporTV"),
("Argentina", "Fórmula 1", "Héctor Pérez Pícaro|Telemétrico"),
("Chile", "Noticias", "T13 (Chile)|24 Horas (Chile)|CHV Noticias (Chile)|Meganoticias (Chile)|CNN Chile"),
("Chile", "Aire", "Canal 13 (Chile)"),
("México", "Aire", "TV UNAM (México)"),
("Colombia", "Aire", "Canal Capital (Bogotá)"),
("México", "Noticias", "Milenio (México)|N+ (México)|Telediario (México)|Imagen Noticias (México)"),
("Colombia", "Noticias", "Noticias Caracol (Colombia)|Noticias RCN (Colombia)|NTN24"),
("Perú", "Noticias", "RPP Noticias (Perú)|Latina Noticias (Perú)|TVPerú Noticias"),
("Perú", "Radios", "Exitosa (Perú)|Radio Nacional (Perú)"),
("Uruguay", "Aire", "Canal 5 (Uruguay)"),
("Uruguay", "Noticias", "Subrayado (Uruguay)"),
("Paraguay", "Noticias", "ABC TV (Paraguay)"),
("Paraguay", "Aire", "Telefuturo (Paraguay)"),
("Ecuador", "Aire", "Ecuavisa (Ecuador)|Teleamazonas (Ecuador)"),
("Panamá", "Noticias", "TVN Noticias (Panamá)"),
("Venezuela", "Noticias", "VPItv (Venezuela)"),
("España", "Noticias", "Canal 24 horas (RTVE)"),
("Alemania", "Noticias", "DW Español"),
("Francia", "Noticias", "France 24 Español|Euronews en español"),
("Estados Unidos", "Noticias", "CNN en Español|N+ Univision|Noticias Telemundo"),
("Reino Unido", "Noticias", "Sky News"),
("Catar", "Noticias", "Al Jazeera English"),
("Alemania", "Noticias", "DW News"),
("Japón", "Noticias", "NHK World-Japan"),
("Australia", "Noticias", "ABC News (Australia)"),
("Estados Unidos", "Ciencia", "NASA"),
("Brasil", "Noticias", "CNN Brasil|Record News (Brasil)"),
]
EXISTING = {
"TV Pública":"tvpublica","El Nueve":"elnueve","TN":"tn","C5N":"c5n","A24":"a24","LN+":"lnmas","Crónica TV":"cronica","Canal 26":"canal26","Diputados TV":"diputados","Argentina 12":"argentina12","Luzu TV":"luzu","CHV Noticias (Chile)":"chv","N+ (México)":"nmas","Noticias RCN (Colombia)":"rcn","NTN24":"ntn24","Telefuturo (Paraguay)":"telefuturo","DW Español":"dw","France 24 Español":"france24","Euronews en español":"euronews","N+ Univision":"univision",
}
EXCLUDED = ["CNN Chile","Canal 13 (Chile)","TV UNAM (México)","Canal Capital (Bogotá)","Noticias Caracol (Colombia)","RPP Noticias (Perú)","Latina Noticias (Perú)","Exitosa (Perú)","Radio Nacional (Perú)","Canal 5 (Uruguay)","Subrayado (Uruguay)","Ecuavisa (Ecuador)","TVN Noticias (Panamá)","CNN en Español","Noticias Telemundo","Sky News","NASA","CNN Brasil","Record News (Brasil)"]
OTHER_LANG = {"Sky News":"Inglés","Al Jazeera English":"Inglés","DW News":"Inglés","NHK World-Japan":"Inglés","ABC News (Australia)":"Inglés","NASA":"Inglés","CNN Brasil":"Portugués","Record News (Brasil)":"Portugués"}
class Page(HTMLParser):
    def __init__(self, markup):
        super().__init__(convert_charrefs=True)
        self.anchors=[]
        self.current=None
        self.og_image=""
        self.feed(markup)
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=="a":
            self.current=[a.get("href",""),[]]
        elif tag=="meta" and a.get("property")=="og:image":
            self.og_image=a.get("content","")
    def handle_data(self, data):
        if self.current is not None:
            self.current[1].append(data)
    def handle_endtag(self, tag):
        if tag=="a" and self.current is not None:
            self.anchors.append((self.current[0]," ".join("".join(self.current[1]).split())))
            self.current=None

def get(url):
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; CineMATE directory importer)","Accept":"text/html"})
    with urllib.request.urlopen(req,timeout=18) as r:
        return Page(r.read(8_000_000).decode("utf-8",errors="replace"))

def detail_link(href):
    u=urllib.parse.urlsplit(urllib.parse.urljoin(BASE,href))
    return u.geturl() if u.scheme=="https" and u.hostname=="hiox.com.ar" and re.fullmatch(r"/tv/en-vivo/[a-z0-9-]+/?",u.path) else None

def channel_id(href):
    u=urllib.parse.urlsplit(href)
    if u.scheme!="https" or u.hostname not in {"www.youtube.com","youtube.com","m.youtube.com"}:
        return None
    m=re.fullmatch(r"/channel/(UC[A-Za-z0-9_-]{22})(?:/live)?/?",u.path)
    return m.group(1) if m else None

def norm(s):
    return " ".join(s.casefold().split())

def import_one(item):
    name,country,category,url=item
    try:
        page=get(url)
        # The detail page explicitly identifies the official YouTube channel.
        ids={channel_id(href) for href,label in page.anchors if "en youtube" in norm(label) and channel_id(href)}
        if len(ids)!=1:
            raise ValueError("official YouTube channel link not uniquely found")
        cid=ids.pop()
        slug=urllib.parse.urlsplit(url).path.rstrip("/").split("/")[-1]
        row={"id":"hiox-"+slug,"name":name,"short":name[:10],"country":country,"category":category,"channel":cid,"official":"https://www.youtube.com/channel/"+cid+"/live","directorySource":url,"language":OTHER_LANG.get(name,"Español")}
        try:
            image=get("https://www.youtube.com/channel/"+cid).og_image
            u=urllib.parse.urlsplit(image)
            if u.scheme=="https" and (u.hostname or "").endswith((".googleusercontent.com",".ggpht.com")):
                row["logo"]=image
        except Exception:
            pass
        return name,row,None
    except Exception as e:
        return name,None,str(e)

def main():
    data=json.loads(CATALOG.read_text())
    old=data["channels"]
    ids={c["id"] for c in old}
    prior_sources={c.get("directorySource") for c in old}
    roster=[(name,country,category) for country,category,names in GROUPS for name in names.split("|")]
    assert len(roster)==84 and len({r[0] for r in roster})==84
    assert set(EXISTING.values())<=ids
    index=get(BASE)
    links={norm(label):detail_link(href) for href,label in index.anchors if detail_link(href)}
    tasks=[]
    missing=[]
    for name,country,category in roster:
        if name in EXISTING or name in EXCLUDED:
            continue
        url=links.get(norm(name))
        if not url:
            missing.append(name+": detail link missing")
        elif url not in prior_sources:
            tasks.append((name,country,category,url))
    if missing:
        raise RuntimeError("; ".join(missing))
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        results=list(pool.map(import_one,tasks))
    errors=[name+": "+error for name,row,error in results if error]
    additions=[row for name,row,error in results if row and row["id"] not in ids]
    if errors:
        print("Unresolved channels:", *errors, sep="\n")
    data["channels"] = old + additions
    # Never discard any existing signal or replace its playback source.
    source=HTML.read_text()
    pattern=r'(<script id="tvCatalog" type="application/json">)([\s\S]*?)(</script>)'
    m=re.search(pattern,source)
    if not m or json.loads(m.group(2))!=old:
        raise RuntimeError("Existing JSON and embedded catalog disagree")
    new=json.dumps(data["channels"],ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    if additions:
        CATALOG.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
        HTML.write_text(source[:m.start(2)]+new+source[m.end(2):])
    print(f"Imported {len(additions)}; total {len(data['channels'])}; unresolved {len(errors)}")
    if errors and not additions:
        raise RuntimeError("No new channel could be resolved")
if __name__=="__main__":
    main()
