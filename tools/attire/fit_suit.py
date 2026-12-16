# Retired. This used to open /workspace/meshy-driver/work/white_raw.blend (the White Suit driver, a different
# body from the one the app shows) and it decimated the scan. Attire is fitted only to driver_158.glb.
import sys
sys.exit('fit_suit.py is retired: it targeted the White Suit driver, not driver_158.glb. Fit garments with tools/gear against driver_158 bind matrices.')
import bpy, sys, glob, json, math
from mathutils import Vector, Matrix
A=sys.argv[sys.argv.index('--')+1:]; SRC, OUT, TARGET, PREV, STAGE = A[0], A[1], int(A[2]), A[3], A[4]
P=json.loads(A[5]) if len(A)>5 else {}
bpy.ops.wm.open_mainfile(filepath='/workspace/meshy-driver/work/white_raw.blend')
arm=bpy.data.objects['Driver']; arm.data.pose_position='REST'
arm.animation_data_clear()
ref=bpy.data.objects['Slot_suit']
for o in list(bpy.data.objects):
    if o.type=='EMPTY' or (o.type=='MESH' and o.name not in ('Slot_suit','Slot_gloves','Slot_boots')): bpy.data.objects.remove(o)
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
def wpts(o):
    e=o.evaluated_get(dg); return [o.matrix_world@v.co for v in e.data.vertices]
rp=wpts(ref); rlo=Vector(map(min,*rp)); rhi=Vector(map(max,*rp))
fbx=glob.glob(SRC+'/*.fbx')[0]; base=fbx[:-4]
old=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=fbx)
new=[o for o in bpy.data.objects if o not in old]
for o in new:
    if o.type!='MESH': bpy.data.objects.remove(o)
o=[x for x in bpy.data.objects if x not in old and x.type=='MESH'][0]
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tris=sum(len(p.vertices)-2 for p in o.data.polygons)
d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1.0,TARGET/tris); d.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
print('TRIS', tris, '->', sum(len(p.vertices)-2 for p in o.data.polygons))
pts=[v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts))
# target: feet to collar of the driver (boots sole 0, suit collar rhi.z minus neck allowance)
zlo=P.get('zlo',0.0); zhi=P.get('zhi',rhi.z-0.03)
s=(zhi-zlo)/(hi.z-lo.z)
# centre XY on the pelvis band of both meshes (avoids arm/leg lean)
def band(ps,z0,z1): b=[p for p in ps if z0<=p.z<=z1]; return Vector((sum(p.x for p in b)/len(b), sum(p.y for p in b)/len(b), 0))
oc=band(pts, lo.z+(hi.z-lo.z)*0.50, lo.z+(hi.z-lo.z)*0.60)
rc=band(rp, 0.95, 1.05)
sx=P.get('sx',1.0); sy=P.get('sy',1.0)
M=Matrix.Translation(Vector((rc.x,rc.y,zlo))+Vector(P.get('off',(0,0,0))))@Matrix.Diagonal((s*sx,s*sy,s,1))@Matrix.Translation(-Vector((oc.x,oc.y,lo.z)))
o.data.transform(M)
# posture match: per-height Y shift so the overall follows the driver's lean (Meshy driver leans forward, legs back)
def yband(ps,z,h=0.04):
    b=[p.y for p in ps if abs(p.z-z)<h]
    return (min(b)+max(b))/2 if len(b)>8 else None
pts=[v.co for v in o.data.vertices]
zs=[0.05+i*0.025 for i in range(int((zhi-0.05)/0.025)+1)]
dl=[]
for z in zs:
    a=yband(rp+wpts(bpy.data.objects['Slot_boots']) if z<0.2 else rp,z); b_=yband(pts,z); dl.append((a-b_) if (a is not None and b_ is not None) else None)
for i in range(len(dl)):
    if dl[i] is None: dl[i]=next((x for x in dl[i:] if x is not None), next((x for x in reversed(dl[:i]) if x is not None),0))
sm=[sum(dl[max(0,i-3):i+4])/len(dl[max(0,i-3):i+4]) for i in range(len(dl))]
print('YSHIFT', [round(x,3) for x in sm[::6]])
def shift(z):
    if z<=zs[0]: return sm[0]
    if z>=zs[-1]: return sm[-1]
    k=int((z-zs[0])/0.025); f=(z-zs[k])/0.025; return sm[k]*(1-f)+sm[min(k+1,len(sm)-1)]*f
if P.get('posture',1):
    for v in o.data.vertices: v.co.y+=shift(v.co.z)
# drop the overall's own shoes so the boots slot shows (hem overlaps the boot tops)
cut=P.get('cut',0.10)
if cut>0:
    import bmesh
    bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z<cut], context='VERTS'); bm.to_mesh(o.data); bm.free()
