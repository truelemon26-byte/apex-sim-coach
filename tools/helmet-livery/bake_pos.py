import pickle, numpy as np, sys
from scipy import ndimage
d = pickle.load(open('/workspace/helmet-livery/work/uvdump.pkl','rb'))
S = int(sys.argv[1]) if len(sys.argv)>1 else 4096
for name in ['Helmet_main','Helmet_Component','Helmet_glass']:
    polys = d[name]
    pos = np.zeros((S,S,3),np.float32); nrm = np.zeros((S,S,3),np.float32)
    pid = np.full((S,S),-1,np.int32)
    for k,(uvs,ps,n) in enumerate(polys):
        uv = np.array(uvs); P = np.array(ps)
        px = np.stack([uv[:,0]*S-0.5, (1-uv[:,1])*S-0.5],1)
        for t in range(1,len(uv)-1):
            a,b,c = px[0],px[t],px[t+1]
            x0=int(np.floor(min(a[0],b[0],c[0]))); x1=int(np.ceil(max(a[0],b[0],c[0])))
            y0=int(np.floor(min(a[1],b[1],c[1]))); y1=int(np.ceil(max(a[1],b[1],c[1])))
            x0=max(x0,0);y0=max(y0,0);x1=min(x1,S-1);y1=min(y1,S-1)
            if x1<x0 or y1<y0: continue
            X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1))
            den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
            if abs(den)<1e-12: continue
            w0=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den
            w1=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den
            w2=1-w0-w1
            e=-1e-3
            m=(w0>=e)&(w1>=e)&(w2>=e)
            if not m.any(): continue
            Pt=w0[m,None]*P[0]+w1[m,None]*P[t]+w2[m,None]*P[t+1]
            pos[Y[m],X[m]]=Pt; nrm[Y[m],X[m]]=n; pid[Y[m],X[m]]=k
    valid = pid>=0
    # dilate 24px so painting bleeds safely past island borders
    dist,(iy,ix) = ndimage.distance_transform_edt(~valid, return_indices=True)
    grow = dist<=24
    pos = np.where(grow[...,None], pos[iy,ix], 0); nrm=np.where(grow[...,None], nrm[iy,ix],0)
    pid2 = np.where(grow, pid[iy,ix], -1)
    np.savez(f'/workspace/helmet-livery/work/pos_{name}_{S}.npz', pos=pos, nrm=nrm, pid=pid2, valid=valid)
    print(name, valid.mean())
