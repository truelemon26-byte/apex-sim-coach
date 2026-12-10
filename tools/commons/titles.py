# preview given file titles: python3 titles.py tag "File:A" "File:B" ...
import sys, json, urllib.request, urllib.parse, re, os
from PIL import Image, ImageDraw
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check)'}
tag=sys.argv[1]; titles=sys.argv[2:]
u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',titles='|'.join(titles),prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=300,format='json'))
r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA)))
os.makedirs(f'cand/{tag}',exist_ok=True); rows=[]
for p in r['query']['pages'].values():
    ii=p['imageinfo'][0]; m=ii['extmetadata']; g=lambda k: re.sub('<[^>]+>','',m.get(k,{}).get('value','')).strip()
    i=len(rows); open(f'cand/{tag}/{i:02d}.jpg','wb').write(urllib.request.urlopen(urllib.request.Request(ii['thumburl'],headers=UA)).read())
    rows.append((i,p['title'],g('LicenseShortName'),g('Artist')[:40])); print(i,g('LicenseShortName'),'|',p['title'],'|',g('Artist')[:40])
W,H=260,260;cols=6
sh=Image.new('RGB',(cols*W,((len(rows)+cols-1)//cols)*H),'white');d=ImageDraw.Draw(sh)
for k,(i,t,l,a) in enumerate(rows):
    im=Image.open(f'cand/{tag}/{i:02d}.jpg').convert('RGB');im.thumbnail((W-6,H-20));x,y=(k%cols)*W,(k//cols)*H;sh.paste(im,(x+3,y+3));d.text((x+4,y+H-16),f'{i} {l}',fill='black')
sh.save(f'cand/{tag}/sheet.jpg')
