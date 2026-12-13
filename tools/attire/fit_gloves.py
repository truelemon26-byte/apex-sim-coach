# Retired. This opened the White Suit driver (white_raw.blend), not driver_158.glb, and it decimated the scan.
import sys
sys.exit('fit_gloves.py is retired: it targeted the White Suit driver, not driver_158.glb.')
import bpy, sys, glob, json, math, bmesh
import numpy as np
from mathutils import Vector, Matrix, kdtree
A=sys.argv[sys.argv.index('--')+1:]; SRC, OUT, TARGET, PREV = A[0], A[1], int(A[2]), A[3]
P=json.loads(A[4]) if len(A)>4 else {}
bpy.ops.wm.open_mainfile(filepath='/workspace/meshy-driver/work/white_raw.blend')
arm=bpy.data.objects['Driver']; arm.data.pose_position='REST'; arm.animation_data_clear()
for o in list(bpy.data.objects):
    if o.type=='EMPTY' or (o.type=='MESH' and o.name not in ('Slot_gloves','Slot_suit')): bpy.data.objects.remove(o)
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
ref=bpy.data.objects['Slot_gloves']
RP=np.array([tuple(ref.matrix_world@v.co) for v in ref.evaluated_get(dg).data.vertices])
ROT={'Left':np.array([[0,-1,0],[-1,0,0],[0,0,-1]],float),'Right':np.array([[0,1,0],[1,0,0],[0,0,-1]],float)}
def icp(S,T,R,s,t,it=40):
    kd=kdtree.KDTree(len(T))
    for i,p in enumerate(T): kd.insert(p,i)
    kd.balance()
    for _ in range(it):
        X=(s*(S@R.T))+t
        idx=[kd.find(Vector(x))[1] for x in X]; Y=T[idx]
        mx=S.mean(0); my=Y.mean(0); Sc=S-mx; Yc=Y-my
        U,D,Vt=np.linalg.svd(Yc.T@Sc/len(S)); E=np.eye(3); E[2,2]=np.sign(np.linalg.det(U@Vt))
        R=U@E@Vt; t=my-s*(R@mx)
    err=float(np.mean(np.linalg.norm((s*(S@R.T))+t-Y,axis=1)))
    return R,s,t,err
objs=[]
for side in ('Left','Right'):
    fbx=[f for f in glob.glob(SRC+'/*.fbx') if f'_{side}_' in f][0]; base=fbx[:-4]
    old=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=fbx)
    for x in [x for x in bpy.data.objects if x not in old and x.type!='MESH']: bpy.data.objects.remove(x)
    o=[x for x in bpy.data.objects if x not in old][0]
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    tris=sum(len(p.vertices)-2 for p in o.data.polygons)
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1.0,TARGET/tris); d.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
    V=np.array([tuple(v.co) for v in o.data.vertices]); lo=V.min(0); hi=V.max(0); L=hi[2]-lo[2]
    hand=V[V[:,2] < lo[2]+L*P.get('handfrac',0.55)]   # fingertips up to the wrist (model is fingers +Z? see below)
    # model stands fingers-up: the hand part is the TOP of the model
    hand=V[V[:,2] > hi[2]-L*P.get('handfrac',0.55)]
    sx=1 if side=='Left' else -1
    T=RP[(RP[:,0]*sx>0.2) & (RP[:,2]<0.93)]
    S=hand[np.random.default_rng(1).choice(len(hand),min(2500,len(hand)),replace=False)]
    best=None
    for ang in (-20,0,20):
        R0=Matrix.Rotation(math.radians(ang),3,'Z'); R=np.array(R0)@ROT[side]
        s0=P.get('scale',0.105)/1.9*L
        X0=s0*(S@R.T); t0=np.array([T[:,0].mean()-X0[:,0].mean(), T[:,1].mean()-X0[:,1].mean(), T[:,2].min()-X0[:,2].min()])
        r=icp(S,T,R,s0,t0)
        if best is None or r[3]<best[3]: best=r
    R,s,t,err=best
    if 'top' in P:
        zt=(s*(V@R.T)+t)[:,2].max(); t=t+np.array([0,0,P['top']-zt]); print('GLOVE',side,'shift z',round(P['top']-zt,4))
    print('GLOVE',side,'tris',tris,'scale',round(s,4),'err',round(err,4))
    M=Matrix.Translation(Vector(t))@(Matrix(R.tolist()).to_4x4())@Matrix.Diagonal((s,s,s,1))
    o.data.transform(M)
    uvl=o.data.uv_layers.active.data
    for l in uvl: l.uv=((l.uv[0]*0.5)+(0 if side=='Left' else 0.5), l.uv[1])
    if 'mat' not in globals():
        AT='/workspace/meshy-attire/work/glove_atlas/atlas'
        mat=bpy.data.materials.new('Gloves_meshy'); mat.use_nodes=True; nt=mat.node_tree; b=nt.nodes['Principled BSDF']
        def tx(f,cs):
            n=nt.nodes.new('ShaderNodeTexImage'); im=bpy.data.images.load(f); im.colorspace_settings.name=cs; im.reload(); _=im.pixels[0]; n.image=im; return n
        nt.links.new(tx(AT+'.png','sRGB').outputs[0],b.inputs['Base Color'])
        nt.links.new(tx(AT+'_metallic.png','Non-Color').outputs[0],b.inputs['Metallic'])
        nt.links.new(tx(AT+'_roughness.png','Non-Color').outputs[0],b.inputs['Roughness'])
        nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx(AT+'_normal.png','Non-Color').outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth=True
    o.name='Glove_'+side; objs.append(o)