pts=[v.co for v in o.data.vertices]
print('FIT scale', round(s,4), 'bbox', tuple(round(x,3) for x in map(min,*pts)), tuple(round(x,3) for x in map(max,*pts)), 'ref', tuple(round(x,3) for x in rlo), tuple(round(x,3) for x in rhi))
m=bpy.data.materials.new('Suit_meshy'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
def t(f,cs,size):
    n=nt.nodes.new('ShaderNodeTexImage'); im=bpy.data.images.load(f); im.colorspace_settings.name=cs; im.reload(); _=im.pixels[0]
    if im.size[0]>size: im.scale(size,size)
    n.image=im; return n
nt.links.new(t(base+'.png','sRGB',P.get('tex',2048)).outputs[0],b.inputs['Base Color'])
nt.links.new(t(base+'_metallic.png','Non-Color',1024).outputs[0],b.inputs['Metallic'])
nt.links.new(t(base+'_roughness.png','Non-Color',1024).outputs[0],b.inputs['Roughness'])
nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(base+'_normal.png','Non-Color',1024).outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
o.data.materials.clear(); o.data.materials.append(m)
for p in o.data.polygons: p.use_smooth=True
def overlay(tag):
    sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.color_type='TEXTURE'; sc.display.shading.light='STUDIO'
    sc.render.resolution_x=400; sc.render.resolution_y=800
    cam=bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=2.0
    for name,dv in [('front',(0,-1,0)),('side',(1,0,0))]:
        dv=Vector(dv); cam.location=Vector((0,0,0.95))+dv*5
        cam.rotation_euler=(-dv).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{PREV}_{tag}_{name}.png'; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
if STAGE=='align':
    # driver suit shown as wireframe-ish ghost: hide its faces, render the overall with the driver hands/boots visible for gap checks
    ref.hide_render=True
    overlay('fit')
    sys.exit(0)
# ---- skin: transfer weights from the driver suit + gloves + boots (all rest pose)
src=bpy.data.objects['Slot_suit']
join_src=[bpy.data.objects[n] for n in ('Slot_suit','Slot_gloves','Slot_boots')]
# merge copies of the three slots into one weight source so sleeves/ankles pick the nearest true limb
srcs=[]
for so in join_src:
    c=so.copy(); c.data=so.data.copy(); bpy.context.collection.objects.link(c); c.modifiers.clear(); srcs.append(c)
bpy.ops.object.select_all(action='DESELECT')
for c in srcs: c.select_set(True)
bpy.context.view_layer.objects.active=srcs[0]; bpy.ops.object.join(); wsrc=srcs[0]; wsrc.name='WeightSource'
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
o.vertex_groups.clear()
MODE=P.get('weights','transfer')
if MODE in ('heat','hybrid'):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active=arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for md in list(o.modifiers): o.modifiers.remove(md)
    o.parent=None
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
    empty=sum(1 for v in o.data.vertices if not any(g.weight>0.01 for g in v.groups)); print('HEAT unweighted verts', empty, '/', len(o.data.vertices))
if MODE=='bonedist':
    # sharp nearest-bone-segment weights (Meshy overalls have arms fused to the torso, which defeats bone heat)
    import numpy as np
    SIG=P.get('sigma',0.02)
    bones=[b for b in arm.data.bones if not any(k in b.name for k in ('Thumb','Index','Middle','Ring','Pinky','HeadTop','Eye','Toe_End'))]
    H=np.array([tuple(arm.matrix_world@b.head_local) for b in bones]); Tl=np.array([tuple(arm.matrix_world@b.tail_local) for b in bones])
    V=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices])
    AB=Tl-H; L2=(AB**2).sum(1).clip(1e-9)
    t=(((V[:,None,:]-H[None])*AB[None]).sum(2)/L2[None]).clip(0,1)
    D=np.linalg.norm(V[:,None,:]-(H[None]+t[...,None]*AB[None]),axis=2)
    W=np.exp(-(D-D.min(1,keepdims=True))/SIG)
    top=np.argsort(-W,axis=1)[:,:4]
    groups={b.name:o.vertex_groups.new(name=b.name) for b in bones}
    for i in range(len(V)):
        ws=W[i,top[i]]; ws=ws/ws.sum()
        for j,w in zip(top[i],ws):
            if w>0.01: groups[bones[j].name].add([i],float(w),'REPLACE')
if MODE=='hybrid':
    # keep heat weights for the arms/hands (no torso bleed), fill everything else by transfer from the driver
    for g in list(o.vertex_groups):
        if not any(k in g.name for k in ('Arm','Hand','Shoulder')): o.vertex_groups.remove(g)
if MODE in ('transfer','hybrid'):
    keep={g.name for g in o.vertex_groups}
    dt=o.modifiers.new('dt','DATA_TRANSFER'); dt.object=wsrc; dt.use_vert_data=True; dt.data_types_verts={'VGROUP_WEIGHTS'}
    dt.vert_mapping='POLYINTERP_NEAREST'; dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
    bpy.ops.object.datalayout_transfer(modifier='dt')
    if MODE=='hybrid':
        # transfer only non-arm groups: zero the source arm groups by locking dest arm groups
        for g in o.vertex_groups: g.lock_weight = g.name in keep
    bpy.ops.object.modifier_apply(modifier='dt')
    for g in o.vertex_groups: g.lock_weight=False
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=P.get('smooth',3))
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
for g in list(o.vertex_groups):
    if g.name not in arm.data.bones: o.vertex_groups.remove(g)
for so in [bpy.data.objects[n] for n in ('Slot_suit','Slot_gloves','Slot_boots')]+[wsrc]: bpy.data.objects.remove(so)
o.parent=arm; o.matrix_parent_inverse=arm.matrix_world.inverted()
am=o.modifiers.new('Armature','ARMATURE'); am.object=arm
o.name='Slot_suit'; o.data.name='Slot_suit'; m.name='Driver_atlas'
for me in list(bpy.data.meshes):
    if me.users==0: bpy.data.meshes.remove(me)
o.data.name='Slot_suit'
for ac in list(bpy.data.actions): bpy.data.actions.remove(ac)
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb','.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=False, export_image_format='WEBP', export_image_quality=82, export_yup=True, export_cameras=False, export_lights=False)
print('EXPORTED', OUT)
