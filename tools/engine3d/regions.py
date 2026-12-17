import numpy as np, json, sys
from PIL import Image, ImageDraw
P=np.load('prev_pos.npy')
R=json.load(open('regions.json'))
cols={'turbo':(255,140,0),'head':(60,200,255),'exhaust':(255,60,60),'block':(120,255,120),'gearbox':(200,120,255),'ancillary':(255,240,80)}
lab=np.full(len(P),-1)
for i,part in enumerate(R):
    m=np.zeros(len(P),bool)
    for b in part['boxes']:
        lo=np.array(b[:3]); hi=np.array(b[3:]); m|=np.all((P>=lo)&(P<=hi),1)
    lab[(lab<0)&m]=i
    print(part['id'],int(m.sum()))
col=np.full((len(P),3),70,np.uint8)
for i,part in enumerate(R): col[lab==i]=cols[part['id']]
def rot(axis,deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a)
    return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]])}[axis]
def view(name,Rm,size=700):
    Q=P@Rm.T; x=((Q[:,0]+1.1)/2.2*size).astype(int); y=((1.1-Q[:,1])/2.2*size).astype(int); o=np.argsort(Q[:,2])
    img=np.full((size,size,3),20,np.uint8); img[y[o],x[o]]=col[o]
    im=Image.fromarray(img); d=ImageDraw.Draw(im)
    for part in R:
        a=np.array(part['anchor'])@Rm.T; px=(a[0]+1.1)/2.2*size; py=(1.1-a[1])/2.2*size
        d.ellipse([px-6,py-6,px+6,py+6],outline=(255,255,255),width=2); d.text((px+8,py-6),part['id'],fill=(255,255,255))
    im.save('reg_'+name+'.png')
view('threeq',rot('x',20)@rot('y',-35)); view('front',np.eye(3)); view('top',rot('x',90)); view('rear34',rot('x',20)@rot('y',145))
