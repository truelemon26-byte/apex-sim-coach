# Prepare per-livery glTF textures (webp) from the livery source maps. Mirrors scene2.py's material logic.
import numpy as np, os, json, sys
from PIL import Image
R='/workspace/helmet-livery'; PACK=R+'/work/pack'; OUT=R+'/glb/tex'
KEYS=['rookie','club','national','pro','elite','champion']
def pick(k,part,kind):
    p=f'{R}/out/textures146/{k}/Helmet_{part}_{kind}.png'
    return p if os.path.exists(p) else f'{PACK}/Helmet_{part}_{kind}.png'
def has(k,part,kind): return os.path.exists(pick(k,part,kind))
def g(p,S):
    im=Image.open(p)
    a=np.asarray(im).astype(np.float32)
    a=a/(65535 if im.mode.startswith('I;16') else 255)
    if a.ndim==3: a=a[...,0]
    if a.shape[0]!=S: a=np.asarray(Image.fromarray((a*65535).astype(np.uint16) if False else (a*255).astype(np.uint8)).resize((S,S),Image.LANCZOS)).astype(np.float32)/255
    return a
def rgb(p,S):
    im=Image.open(p).convert('RGB')
    if im.size[0]!=S: im=im.resize((S,S),Image.LANCZOS)
    return np.asarray(im).astype(np.float32)/255
def sv(a,path,q=88,lossless=False):
    a=(np.clip(a,0,1)*255+0.5).astype(np.uint8)
    im=Image.fromarray(a)
    im.save(path,'WEBP',quality=q,method=6,lossless=lossless)
def run(k, S_MAIN=4096, S_COMP=2048, S_GLASS=2048, S_IN=1024, S_NORM=2048):
    d=f'{OUT}/{k}'; os.makedirs(d,exist_ok=True)
    rj=json.load(open(f'{R}/out/textures/{k}/render.json')); tint=np.array(rj['visor_tint'],np.float32); vr=0.07
    for part,S in (('main',S_MAIN),('Component',S_COMP)):
        bc=rgb(pick(k,part,'Bcolor'),S); op=g(pick(k,part,'Opacity'),S)
        sv(np.dstack([bc,op[...,None]]),f'{d}/{part}_base.webp',q=88)
        ro=g(pick(k,part,'Rough'),S); me=g(pick(k,part,'Metallic'),S)
        sv(np.dstack([np.ones_like(ro),ro,me]),f'{d}/{part}_orm.webp',q=88)
        if has(k,part,'Coat'): sv(g(pick(k,part,'Coat'),S)[...,None].repeat(3,2),f'{d}/{part}_coat.webp',q=85)
        if has(k,part,'Norm'): sv(rgb(pick(k,part,'Norm'),S_NORM),f'{d}/{part}_norm.webp',q=82)
    # glass: visor mask drives transmission, tint, roughness, metallic
    S=S_GLASS; part='glass'
    bc=rgb(pick(k,part,'Bcolor'),S); m=g(pick(k,part,'VisorMask'),S)
    col=bc*(1-m[...,None])+tint[None,None,:]*m[...,None]
    op=g(pick(k,part,'Opacity'),S); a=op*(1-m)+m
    sv(np.dstack([col,a[...,None]]),f'{d}/glass_base.webp',q=88)
    ro=g(pick(k,part,'Rough'),S); me=g(pick(k,part,'Metallic'),S)
    sv(np.dstack([np.ones_like(ro),ro*(1-m)+vr*m,me*(1-m)]),f'{d}/glass_orm.webp',q=88)
    sv(m[...,None].repeat(3,2),f'{d}/glass_trans.webp',q=85)
    if has(k,part,'Norm'): sv(rgb(pick(k,part,'Norm'),S_NORM),f'{d}/glass_norm.webp',q=80)
    # inside (foam/liner): shared pack maps
    S=S_IN; part='inside'
    bc=rgb(pick(k,part,'Bcolor'),S); op=g(pick(k,part,'Opacity'),S)
    sv(np.dstack([bc,op[...,None]]),f'{d}/inside_base.webp',q=85)
    ro=g(pick(k,part,'Rough'),S); me=g(pick(k,part,'Metallic'),S)
    sv(np.dstack([np.ones_like(ro),ro,me]),f'{d}/inside_orm.webp',q=85)
    print(k, {f:os.path.getsize(f'{d}/{f}')//1024 for f in sorted(os.listdir(d))}, sum(os.path.getsize(f'{d}/{f}') for f in os.listdir(d))//1024,'KB')
if __name__=='__main__':
    for k in (sys.argv[1].split(',') if len(sys.argv)>1 else KEYS): run(k)
