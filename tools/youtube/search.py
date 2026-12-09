import sys, re, json, urllib.request, urllib.parse
def search(q, n=6):
    url = "https://www.youtube.com/results?search_query=" + urllib.parse.quote(q)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en-GB"})
    html = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "ignore")
    m = re.search(r"var ytInitialData = (\{.*?\});</script>", html)
    if not m: return []
    data = json.loads(m.group(1))
    out = []
    def walk(o):
        if isinstance(o, dict):
            if "videoRenderer" in o:
                v = o["videoRenderer"]
                title = "".join(r.get("text","") for r in v.get("title",{}).get("runs",[]))
                ch = "".join(r.get("text","") for r in v.get("ownerText",{}).get("runs",[]))
                dur = v.get("lengthText",{}).get("simpleText","")
                out.append((v["videoId"], ch, dur, title))
            for x in o.values(): walk(x)
        elif isinstance(o, list):
            for x in o: walk(x)
    walk(data)
    return out[:n]
for q in sys.argv[1:]:
    print("##", q)
    for r in search(q): print("  ", *r, sep=" | ")
