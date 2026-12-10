import json, urllib.request, urllib.parse, re, os, io, sys
from PIL import Image
exec(open('picks.py').read())
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check)'}
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
def title_of(tag,i):
    return [x for x in json.load(open(f'cand/{tag}/index.json')) if x['i']==i][0]['t'] if os.path.exists(f'cand/{tag}/index.json') else None
SUITS=["File:Alain Prost's Racing Suit.jpg","File:Driver Jumpsuits Display at Formula 1 Exhibition, London 01.jpg","File:Driver Jumpsuits Display at Formula 1 Exhibition, London 03.jpg","File:Emili Alzamora racing suits.JPG","File:Joan Pares Boilersuit 60s.jpg","File:Jordan overall.jpg","File:Nick Heidfeld race suit.jpg","File:Paul Tracy race suit - 001 - Flickr - Tabercil.jpg","File:Racing Overalls (49640474216).jpg","File:Racing suit.jpg","File:Racing suit of Yuji Tachikawa in 2005 SUPER GT.jpg","File:Racing suits used in \"ALIVEHOON\".jpg"]
ALLOWED=re.compile(r'^(CC0|Public domain|CC BY(-SA)? \d\.\d)$')
creds=[]
def strip(s): return re.sub('<[^>]+>','',s or '').strip()
for pid,tag,i,cat,note in PICKS:
    t=SUITS[i] if tag=='suits' else title_of(tag,i)
    q=dict(action='query',titles=t,prop='imageinfo|categories|revisions',rvprop='content',rvslots='main',cllimit=50,iiprop='url|size|extmetadata',iiurlwidth=900,format='json')
    r=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(q),headers=UA)))
    p=list(r['query']['pages'].values())[0]; ii=p['imageinfo'][0]; m=ii['extmetadata']; g=lambda k: strip(m.get(k,{}).get('value',''))
    wt=p['revisions'][0]['slots']['main']['*']
    lic=g('LicenseShortName'); cats=[c['title'] for c in p.get('categories',[])]
    flags=[]
    if not ALLOWED.match(lic): flags.append('LICENCE?')
    if re.search(r'\b(NC|ND|noncommercial|no derivatives)\b',lic+wt,re.I): flags.append('NC/ND')
    if re.search(r'(press|agency|getty|reuters|associated press|afp)',g('Artist')+g('Credit'),re.I): flags.append('PRESS?')
    if re.search(r'\{\{(copyvio|delete|speedy|no permission|no source)',wt,re.I): flags.append('DELETION?')
    lictpl=re.findall(r'\{\{\s*((?:self\|)?(?:cc-[^}|]+|PD[^}|]*|CC0|cc-zero|GFDL[^}|]*|flickrreview[^}]*|LicenseReview[^}]*))',wt,re.I)
    data=urllib.request.urlopen(urllib.request.Request(ii['thumburl'],headers=UA)).read()
    im=Image.open(io.BytesIO(data)); 
    if im.mode in ('RGBA','LA','P'):
        bg=Image.new('RGB',im.size,(12,14,20)); im=im.convert('RGBA'); bg.paste(im,mask=im.split()[3]); im=bg
    im=im.convert('RGB'); im.thumbnail((900,900)); fn=f'{pid}.jpg'; im.save(f'{OUT}/{fn}',quality=82,optimize=True,progressive=True)
    c=dict(id=pid,file=fn,category=cat,use=note,title=t[5:],source=ii['descriptionurl'],author=g('Artist') or g('Credit'),credit=g('Credit'),licence=lic,licenceUrl=g('LicenseUrl'),
           licenceTemplates=lictpl[:4],width=ii['width'],height=ii['height'],verified='2026-12-10 via Commons API extmetadata + page wikitext',flags=flags)
    creds.append(c); print(pid,'|',lic,'|',c['author'][:40],'|',c['credit'][:50],'|',flags,lictpl[:3])
json.dump(creds,open(f'{OUT}/credits.json','w'),indent=1,ensure_ascii=False)