# overlay check (driver suit visible, driver gloves hidden)
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'
sc.render.resolution_x=600; sc.render.resolution_y=400
cam=bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=0.9; ref.hide_render=True
for name,dv in [('front',(0,-1,0)),('side',(1,0,0)),('rside',(-1,0,0))]:
    dv=Vector(dv); cam.location=Vector((0,0,0.95))+dv*5; cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=f'{PREV}_{name}.png'; bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(cam)
if P.get('stage')=='align': sys.exit(0)
# join both gloves into one Slot_gloves mesh (two materials), heat-weight to the skeleton
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); g=objs[0]
# weights: nearest-surface transfer from the driver's own gloves + sleeves (bone heat fails on these thin shells)
srcs=[]
for so in (ref, bpy.data.objects['Slot_suit']):
    c=so.copy(); c.data=so.data.copy(); bpy.context.collection.objects.link(c); c.modifiers.clear(); srcs.append(c)
bpy.ops.object.select_all(action='DESELECT')
for c in srcs: c.select_set(True)
bpy.context.view_layer.objects.active=srcs[0]; bpy.ops.object.join(); wsrc=srcs[0]
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=g; g.select_set(True)
dt=g.modifiers.new('dt','DATA_TRANSFER'); dt.object=wsrc; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
bpy.ops.object.datalayout_transfer(modifier='dt'); bpy.ops.object.modifier_apply(modifier='dt')
for x in (wsrc, ref, bpy.data.objects['Slot_suit']): bpy.data.objects.remove(x)
g.parent=arm; g.matrix_parent_inverse=arm.matrix_world.inverted()
am=g.modifiers.new('Armature','ARMATURE'); am.object=arm
print('WEIGHTS unweighted', sum(1 for v in g.data.vertices if not any(x.weight>0.01 for x in v.groups)), '/', len(g.data.vertices))
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=2)
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
for vg in list(g.vertex_groups):
    if vg.name not in arm.data.bones: g.vertex_groups.remove(vg)
for me in list(bpy.data.meshes):
    if me.users==0: bpy.data.meshes.remove(me)
g.name='Slot_gloves'; g.data.name='Slot_gloves'
for ac in list(bpy.data.actions): bpy.data.actions.remove(ac)
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb','.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=False, export_image_format='WEBP', export_image_quality=82, export_yup=True, export_cameras=False, export_lights=False)
print('EXPORTED', OUT)
