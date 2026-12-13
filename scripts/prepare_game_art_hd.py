"""Upgrade only fighting covers using actual high-resolution LaunchBox box fronts."""
import collections
import hashlib
import io
import json
import pathlib
import re
import subprocess
import unicodedata
import urllib.parse
import xml.etree.ElementTree as ET
import zipfile
from PIL import Image, ImageOps
from prepare_game_art import request, valid_source

ROOT = pathlib.Path("portal/game-art")
ROOT.mkdir(parents=True, exist_ok=True)
MANIFEST = ROOT / "hd-manifest.json"
PLATFORMS = {"snes": ("Super Nintendo Entertainment System",), "segaMD": ("Sega Genesis", "Sega Mega Drive"), "neogeo": ("SNK Neo Geo AES", "SNK Neo Geo MVS", "SNK Neo Geo"), "gba": ("Nintendo Game Boy Advance",)}
SIZES = (480, 960, 1440)

def key(value):
    value = re.sub(r"\.(png|sfc|smc|md|gen|gba|zip)$", "", str(value or ""), flags=re.I)
    value = re.sub(r"\([^)]*\)|\[[^]]*\]", " ", value)
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    value = re.sub(r"\b(ii|iii|iv|v|vi|vii|viii|ix|x)\b", lambda m: str(["i","ii","iii","iv","v","vi","vii","viii","ix","x"].index(m[0])+1), value)
    value = re.sub(r"\band\b", "", value)
    return re.sub(r"[^a-z0-9]", "", value)

def records(archive, filename):
    with archive.open(filename) as stream:
        context = ET.iterparse(stream, events=("start","end"))
        _, root = next(context)
        for event, item in context:
            if event == "end" and item.tag in ("Game","GameImage","GameAlternateName","AlternateName"):
                yield item
                item.clear()
                root.clear()

def image(raw):
    with Image.open(io.BytesIO(raw)) as im:
        if im.width * im.height > 35_000_000:
            raise ValueError("oversize")
        return ImageOps.exif_transpose(im).convert("RGB")

def main():
    games = json.loads(request("https://cinemateca.pages.dev/api/retro", 40*1024*1024))["games"]
    # Use the site's own category classification, rather than inventing new genres.
    js = "global.window={};require('./portal/retro-categories.js');let s='';process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>console.log(JSON.stringify(JSON.parse(s).filter(g=>window.CineMATERetroCategories.categoryOf(g)==='Luchas'))));"
    games = json.loads(subprocess.check_output(["node","-e",js],input=json.dumps(games).encode()))
    grouped = collections.defaultdict(list)
    for g in games:
        if g.get("core") in PLATFORMS and valid_source(g.get("poster")):
            grouped[g["poster"]].append(g)
    raw = request("https://gamesdb.launchbox-app.com/Metadata.zip", 192*1024*1024)
    archive = zipfile.ZipFile(io.BytesIO(raw))
    member = next(n for n in archive.namelist() if n.lower().endswith("metadata.xml"))
    platforms = {p for ps in PLATFORMS.values() for p in ps}
    index = collections.defaultdict(set)
    known = {}
    for item in records(archive, member):
        if item.tag != "Game":
            continue
        platform = item.findtext("Platform","")
        dbid = item.findtext("DatabaseID","")
        name = item.findtext("Name","")
        if platform in platforms and dbid and name:
            index[(platform,key(name))].add(dbid)
            known[dbid] = platform
    for item in records(archive, member):
        if item.tag in ("GameAlternateName","AlternateName"):
            dbid = item.findtext("DatabaseID","")
            name = item.findtext("AlternateName","") or item.findtext("Name","")
            if dbid in known and name:
                index[(known[dbid],key(name))].add(dbid)
    candidates = {}
    for source, rows in grouped.items():
        core = rows[0]["core"]
        title = urllib.parse.unquote(urllib.parse.urlparse(source).path.rsplit("/",1)[-1])
        names = [title, *title.removesuffix(".png").split(" _ "), *[g.get("title","") for g in rows]]
        for name in names:
            matches = set().union(*(index.get((p,key(name)),set()) for p in PLATFORMS[core]))
            if len(matches)==1:
                candidates[source] = next(iter(matches))
                break
    images = collections.defaultdict(list)
    wanted = set(candidates.values())
    for item in records(archive, member):
        if item.tag != "GameImage":
            continue
        dbid = item.findtext("DatabaseID","")
        kind = item.findtext("Type","")
        filename = item.findtext("FileName","")
        region = item.findtext("Region","")
        if dbid in wanted and kind in ("Box - Front","Box - Front - Reconstructed") and re.fullmatch(r"[A-Za-z0-9_. -]+\.(jpg|jpeg|png|webp)", filename, re.I):
            images[dbid].append((kind,region,filename))
    try:
        manifest = json.loads(MANIFEST.read_text())
    except (OSError, ValueError):
        manifest = {}
    upgraded = 0
    for source, dbid in candidates.items():
        if source in manifest and all((ROOT / manifest[source].get(str(w),"missing")).is_file() for w in SIZES):
            continue
        try:
            original = image(request(source,12*1024*1024))
        except Exception as exc:
            print("Original unavailable",source,str(exc))
            continue
        region = "Japan" if "(Japan)" in source or "%28Japan%29" in source else "Europe" if "(Europe)" in source or "%28Europe%29" in source else "North America"
        choices = sorted(images[dbid],key=lambda x:(x[0]!="Box - Front",x[1]!=region,x[1] not in ("North America","World","United States",""),x[2]))
        for kind, reg, filename in choices[:5]:
            url = "https://images.launchbox-app.com/"+urllib.parse.quote(filename,safe="")
            try:
                hd = image(request(url,24*1024*1024))
            except Exception as exc:
                print("Unavailable",filename,str(exc))
                continue
            # No upscaling. Require genuinely better original detail in both dimensions.
            if hd.height < 1080 or hd.width < 720 or hd.width <= original.width or hd.height <= original.height:
                continue
            ident = hashlib.sha256((source+"\n"+url).encode()).hexdigest()[:24]
            entry = {"source":url,"databaseId":dbid,"width":hd.width,"height":hd.height,"oldWidth":original.width,"oldHeight":original.height}
            for w in SIZES:
                name = f"{ident}-hd{w}.webp"
                resized = hd.copy()
                resized.thumbnail((w,round(w*1.5)),Image.Resampling.LANCZOS)
                resized.save(ROOT/name,"WEBP",quality=88,method=4)
                entry[str(w)] = name
            manifest[source] = entry
            upgraded += 1
            print("HD",grouped[source][0]["title"],original.size,"->",hd.size,flush=True)
            break
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n")
    print(f"Fighting games: {len(games)}; distinct existing covers: {len(grouped)}; exact matches: {len(candidates)}; new HD: {upgraded}; total HD: {len(manifest)}")
    if not manifest:
        raise RuntimeError("No verified HD replacement; existing covers retained")

if __name__=="__main__":
    main()
