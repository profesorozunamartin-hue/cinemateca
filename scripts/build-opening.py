#!/usr/bin/env python3
"""Create a small public-only startup artwork bank for the static Pages site."""
import hashlib
import io
import json
import pathlib
import random
import re
import urllib.parse
import urllib.request
from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "portal" / "opening"
CATALOG = "https://cinemateca.pages.dev/api/catalog"
FALLBACK = "https://script.google.com/macros/s/AKfycbye3RClZwkkR3k7QL3CU2Ivhhn_DGhixQmlWnVYExT2BSjaO_3UVVOEtOWdS0VPEkQ/exec"

def get(url, limit):
    req = urllib.request.Request(url, headers={"User-Agent":"CineMATE-Opening/1.0"})
    with urllib.request.urlopen(req, timeout=25) as response:
        raw = response.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("Response too large")
    return raw

def catalog():
    for url in (CATALOG, FALLBACK):
        try:
            data = json.loads(get(url, 8_000_000))
            if isinstance(data.get("movies"), list):
                return data["movies"]
        except Exception as exc:
            print("Catalog endpoint unavailable:", type(exc).__name__)
    raise RuntimeError("No verified public catalog available")

def tmdb_image(m):
    for field in ("backdrop", "poster"):
        url = m.get(field) or ""
        if isinstance(url,str) and re.fullmatch(r"https://image\.tmdb\.org/t/p/(?:w1280|w780|original|w500)/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)",url,re.I):
            return url, field == "backdrop"
    return "", False

def main():
    movies = catalog()
    OUT.mkdir(parents=True,exist_ok=True)
    eligible = []
    seen = set()
    for m in movies:
        if not isinstance(m,dict) or not m.get("id") or not m.get("title"):
            continue
        art, wide = tmdb_image(m)
        if not art or str(m["id"]) in seen:
            continue
        seen.add(str(m["id"]))
        eligible.append((m, art, wide))
    # Stable bank, panoramic pictures first; no unpublished metadata or playback URLs.
    eligible.sort(key=lambda item:(not item[2],hashlib.sha256(str(item[0]["id"]).encode()).hexdigest()))
    bank = []
    for m, url, wide in eligible:
        if len(bank) >= 20:
            break
        name = hashlib.sha256(url.encode()).hexdigest()[:24] + ".webp"
        target = OUT / name
        try:
            if not target.exists():
                source = ImageOps.exif_transpose(Image.open(io.BytesIO(get(url,12_000_000)))).convert("RGB")
                source.thumbnail((1280,950),Image.Resampling.LANCZOS)
                tmp = target.with_suffix(".tmp")
                source.save(tmp,format="WEBP",quality=79,method=4)
                tmp.replace(target)
            if not target.stat().st_size:
                continue
        except Exception as exc:
            print("Skipped unavailable artwork:", type(exc).__name__)
            continue
        entry = {k:str(m.get(k) or "") for k in ("id","title","year","genre","director","synopsis")}
        entry.update({"duration":int(m.get("duration") or 0),"art":"/opening/"+name,"source":url,"wide":wide})
        bank.append(entry)
    if not bank and eligible:
        raise RuntimeError("No artwork downloaded; preserving previous snapshot")
    # Replace manifest only after complete successful generation.
    payload = json.dumps(bank,ensure_ascii=True,separators=(",",":")).replace("<","\\u003c")
    script = "window.CM_OPENING="+payload+";\n"
    manifest=ROOT/"portal"/"opening.js"
    manifest.write_text(script,encoding="utf-8")
    keep={pathlib.PurePosixPath(m["art"]).name for m in bank}
    for f in OUT.glob("*.webp"):
        if f.name not in keep:
            f.unlink()
    print("Public opening artworks:",len(bank))

if __name__ == "__main__":
    main()
