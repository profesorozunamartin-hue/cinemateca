"""Generate small, cacheable WebP game covers from the public CineMATE catalog."""
import concurrent.futures
import hashlib
import io
import json
import pathlib
import re
import unicodedata
import time
import urllib.parse
import urllib.request
from PIL import Image, ImageOps

ROOT = pathlib.Path("portal/game-art")
ROOT.mkdir(parents=True, exist_ok=True)
MANIFEST = ROOT / "manifest.json"
SIZES = (320, 640)
ALLOWED = {"Nintendo_-_Nintendo_Entertainment_System", "Nintendo_-_Super_Nintendo_Entertainment_System", "Sega_-_Mega_Drive_-_Genesis", "SNK_-_Neo_Geo", "Nintendo_-_Game_Boy_Advance"}
def request(url, limit, attempts=3):
    for attempt in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "CineMATE-cover-cache/1.0"})
            with urllib.request.urlopen(req, timeout=20) as response:
                data = response.read(limit + 1)
                if len(data) > limit:
                    raise ValueError("Response too large")
                return data
        except Exception:
            if attempt + 1 == attempts:
                raise
            time.sleep(1 + attempt)

def valid_source(url):
    if not isinstance(url, str):
        return False
    p = urllib.parse.urlparse(url)
    parts = p.path.split("/")
    return (p.scheme == "https" and p.netloc == "raw.githubusercontent.com"
            and len(parts) == 6 and parts[1] == "libretro-thumbnails"
            and parts[2] in ALLOWED and parts[3:5] == ["master", "Named_Boxarts"]
            and parts[-1].lower().endswith(".png") and not p.query and not p.fragment)

def prepare(url):
    key = hashlib.sha256(url.encode()).hexdigest()[:24]
    names = {str(w): f"{key}-{w}.webp" for w in SIZES}
    if all((ROOT / name).is_file() for name in names.values()):
        return url, names, 0, 0
    raw = request(url, 12 * 1024 * 1024)
    with Image.open(io.BytesIO(raw)) as opened:
        image = ImageOps.exif_transpose(opened)
        if image.width * image.height > 25_000_000:
            raise ValueError("Image too large")
        image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB")
        for w in SIZES:
            dest = ROOT / names[str(w)]
            if dest.exists():
                continue
            resized = image.copy()
            resized.thumbnail((w, round(w * 1.5)), Image.Resampling.LANCZOS)
            tmp = dest.with_suffix(".tmp")
            resized.save(tmp, format="WEBP", quality=82, method=4)
            tmp.replace(dest)
    return url, names, len(raw), sum((ROOT / name).stat().st_size for name in names.values())

# Fill gaps only with a real matching boxart scan, never synthetic art.
def title_key(s):
    s = re.sub(r"\.(png|nes|smc|sfc|md|smd|gen|bin|n64|v64|z64)$", "", str(s), flags=re.I)
    s = re.sub(r"\([^)]*\)|\[[^]]*\]", "", s).strip()
    s = re.sub(r"^(.*),\s*(The|A|An)$", r"\2 \1", s, flags=re.I)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", s)

def fill_missing(games):
    repos = {"n64":"Nintendo_-_Nintendo_64", "nes":"Nintendo_-_Nintendo_Entertainment_System",
             "snes":"Nintendo_-_Super_Nintendo_Entertainment_System", "segaMD":"Sega_-_Mega_Drive_-_Genesis"}
    manifest_path = ROOT / "fallback-manifest.json"
    try:
        manifest = json.loads(manifest_path.read_text())
        if not isinstance(manifest, dict): raise ValueError()
    except (FileNotFoundError, ValueError):
        manifest = {}
    added = 0
    for core, repo in repos.items():
        missing = [g for g in games if g.get("core") == core and not g.get("poster") and g.get("id") not in manifest]
        if not missing: continue
        try:
            tree = json.loads(request("https://api.github.com/repos/libretro-thumbnails/" + repo + "/git/trees/master?recursive=1", 20*1024*1024))
            if tree.get("truncated"): raise ValueError("Incomplete boxart tree")
            index = {}
            for item in tree.get("tree", []):
                path = item.get("path","")
                if item.get("type") != "blob" or not path.startswith("Named_Boxarts/") or not path.lower().endswith(".png"): continue
                name = pathlib.PurePosixPath(path).name
                if re.search(r"\b(beta|proto|sample|demo|hack|unlicensed)\b",name,re.I):continue
                key = title_key(name)
                if key: index.setdefault(key,[]).append(path)
            for g in missing:
                if added >= 180: break
                options = index.get(title_key(g.get("filename",""))) or index.get(title_key(g.get("title","")))
                if not options: continue
                name = str(g.get("filename",""))
                def rank(path):
                    low=path.lower()
                    regions=[r for r in ("usa","europe","japan","world","spain") if r in name.lower()]
                    return (sum(r in low for r in regions), "(world)" in low, "(usa)" in low, "(europe)" in low, -len(path))
                path = max(options,key=rank)
                url = "https://raw.githubusercontent.com/libretro-thumbnails/" + repo + "/master/" + urllib.parse.quote(path,safe="/")
                try:
                    raw = request(url,12*1024*1024,attempts=2)
                    with Image.open(io.BytesIO(raw)) as opened:
                        if opened.width*opened.height > 25_000_000:continue
                        image = ImageOps.exif_transpose(opened).convert("RGB")
                        image.thumbnail((960,1440),Image.Resampling.LANCZOS)
                        file = hashlib.sha256(url.encode()).hexdigest()[:24]+"-fallback.webp"
                        dest = ROOT / file
                        if not dest.is_file():
                            temp=dest.with_suffix(".tmp")
                            image.save(temp,format="WEBP",quality=87,method=4)
                            temp.replace(dest)
                    manifest[g["id"]]={"file":file,"source":url}
                    added += 1
                    print("Original boxart:",core,g["title"],flush=True)
                except Exception as exc:
                    print("Boxart unavailable:",g.get("title"),str(exc),flush=True)
        except Exception as exc:
            print("Boxart index unavailable:",core,str(exc),flush=True)
    if added:
        manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n")
    print("New exact-match boxarts:",added,flush=True)

def main():
    data = json.loads(request("https://cinemateca.pages.dev/api/retro", 40 * 1024 * 1024))
    if not isinstance(data.get("games"), list):
        raise ValueError("Invalid public catalog")
    fill_missing(data["games"])
    sources = sorted({g["poster"] for g in data["games"] if valid_source(g.get("poster"))})
    if not sources:
        raise ValueError("No available cover references; keep existing manifest")
    try:
        existing = json.loads(MANIFEST.read_text())
        if not isinstance(existing, dict):
            existing = {}
    except (FileNotFoundError, ValueError):
        existing = {}
    manifest = dict(existing)
    errors = 0
    original = optimized = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        jobs = {pool.submit(prepare, url): url for url in sources}
        for future in concurrent.futures.as_completed(jobs):
            try:
                url, names, old, new = future.result()
                manifest[url] = names
                original += old
                optimized += new
            except Exception as exc:
                errors += 1
                print("Cover unavailable:", jobs[future], str(exc), flush=True)
    if not manifest:
        raise RuntimeError("No cover conversion succeeded")
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n")
    print(f"Catalog: {len(data['games'])} games; {len(sources)} unique cover sources; {len(manifest)} cached; {errors} unavailable.")
    print(f"New originals: {original} bytes; both optimized sizes: {optimized} bytes.")
if __name__ == "__main__":
    main()
