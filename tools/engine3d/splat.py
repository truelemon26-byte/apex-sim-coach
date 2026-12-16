# Point-splat preview of a GLB (uncompressed, one mesh) from several views, coloured by the albedo map. Usage: splat.py in.glb albedo.png outprefix
import sys, json, struct, numpy as np
from PIL import Image
glb=open(sys.argv[1],'rb').read()
jl=struct.unpack_from('<I',glb,12)[0]; j=json.loads(glb[20:20+jl]); bin0=20+jl+8
def acc(i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    dt={5126:np.float32,5125:np.uint32}[a['componentType']]
    return np.frombuffer(glb,dtype=dt,count=a['count']*n,offset=bin0+bv.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
pr=j['meshes'][0]['primitives'][0]
P=acc(pr['attributes']['POSITION']).astype(np.float64); UV=acc(pr['attributes']['TEXCOORD_0']); N=acc(pr['attributes']['NORMAL'])
M=np.array(j['nodes'][0].get('matrix',[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])).reshape(4,4).T
P=(np.c_[P,np.ones(len(P))]@M.T)[:,:3]
lo,hi=P.min(0),P.max(0); c=(lo+hi)/2; s=2/np.max(hi-lo); P=(P-c)*s
print('world bbox',lo.round(2),hi.round(2),'center',c.round(2))
np.save(sys.argv[3]+'_pos.npy',P.astype(np.float32))
alb=np.asarray(Image.open(sys.argv[2]).convert('RGB'))
H,W=alb.shape[:2]
col=alb[np.clip((UV[:,1]*H).astype(int),0,H-1),np.clip((UV[:,0]*W).astype(int),0,W-1)]
def view(name,R,size=900):
    Q=P@R.T
    x=((Q[:,0]+1.1)/2.2*size).astype(int); y=((1.1-Q[:,1])/2.2*size).astype(int); z=Q[:,2]
    ok=(x>=0)&(x<size)&(y>=0)&(y<size)
    x,y,z,cc=x[ok],y[ok],z[ok],col[ok]
    order=np.argsort(z)  # far first (smaller z = farther, camera looks down -z => +z toward camera)
    img=np.full((size,size,3),30,np.uint8); img[y[order],x[order]]=cc[order]
    im=Image.fromarray(img)
    from PIL import ImageDraw
    d=ImageDraw.Draw(im)
    for t in np.linspace(-1,1,9):
        px=int((t+1.1)/2.2*size); d.line([(px,0),(px,8)],fill=(255,0,0)); d.text((px+2,10),f'{t:.2f}',fill=(255,80,80))
        py=int((1.1-t)/2.2*size); d.line([(0,py),(8,py)],fill=(0,255,0)); d.text((10,py),f'{t:.2f}',fill=(80,255,80))
    d.text((10,size-20),name,fill=(255,255,255))
    im.save(sys.argv[3]+'_'+name+'.png')
def rot(axis,deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a)
    return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]])}[axis]
view('front_z',np.eye(3)); view('back_z',rot('y',180)); view('right_x',rot('y',-90)); view('left_x',rot('y',90)); view('top_y',rot('x',90)); view('threeq',rot('x',20)@rot('y',-35))
