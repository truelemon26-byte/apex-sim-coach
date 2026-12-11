# Per-model recolour mask: R = main, G = panel, B = accent weight, restricted to the suit/gloves/boots UV islands.
# The app's shader does rgb' = mix(rgb, colour * lum(rgb)/ref[slot][ch], weight) in linear light; refs are written to JSON.
import numpy as np, json, sys
from PIL import Image, ImageFilter
def srgb2lin(c): return np.where(c<=0.04045, c/12.92, ((c+0.055)/1.055)**2.4)
def lin2srgb(c): c=np.clip(c,0,1); return np.where(c<=0.0031308, c*12.92, 1.055*c**(1/2.4)-0.055)
def ss(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
K=sys.argv[1]
base=np.asarray(Image.open(f'tex_{K}/base.png').convert('RGB')).astype(np.float32)/255
hsv=np.asarray(Image.open(f'tex_{K}/base.png').convert('HSV')).astype(np.float32)/255
H=hsv[...,0]*360; Sat=hsv[...,1]; V=hsv[...,2]
M={s:np.asarray(Image.open(f'mask_{K}_{s}.png').filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)/255 for s in ['suit','gloves','boots']}
neutral=1-ss(0.14,0.26,Sat)
C=dict(
  blue_l=ss(170,190,H)*(1-ss(250,268,H))*ss(0.15,0.28,Sat)*ss(0.52,0.66,V),
  blue_d=ss(170,190,H)*(1-ss(250,268,H))*ss(0.15,0.28,Sat)*(1-ss(0.52,0.66,V))*ss(0.08,0.16,V),
  yellow=ss(25,38,H)*(1-ss(72,88,H))*ss(0.2,0.35,Sat)*ss(0.25,0.4,V),
  bright=neutral*ss(0.40,0.55,V), dark=neutral*(1-ss(0.25,0.38,V)),
  red=np.maximum(1-ss(14,24,H), ss(330,342,H))*ss(0.3,0.45,Sat)*ss(0.15,0.25,V))
RULES={'renault':{'suit':('blue_l','blue_d','yellow'),'gloves':('bright','blue_d',None),'boots':('blue_l','blue_d',None)},
       'white':{'suit':('bright','dark','red'),'gloves':('dark','red',None),'boots':('dark','red',None)}}[K]
mask=np.zeros(base.shape,np.float32)
for s,(a,b,c) in RULES.items():
    for ch,cl in enumerate((a,b,c)):
        if cl: mask[...,ch]+=M[s]*C[cl]
mask=np.clip(mask,0,1)
Image.fromarray((mask*255).astype(np.uint8)).resize((1024,1024),Image.LANCZOS).save(f'recolour_{K}.png')
lin=srgb2lin(base); lum=lin@np.array([0.2126,0.7152,0.0722],np.float32)
refs={}
for s in M:
    refs[s]=[]
    for ch in range(3):
        sel=(mask[...,ch]>0.8)&(M[s]>0.5)
        refs[s].append(round(float(np.median(lum[sel])),5) if sel.sum()>200 else 0.5)
json.dump(refs,open(f'recolour_{K}.json','w')); print(K,refs)
def hexlin(h): h=h.lstrip('#'); return srgb2lin(np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],np.float32))
def recolour(kit, out):
    res=lin.copy(); K2=json.load(open('kits.json'))
    for s,item in kit.items():
        cols=K2.get(item)
        if not cols: continue
        for ch,hx in enumerate(cols):
            if hx is None: continue
            w=(mask[...,ch]*M[s])[...,None]
            tgt=hexlin(hx)[None,None,:]*np.clip(lum/max(refs[s][ch],1e-4),0,1.8)[...,None]
            res=res*(1-w)+np.clip(tgt,0,1)*w
    Image.fromarray((lin2srgb(res)*255).astype(np.uint8)).save(out)
for name,kit in json.loads(sys.argv[2]).items() if len(sys.argv)>2 else []:
    recolour(kit, f'kit_{K}_{name}.png')
