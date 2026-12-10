# list files in a Commons category with licence metadata; usage: python3 cat.py "Category:X" [limit]
import sys, json, urllib.request, urllib.parse, re
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check; contact via project)'}
def api(**p):
    p.update(format='json')
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60))
def strip(s): return re.sub('<[^>]+>','',s or '').strip()
cat=sys.argv[1]; lim=int(sys.argv[2]) if len(sys.argv)>2 else 50
r=api(action='query',generator='categorymembers',gcmtitle=cat,gcmtype='file|subcat',gcmlimit=lim,prop='imageinfo',iiprop='url|size|extmetadata|mime',iiurlwidth=480)
for p in sorted(r.get('query',{}).get('pages',{}).values(),key=lambda x:x['title']):
    ii=(p.get('imageinfo') or [{}])[0]; m=ii.get('extmetadata',{})
    g=lambda k: strip(m.get(k,{}).get('value',''))
    if p['title'].startswith('Category:'): print('SUBCAT',p['title']); continue
    print(json.dumps({'t':p['title'],'lic':g('LicenseShortName'),'by':g('Artist')[:60],'w':ii.get('width'),'h':ii.get('height'),'mime':ii.get('mime')}))
