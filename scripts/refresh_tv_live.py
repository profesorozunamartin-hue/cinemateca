"""Refresh live video IDs using public YouTube metadata, not stream downloads."""
import concurrent.futures, datetime, json, pathlib, re, subprocess
ROOT = pathlib.Path(__file__).resolve().parents[1]
catalog = json.loads((ROOT / "portal/tv-channels.json").read_text())["channels"]
target = ROOT / "portal/tv-live.json"
old = json.loads(target.read_text()).get("channels", {})
now = datetime.datetime.now(datetime.timezone.utc)
def check(channel):
    cid = channel.get("channel", "")
    if not re.fullmatch(r"UC[A-Za-z0-9_-]{22}", cid):
        return channel["id"], None
    try:
        p = subprocess.run(["yt-dlp", "--skip-download", "--no-playlist", "--no-warnings",
                            "--ignore-no-formats-error", "--dump-single-json",
                            "https://www.youtube.com/channel/" + cid + "/live"],
                           capture_output=True, text=True, timeout=35)
        if p.returncode:
            return channel["id"], None
        meta = json.loads(p.stdout)
        vid = meta.get("id", "")
        if meta.get("channel_id") != cid or not re.fullmatch(r"[A-Za-z0-9_-]{11}", vid):
            return channel["id"], None
        if meta.get("live_status") != "is_live" or meta.get("playable_in_embed") is False:
            return channel["id"], None
        return channel["id"], {"video": vid, "checkedAt": now.isoformat()}
    except (ValueError, OSError, subprocess.TimeoutExpired):
        return channel["id"], None
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    results = dict(pool.map(check, catalog))
verified = {k:v for k,v in results.items() if v}
# Preserve recent previously verified metadata during temporary lookup failures.
for key, value in old.items():
    if key in verified or key not in results:
        continue
    try:
        age = (now - datetime.datetime.fromisoformat(value["checkedAt"].replace("Z","+00:00"))).total_seconds()
        if 0 <= age < 5400:
            verified[key] = value
    except (ValueError, KeyError, TypeError):
        pass
target.write_text(json.dumps({"channels": verified}, ensure_ascii=False, indent=2)+"\n")
print(f"Verified live video IDs: {len(verified)} / {len(catalog)}")
