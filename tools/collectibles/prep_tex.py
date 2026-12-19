# args: <texdir> <stem> <workdir> <stats.json>  -> 2048² maps in workdir
import sys, os, json
from PIL import Image
TEX,STEM,work,STATS=sys.argv[1:]; os.makedirs(work,exist_ok=True)
def p(suf):
    f=os.path.join(TEX,STEM+suf+'.png'); return f if os.path.exists(f) else None
info={}
def prep(f,name,fmt,mode):
    im=Image.open(f); info[name]=list(im.size); im=im.convert(mode)
    if im.size!=(2048,2048): im=im.resize((2048,2048),Image.LANCZOS)
    out=os.path.join(work,name+('.jpg' if fmt=='JPEG' else '.png'))
    im.save(out,quality=95,subsampling=0) if fmt=='JPEG' else im.save(out,optimize=True)
prep(p(''),'basecolor','JPEG','RGB')
if p('_normal'): prep(p('_normal'),'normal','PNG','RGB')
if p('_metallic'): prep(p('_metallic'),'metallic','PNG','L')
if p('_roughness'): prep(p('_roughness'),'roughness','PNG','L')
if p('_emission'):
    e=Image.open(p('_emission')).convert('RGB')
    if max(c[1] for c in e.getextrema())>8: prep(p('_emission'),'emission','PNG','RGB')
    else: info['emission']='skipped (all black)'
json.dump(info,open(STATS,'w'))
