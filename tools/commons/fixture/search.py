import json, urllib.request, urllib.parse, re, sys
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check)'}
ALLOWED=re.compile(r'^(CC0|Public domain|CC BY(-SA)? \d\.\d)$')
def s(q, n=12):
    p=dict(action='query',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=n,prop='imageinfo',iiprop='url|size|extmetadata',format='json')
    r=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p),headers=UA)))
    for pg in sorted(r.get('query',{}).get('pages',{}).values(), key=lambda x:x['index']):
        ii=pg['imageinfo'][0]; m=ii['extmetadata']; lic=m.get('LicenseShortName',{}).get('value','')
        if not ALLOWED.match(lic) or ii['width']<1000 or ii['width']<ii['height']: continue
        print(f"  {pg['title']} | {lic} | {ii['width']}x{ii['height']} | {re.sub('<[^>]+>','',m.get('Artist',{}).get('value',''))[:30]}")
for q in sys.argv[1:]:
    print('##',q); s(q)
