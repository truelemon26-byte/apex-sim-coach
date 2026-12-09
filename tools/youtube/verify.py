# Verifies every candidate video ID with YouTube's oEmbed endpoint and writes only the passing ones.
import json, urllib.request, urllib.parse, time
cand = json.load(open("candidates.json"))
cache = {}
def check(vid):
    if vid in cache: return cache[vid]
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}")
    try:
        r = json.loads(urllib.request.urlopen(url, timeout=15).read())
        cache[vid] = {"id": vid, "title": r["title"], "author": r["author_name"]}
    except Exception as e:
        print("FAIL", vid, e); cache[vid] = None
    return cache[vid]
out = {}
for group, m in cand.items():
    out[group] = {}
    for k, ids in m.items():
        ok = [v for v in (check(i) for i in ids) if v]
        if ok: out[group][k] = ok
out["verifiedAt"] = time.strftime("%Y-%m-%d")
json.dump(out, open("../../src/shared/programme/videos.json", "w"), indent=1, ensure_ascii=False)
print("verified", sum(1 for v in cache.values() if v), "of", len(cache))
