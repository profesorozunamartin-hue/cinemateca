"""Check public YouTube live metadata; never download or relay streams."""
import concurrent.futures, datetime, json, pathlib, re, subprocess
ROOT = pathlib.Path(__file__).resolve().parents[1]
catalog = json.loads((ROOT / "portal/tv-channels.json").read_text())["channels"]
target = ROOT / "portal/tv-live.json"
audit = ROOT / "tv-audit.json"
old = json.loads(target.read_text()).get("channels", {})
now = datetime.datetime.now(datetime.timezone.utc)
def check(c):
    cid, vid = c.get("channel",""), c.get("video","")
    row = {"id":c["id"], "name":c["name"]}
    def result(status, detail="", video=None):
        return dict(row,status=status,detail=detail), video
    if re.fullmatch(r"[A-Za-z0-9_-]{11}",vid):
        url="https://www.youtube.com/watch?v="+vid
    elif re.fullmatch(r"UC[A-Za-z0-9_-]{22}",cid):
        url="https://www.youtube.com/channel/"+cid+"/live"
    else:
        return result("unknown","No YouTube identifier")
    try:
        p=subprocess.run(["yt-dlp","--skip-download","--no-playlist","--no-warnings","--ignore-no-formats-error","--dump-single-json",url],capture_output=True,text=True,timeout=35)
        if p.returncode:
            err=p.stderr.strip()[-600:]
            low=err.lower()
            if any(x in low for x in ("not currently live","not live","no live stream","not currently streaming")):
                return result("offline",err)
            if any(x in low for x in ("embedding disabled","not available for playback on other websites","embedding is disabled")):
                return result("embedding_disabled",err)
            return result("unknown",err)
        meta=json.loads(p.stdout)
        mid=meta.get("id","")
        if (cid and meta.get("channel_id")!=cid) or not re.fullmatch(r"[A-Za-z0-9_-]{11}",mid):
            return result("unknown","Identifier mismatch")
        if meta.get("playable_in_embed") is False:
            return result("embedding_disabled","Publisher disallows embedding")
        if meta.get("live_status")!="is_live":
            return result("offline","Live status: "+str(meta.get("live_status")))
        return result("live_metadata","Actual browser playback not verified",{"video":mid,"checkedAt":now.isoformat()})
    except (ValueError,OSError,subprocess.TimeoutExpired) as e:
        return result("unknown",str(e))
def check_with_fallback(c):
    row, video = check(c)
    if c["id"] != "hiox-gelatina" or video or row["status"] == "embedding_disabled":
        return row, video
    # The streams tab may expose a current broadcast even if /live cannot resolve it.
    candidates = []
    try:
        p = subprocess.run(["yt-dlp", "--skip-download", "--flat-playlist",
                            "--playlist-end", "5", "--dump-single-json",
                            "https://www.youtube.com/channel/" + c["channel"] + "/streams"],
                           capture_output=True, text=True, timeout=35)
        if not p.returncode:
            for entry in json.loads(p.stdout).get("entries", []):
                if not entry or entry.get("live_status") in ("was_live", "not_live", "is_upcoming", "post_live"):
                    continue
                vid = entry.get("id", "")
                if re.fullmatch(r"[A-Za-z0-9_-]{11}", vid) and vid not in candidates:
                    candidates.append(vid)
    except (ValueError, OSError, subprocess.TimeoutExpired):
        pass
    # Each candidate is independently checked for live status and the same channel ID.
    for vid in candidates[:3]:
        alternative, verified = check(dict(c, video=vid))
        if verified or alternative["status"] == "embedding_disabled":
            return alternative, verified
    return row, video
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    results=list(pool.map(check_with_fallback,catalog))
verified={r["id"]:v for r,v in results if v}
status={r["id"]:r["status"] for r,v in results}
for key,value in old.items():
    if key in verified or status.get(key)!="unknown":
        continue
    try:
        age=(now-datetime.datetime.fromisoformat(value["checkedAt"].replace("Z","+00:00"))).total_seconds()
        if 0<=age<5400:
            verified[key]=value
    except (ValueError,KeyError,TypeError):
        pass
target.write_text(json.dumps({"channels":verified},ensure_ascii=False,indent=2)+"\n")
audit.write_text(json.dumps({"checkedAt":now.isoformat(),"channels":[r for r,v in results]},ensure_ascii=False,indent=2)+"\n")
for r,v in results:
    print(r["status"],r["name"],r["detail"])
print(f"Verified live metadata: {len(verified)} / {len(catalog)}")
