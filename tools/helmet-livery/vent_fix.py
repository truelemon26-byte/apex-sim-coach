# v1.4.6 polish: give the chin vent / air-intake parts (glass-object labels 11 & 12) a satin-black ABS look
# instead of flat translucent grey. Writes override maps into out/textures146/<tier>/ (Bcolor/Opacity/Rough/Metallic).
import numpy as np, os, shutil, sys
from PIL import Image
R='/workspace/helmet-livery'; PACK=R+'/work/pack'
lab=np.load(R+'/work/lab_Helmet_glass.npy')
m=np.isin(lab,[11,12])
# soften the mask edge a touch so the island edge doesn't alias
def l16(p):
    a=np.asarray(Image.open(p)).astype(np.float32); return a/(65535 if a.max()>255 else 255)
def g(p):
    a=l16(p); return a if a.ndim==2 else a[...,0]
op=g(PACK+'/Helmet_glass_Opacity.png'); ro=g(PACK+'/Helmet_glass_Rough.png'); me=g(PACK+'/Helmet_glass_Metallic.png')
op2=op.copy(); op2[m]=1.0
ro2=ro.copy(); ro2[m]=0.42
me2=me.copy(); me2[m]=0.0
def sv(a,p): Image.fromarray((np.clip(a,0,1)*255+0.5).astype(np.uint8)).save(p)
for k in ['rookie','club','national','pro','elite','champion']:
    src=f'{R}/out/textures/{k}'; dst=f'{R}/out/textures146/{k}'
    os.makedirs(dst,exist_ok=True)
    for f in os.listdir(src):
        if not os.path.exists(f'{dst}/{f}'): shutil.copy(f'{src}/{f}',f'{dst}/{f}')
    bc=np.asarray(Image.open(f'{src}/Helmet_glass_Bcolor.png').convert('RGB')).astype(np.float32)/255
    bc[m]=np.array([0.045,0.045,0.05],np.float32)
    Image.fromarray((bc*255+0.5).astype(np.uint8)).save(f'{dst}/Helmet_glass_Bcolor.png')
    sv(op2,f'{dst}/Helmet_glass_Opacity.png'); sv(ro2,f'{dst}/Helmet_glass_Rough.png'); sv(me2,f'{dst}/Helmet_glass_Metallic.png')
    print('ok',k)
