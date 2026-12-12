import numpy as np, json
P=np.load('prev_pos.npy'); R=json.load(open('regions.json'))
dirs={'turbo':(-0.75,0.25,0.6),'exhaust':(1,-0.15,-0.1),'gearbox':(0,0.05,-1),'ancillary':(-0.25,-0.1,1),'head':(-0.55,0.8,0.1),'block':(0.9,-0.35,0.3)}
out={}
for part in R:
    m=np.zeros(len(P),bool)
    for b in part['boxes']: m|=np.all((P>=np.array(b[:3]))&(P<=np.array(b[3:])),1)
    Q=P[m]; a=np.array(part['anchor']); d=np.array(dirs[part['id']],float); d/=np.linalg.norm(d)
    rel=Q-a; t=rel@d; perp=np.linalg.norm(rel-np.outer(t,d),axis=1)
    near=perp<0.035
    if not near.any(): near=perp<0.08
    i=np.argmax(np.where(near,t,-1e9)); p=Q[i]
    # local surface normal estimate from neighbours: direction from local centroid
    nb=Q[np.linalg.norm(Q-p,axis=1)<0.05]; n=p-nb.mean(0); n=n/np.linalg.norm(n) if np.linalg.norm(n)>1e-6 else d
    if n@d<0: n=d
    out[part['id']]={'surface':[round(float(x),3) for x in p],'normal':[round(float(x),3) for x in (0.5*n+0.5*d)/np.linalg.norm(0.5*n+0.5*d)],'n':int(m.sum())}
    print(part['id'],out[part['id']])
json.dump(out,open('anchors.json','w'))
