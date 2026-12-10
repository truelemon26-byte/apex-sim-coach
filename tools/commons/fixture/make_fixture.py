# Builds the SCREENSHOT-ONLY FIXTURE Assetto Corsa content folder from real Wikimedia Commons photos.
# Car folder ids and track folder/layout ids are real Kunos ids already used by the app; skin folders are
# named fixture_* so they can never be mistaken for real Kunos skins. Every file carries a FIXTURE label.
# Usage (from this folder): python3 make_fixture.py ../../../scripts/fixtures/ac-content-FIXTURE
import json, urllib.request, urllib.parse, re, os, io, sys
from PIL import Image
UA={'User-Agent':'ApexSimCoach-credits/1.0 (asset licence check)'}
ALLOWED=re.compile(r'^(CC0|Public domain|CC BY(-SA)? \d\.\d)$')
OUT=sys.argv[1]
CARS=[ # (ac id, display name, brand, [(skin folder, commons title)])
 ('abarth500','Abarth 500 EsseEsse','Abarth',[('fixture_photo_1','File:2010 Abarth 500 esseesse front.jpg'),('fixture_photo_2','File:2013 Abarth 500 Esseesse hatchback (22998457259).jpg')]),
 ('ks_alfa_mito_qv','Alfa Romeo MiTo QV','Alfa Romeo',[('fixture_photo_1','File:Alfa Romeo MiTo Quadrifoglio Verde 2011.jpg'),('fixture_photo_2','File:Alfa Romeo ABA-955143 Mito Quadrifoglio Verde (23032710282).jpg')]),
 ('ks_abarth_595ss','Fiat-Abarth 595 SS','Abarth',[('fixture_photo_1','File:1969 Fiat Abarth 595.jpg')]),
]
TRACKS=[ # (folder, layout, name, length m, commons title)
 ('ks_brands_hatch','indy','Brands Hatch Indy',1929,'File:Brands Hatch Indy circuit from above - geograph.org.uk - 7773314.jpg'),
 ('magione',None,'Magione',2507,'File:Magione Autodrome - January 1973.jpg'),
 ('ks_vallelunga','club_circuit','Vallelunga Club',1747,'File:Driver switch Vallelunga (May 8 2010).jpg'),
 ('ks_silverstone','national','Silverstone National',2639,'File:Stands at National Pits Straight, Silverstone - geograph.org.uk - 4595907.jpg'),
]
strip=lambda s: re.sub('<[^>]+>','',s or '').strip()
creds=[]
def fetch(title, dest, w=1022):
    q=dict(action='query',titles=title,prop='imageinfo',iiprop='url|size|extmetadata',iiurlwidth=w,format='json')
    r=json.load(urllib.request.urlopen(urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(q),headers=UA)))
    p=list(r['query']['pages'].values())[0]; ii=p['imageinfo'][0]; m=ii['extmetadata']; g=lambda k: strip(m.get(k,{}).get('value',''))
    lic=g('LicenseShortName'); assert ALLOWED.match(lic), (title, lic)
    im=Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(ii['thumburl'],headers=UA)).read())).convert('RGB')
    # AC preview aspect (CM shows skin previews ~ 1022x575); centre-crop to 16:9
    W,H=im.size; th=int(W*9/16)
    if th<=H: im=im.crop((0,(H-th)//2,W,(H-th)//2+th))
    else: tw=int(H*16/9); im=im.crop(((W-tw)//2,0,(W-tw)//2+tw,H))
    im=im.resize((1022,575)); os.makedirs(os.path.dirname(dest),exist_ok=True)
    im.save(dest, quality=85) if dest.endswith('.jpg') else im.save(dest)
    creds.append(dict(file=os.path.relpath(dest,OUT),title=title[5:],source=ii['descriptionurl'],author=g('Artist') or g('Credit'),licence=lic,licenceUrl=g('LicenseUrl')))
    print(os.path.relpath(dest,OUT),'|',lic,'|',creds[-1]['author'][:40])
FX='FIXTURE — screenshot content made from a Wikimedia Commons photo; not Assetto Corsa data.'
for cid,name,brand,skins in CARS:
    root=os.path.join(OUT,'content','cars',cid); os.makedirs(os.path.join(root,'ui'),exist_ok=True); os.makedirs(os.path.join(root,'data'),exist_ok=True)
    json.dump({'name':name+' (FIXTURE)','brand':brand,'tags':['FIXTURE'],'description':FX,'author':'FIXTURE'},open(os.path.join(root,'ui','ui_car.json'),'w'),indent=1)
    open(os.path.join(root,'data','FIXTURE.txt'),'w').write(FX+'\n')
    for sk,t in skins:
        fetch(t, os.path.join(root,'skins',sk,'preview.jpg'))
        json.dump({'skinname':sk.replace('_',' ')+' (FIXTURE)','drivername':'','country':'','team':'','number':0},open(os.path.join(root,'skins',sk,'ui_skin.json'),'w'))
for folder,layout,name,length,t in TRACKS:
    ui=os.path.join(OUT,'content','tracks',folder,'ui',*( [layout] if layout else []))
    os.makedirs(ui,exist_ok=True)
    json.dump({'name':name+' (FIXTURE)','length':f'{length}m','description':FX,'tags':['FIXTURE'],'author':'FIXTURE'},open(os.path.join(ui,'ui_track.json'),'w'),indent=1)
    fetch(t, os.path.join(ui,'preview.png'))
json.dump({'_FIXTURE':FX,'photos':creds},open(os.path.join(OUT,'CREDITS.FIXTURE.json'),'w'),indent=1,ensure_ascii=False)
with open(os.path.join(OUT,'README.FIXTURE.txt'),'w') as f:
    f.write('FIXTURE Assetto Corsa content folder for screenshots only. Pictures are Wikimedia Commons photos, not AC previews.\n\n')
    for c in creds: f.write(f"{c['file']}: \"{c['title']}\" by {c['author']} — {c['licence']} ({c['licenceUrl']}) — {c['source']}\n")
