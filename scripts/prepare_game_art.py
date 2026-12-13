"""Generate small, cacheable WebP game covers from the public CineMATE catalog."""
import concurrent.futures
import hashlib
import io
import json
import pathlib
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

def main():
    data = json.loads(request("https://cinemateca.pages.dev/api/retro", 40 * 1024 * 1024))
    if not isinstance(data.get("games"), list):
        raise ValueError("Invalid public catalog")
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
