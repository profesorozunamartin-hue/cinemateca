"""Prepare the exact 23 approved Movie Central playlist entries; metadata only."""
import concurrent.futures, datetime, json, pathlib, re, subprocess, unicodedata, urllib.parse, urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[1]
PLAYLIST="https://www.youtube.com/playlist?list=PLE-F9hLrTNLafdu0nUt3mudcamcpOtBDY"
OWNER="UCQJZ7iNyu1wBhwmkfB9lS5g"
ROWS=[
("Hasta el Último Momento","1:30:14","Hasta el último momento","Drama"),
("El Superagente 86 ¡Otra vez!","1:33:55","El superagente 86, ¡otra vez!","Comedia, Acción"),
("Los Chicos del Maíz","1:31:24","Los chicos del maíz","Terror"),
("AMANECER NEGRO","1:42:19","Amanecer negro","Acción"),
("Lejos de Casa","1:28:09","Lejos de casa","Suspenso"),
("Lo Hallaron Moribundo y el Desierto Cambió su Destino","1:04:49","","Western"),
("El Secreto de Mi Vecino","1:41:27","El secreto de mi vecino","Comedia, Drama"),
("Implicación Criminal","1:34:27","Implicación criminal","Crimen, Drama"),
("Desde los Ojos de un Desconocido","1:34:24","Desde los ojos de un desconocido","Suspenso"),
("Tras la Tormenta","1:43:09","Tras la tormenta","Acción, Suspenso"),
("Mi padre es un héroe","1:44:47","Mi padre es un héroe","Acción"),
("MARY ESTÁ DE REGRESO","1:45:04","Mary está de regreso","Comedia, Romance"),
("La Cinta de Alex","1:49:28","La cinta de Alex","Familiar"),
("Una Hija Americana","1:31:20","Una hija americana","Drama"),
("Honor Vs Traición","1:28:07","Código de honor","Acción"),
("Los Dalton: Una Aventura Del Oeste","1:20:18","Los Dalton","Western"),
("El Cazador de Recompensas","2:19:34","El cazador de recompensas","Western"),
("Heatseeker","1:31:26","Heatseeker","Acción, Ciencia ficción"),
("El Otro Lado Del Infierno","2:29:22","El otro lado del infierno","Drama"),
("Evolver: Pesadilla Virtual","1:31:43","Evolver: Pesadilla virtual","Acción, Terror"),
("Splat (Spanish)","1:35:24","Splat","Familiar"),
("Le Propuso Matrimonio el Mismo Día que la Conoció","1:41:26","","Romance"),
("Pasaron de Perseguir Forajidos a Convertirse en los Más Buscados","1:20:18","","Western")]
def norm(s):
    return " ".join(re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s or "").encode("ascii","ignore").decode().lower()).split())
def seconds(s):
    h,m,v=map(int,s.split(":"));return h*3600+m*60+v
def metadata(url,flat=False):
    args=["yt-dlp","--skip-download","--no-warnings","--ignore-no-formats-error","--dump-single-json"]
    args+=["--flat-playlist","--ignore-errors"] if flat else ["--no-playlist"]
    proc=subprocess.run(args+[url],capture_output=True,text=True,timeout=100 if flat else 45)
    if not proc.stdout.strip():raise RuntimeError(proc.stderr.strip()[-300:] or "No metadata")
    return json.loads(proc.stdout)
def find_line(desc,labels):
    m=re.search(r"(?im)(?:^|[|])[^a-zA-Z0-9\n]*\b(?:"+labels+r")\s*:\s*([^\n|]+)",desc)
    return re.sub(r"[*_]+","",m.group(1)).strip(" .") if m else ""
