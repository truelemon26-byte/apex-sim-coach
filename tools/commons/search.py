# Commons file search with licence metadata + thumbnails + contact sheet
# usage: python3 search.py <tag> "<query>" [n]
import sys, json, urllib.request, urllib.parse, re, os, subprocess
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check)'}
def api(**p):
    p.update(format='json')
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60))
def strip(s): return re.sub('<[^>]+>','',s or '').strip()
tag,q=sys.argv[1],sys.argv[2]; n=int(sys.argv[3]) if len(sys.argv)>3 else 24
if q.startswith('Category:'):
    r=api(action='query',generator='categorymembers',gcmtitle=q,gcmtype='file',gcmlimit=n,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=300)
else:
    r=api(action='query',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=n,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=300)
os.makedirs(f'cand/{tag}',exist_ok=True)
rows=[]
for p in sorted(r.get('query',{}).get('pages',{}).values(),key=lambda x:(x.get('index',0),x['title'])):
    ii=(p.get('imageinfo') or [{}])[0]; m=ii.get('extmetadata',{})
    g=lambda k: strip(m.get(k,{}).get('value',''))
    i=len(rows); f=f'cand/{tag}/{i:02d}.jpg'
    if 'thumburl' not in ii: continue
    try:
        data=urllib.request.urlopen(urllib.request.Request(ii['thumburl'],headers=UA),timeout=60).read(); open(f,'wb').write(data)
    except Exception as e: continue
    rows.append({'i':i,'t':p['title'],'lic':g('LicenseShortName'),'by':g('Artist')[:50],'w':ii.get('width'),'h':ii.get('height')})
json.dump(rows,open(f'cand/{tag}/index.json','w'),indent=1)
for x in rows: print(x['i'],x['lic'],'|',x['t'][5:90],'|',x['by'][:30],x['w'],'x',x['h'])
from PIL import Image, ImageDraw
W,H=230,190; cols=6; rws=(len(rows)+cols-1)//cols
sheet=Image.new('RGB',(cols*W,max(1,rws)*H),'white'); d=ImageDraw.Draw(sheet)
for k,x in enumerate(rows):
    im=Image.open(f"cand/{tag}/{x['i']:02d}.jpg").convert('RGB'); im.thumbnail((W-6,H-24))
    cx,cy=(k%cols)*W,(k//cols)*H; sheet.paste(im,(cx+3,cy+3)); d.text((cx+3,cy+H-18),f"{x['i']} {x['lic']}",fill='black')
sheet.save(f'cand/{tag}/sheet.jpg',quality=85)
