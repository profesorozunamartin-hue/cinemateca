"""Fill missing game artwork with verified Libretro title screens or screenshots."""
import collections
import concurrent.futures
import hashlib
import io
import json
import pathlib
import re
import unicodedata
import urllib.parse
from PIL import Image, ImageOps
from prepare_game_art import request

ROOT=pathlib.Path("portal/game-art")
ROOT.mkdir(parents=True,exist_ok=True)
MANIFEST=ROOT/"fallback-manifest.json"
REPOS={"nes":"Nintendo_-_Nintendo_Entertainment_System","snes":"Nintendo_-_Super_Nintendo_Entertainment_System","segaMD":"Sega_-_Mega_Drive_-_Genesis","neogeo":"SNK_-_Neo_Geo","gba":"Nintendo_-_Game_Boy_Advance"}

def key(value):
    s=unicodedata.normalize("NFKD",str(value or "")).encode("ascii","ignore").decode().lower()
    s=re.sub(r"\.(png|nes|sfc|smc|md|gen|smd|zip|gba)$","",s)
    s=re.sub(r"\([^)]*\)|\[[^]]*\]"," ",s).strip()
    s=re.sub(r"\b(ii|iii|iv|v|vi|vii|viii|ix|x)\b",lambda m:str(["i","ii","iii","iv","v","vi","vii","viii","ix","x"].index(m[0])+1),s)
    s=re.sub(r"\band\b","",s)
    return re.sub(r"[^a-z0-9]","",s)

def index(repo,folder):
    base="https://api.github.com/repos/libretro-thumbnails/"+repo+"/git/trees/"
    tree=json.loads(request(base+"master",2*1024*1024))
    sha=next(x["sha"] for x in tree["tree"] if x["path"]==folder)
    tree=json.loads(request(base+sha,12*1024*1024))
    if tree.get("truncated"):
        raise ValueError("Incomplete tree")
    lookup=collections.defaultdict(list)
    for item in tree["tree"]:
        name=item["path"]
        if item["type"]!="blob" or not name.lower().endswith(".png"):
            continue
        for k in {key(name),*(key(x) for x in name.removesuffix(".png").split(" _ "))}:
            if k:
                lookup[k].append(name)
    return lookup

def prepare(task):
    game_id,urls=task
    for url in urls[:4]:
        try:
            name=hashlib.sha256(url.encode()).hexdigest()[:24]+"-fallback.webp"
            path=ROOT/name
            if not path.exists():
                raw=request(url,12*1024*1024)
                with Image.open(io.BytesIO(raw)) as im:
                    if im.width*im.height>25000000:
                        continue
                    im=ImageOps.exif_transpose(im).convert("RGB")
                    im.thumbnail((640,960),Image.Resampling.LANCZOS)
                    tmp=path.with_suffix(".tmp")
                    im.save(tmp,"WEBP",quality=88)
                    tmp.replace(path)
            return game_id,{"file":name,"source":url}
        except Exception as exc:
            print("Image unavailable",url,str(exc),flush=True)
    return game_id,None

def main():
    games=json.loads(request("https://cinemateca.pages.dev/api/retro",40*1024*1024))["games"]
    try:
        manifest=json.loads(MANIFEST.read_text())
    except (OSError,ValueError):
        manifest={}
    tasks=[]
    for core,repo in REPOS.items():
        rows=[g for g in games if g.get("core")==core and not g.get("poster") and g.get("id") and not (g["id"] in manifest and (ROOT/manifest[g["id"]]["file"]).is_file())]
        if not rows:
            continue
        indexes=[]
        for folder in ("Named_Boxarts","Named_Titles","Named_Snaps"):
            try:
                indexes.append((folder,index(repo,folder)))
            except Exception as exc:
                print(repo,folder,str(exc),flush=True)
        for g in rows:
            keys={key(g.get("title")),key(g.get("filename"))}-{""}
            urls=[]
            for folder,lookup in indexes:
                names={name for k in keys for name in lookup.get(k,[])}
                names=sorted(names,key=lambda n: (bool(re.search(r"hack|beta|prototype|demo",n,re.I)),not bool(re.search(r"\(USA\)|\(World\)",n)),n))
                for name in names[:2]:
                    urls.append("https://raw.githubusercontent.com/libretro-thumbnails/"+repo+"/master/"+folder+"/"+urllib.parse.quote(name,safe=""))
            if urls:
                tasks.append((g["id"],urls))
    # Limit new static assets to the available free Pages budget.
    budget=max(0,18800-sum(1 for p in pathlib.Path("portal").rglob("*") if p.is_file()))
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for game_id,entry in pool.map(prepare,tasks[:budget]):
            if entry:
                manifest[game_id]=entry
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n")
    print(f"Matched missing covers: {len(tasks)}; cached alternatives: {len(manifest)}; still without original art: {sum(1 for g in games if not g.get('poster') and g.get('id') not in manifest)}",flush=True)

if __name__=="__main__":
    main()