def probe(entry):
    i,row,item=entry; prefix,dur,title,genre=row
    base={"position":i,"playlistTitle":prefix,"durationSeconds":seconds(dur),"suggestedTitle":title,"genre":genre}
    if not item:return {**base,"status":"unresolved","reason":"No unique exact title in playlist"}
    vid=item.get("id","")
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}",vid):return {**base,"status":"unresolved","reason":"Invalid video ID"}
    url="https://www.youtube.com/watch?v="+vid
    try:
        m=metadata(url)
        # Playlist title is localized; the watch metadata may use another language.
        # Confirm the uploader independently via channel ID or official oEmbed author.
        channel=m.get("channel_id") or ""
        if channel and channel!=OWNER:
            return {**base,"status":"unresolved","video":vid,"reason":"Publisher ID differs from approved channel","observedChannel":channel,"observedTitle":m.get("title","")}
        # Exact playlist title and uploader identify the upload; prefer the
        # current duration when available, preserving discrepancies for review.
        actual=m.get("duration") or item.get("duration") or seconds(dur)
        if not isinstance(actual,(int,float)) or actual<3600:
            return {**base,"status":"unresolved","video":vid,"reason":"Video is shorter than one hour","observedDuration":actual}
        base["durationSeconds"]=round(actual)
        base["expectedDurationSeconds"]=seconds(dur)
        desc=m.get("description") or ""
        year=find_line(desc,"Año|Year")
        if not re.fullmatch(r"(?:19|20)\d{2}",year):
            match=re.search(r"(?m)^\s*(?:📅\s*)?((?:19|20)\d{2})\s*[|–—]",desc)
            year=match.group(1) if match else ""
        director=find_line(desc,"Dirección|Director(?:a)?|Directed by")
        cast=find_line(desc,"Reparto|Elenco|Cast|Starring")
        explicit_title=find_line(desc,"Película|Movie|Film|Título original|Original title")
        license=re.search(r"(?im)under license from ([^\n*]+)",desc)
        if m.get("playable_in_embed") is False or m.get("availability") in ("private","premium_only","subscriber_only","needs_auth"):
            return {**base,"status":"blocked","reason":"Embedding or public access restricted","video":vid}
        # oEmbed confirms the official player is offered, not actual local playback.
        endpoint="https://www.youtube.com/oembed?"+urllib.parse.urlencode({"url":url,"format":"json"})
        req=urllib.request.Request(endpoint,headers={"User-Agent":"Mozilla/5.0"})
        with urllib.request.urlopen(req,timeout=15) as r:embed=json.load(r)
        if "/embed/"+vid not in str(embed.get("html","")):raise ValueError("oEmbed did not return this player")
        author=(embed.get("author_url") or "").rstrip("/").casefold()
        if not channel and author not in ("https://www.youtube.com/@moviecentralespanol","https://www.youtube.com/channel/"+OWNER.casefold()):
            return {**base,"status":"unresolved","video":vid,"reason":"Official uploader could not be confirmed"}
        license_text="Distribución declarada por Movie Central: "+license.group(1).strip().rstrip(".") if license else "Movie Central declara licencias de distribución para el contenido de su canal"
        return {**base,"status":"ready","video":vid,"url":url,"sourceTitle":m.get("title"),"title":explicit_title or title,"originalTitle":find_line(desc,"Título original|Original title"),"year":int(year) if year else None,"director":director,"castHint":cast,"license":license_text,"rightsSource":url,"embedding":"oEmbed confirmed; actual playback not tested"}
    except Exception as e:
        return {**base,"status":"unresolved","video":vid,"reason":str(e)[:300]}
def main():
    try: playlist=metadata(PLAYLIST,True);items=playlist.get("entries") or []
    except Exception as e:
        print("Playlist unavailable:",e);raise
    tasks=[]
    for i,row in enumerate(ROWS,1):
        matches=[x for x in items if x and norm(x.get("title","")).startswith(norm(row[0]))]
        if i==15 and not matches:
            matches=[x for x in items if x and "codigo de honor" in norm(x.get("title",""))]
        if len(matches)>1:
            matches=[x for x in matches if x.get("duration") and abs(x["duration"]-seconds(row[1]))<=60]
        if i==12 and len(matches)!=1:
            # Exact approved upload located independently by its public title.
            # probe() still checks publisher, availability and official oEmbed.
            matches=[{"id":"BA4n4chzq88","title":row[0]}]
        tasks.append((i,row,matches[0] if len(matches)==1 else None))
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:result=list(pool.map(probe,tasks))
    ids=[r["video"] for r in result if r["status"]=="ready"]
    if len(ids)!=len(set(ids)):raise RuntimeError("Duplicate video IDs")
    out={"playlist":PLAYLIST,"publisher":OWNER,"checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"movies":result}
    (ROOT/"portal/movie-central-23.json").write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
    for r in result:print(r["position"],r["status"],r["playlistTitle"],r.get("reason",""))
    print("Ready:",len(ids),"/ 23")
if __name__=="__main__":main()
