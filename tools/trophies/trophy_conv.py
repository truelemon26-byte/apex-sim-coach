# Trophy GLB (Liam's Meshy model, pre-decimated on the laptop by laptop_pre.py) -> app trophy space:
# upright (+Z in Blender = +Y in glTF), front facing -Y (glTF +Z), centred on X/Y, base on the origin, height 1.0 m,
# decimated to a triangle budget, PBR textures resized and exported as webp. Then a 3/4 studio preview render.
# args: -- <in.glb> <out.glb> <tris> <preview.png|-> [rotZdeg]
import bpy, sys, math, os
sys.path.insert(0,'/workspace/driver-model/src'); import studio
from mathutils import Vector, Matrix
A=sys.argv[sys.argv.index('--')+1:]; SRC,OUT,TARGET,PREV=A[0],A[1],int(A[2]),A[3]; ROT=float(A[4]) if len(A)>4 else 0.0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in [x for x in bpy.data.objects if x.type!='MESH']: bpy.data.objects.remove(o)
ms=[x for x in bpy.data.objects if x.type=='MESH']
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
if len(ms)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active
o.parent=None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tris=sum(len(p.vertices)-2 for p in o.data.polygons)
if tris>TARGET:
    d=o.modifiers.new('d','DECIMATE'); d.ratio=TARGET/tris; d.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
nt=sum(len(p.vertices)-2 for p in o.data.polygons)
pts=[v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts)); c=(lo+hi)/2
s=1.0/(hi.z-lo.z)
M=Matrix.Rotation(math.radians(ROT),4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-Vector((c.x,c.y,lo.z)))
o.data.transform(M)
pts=[v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts))
for p in o.data.polygons: p.use_smooth=True
for im in bpy.data.images:
    if im.size[0]==0: continue
    lim=1024
    if im.size[0]>lim: im.scale(lim,lim)
o.name=o.data.name='Trophy'
for m in o.data.materials:
    if m: m.name='Trophy'
print('TROPHY', os.path.basename(SRC), 'tris', tris, '->', nt, 'bbox', tuple(round(x,3) for x in lo), tuple(round(x,3) for x in hi))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_image_format='WEBP', export_image_quality=82, export_yup=True, export_cameras=False, export_lights=False, export_animations=False)
if PREV!='-':
    sc=bpy.context.scene; cam=studio.setup_studio(sc,res=(480,640),samples=20)
    w=max(hi.x-lo.x,hi.y-lo.y); k=min(1.45,1.7/max(w,0.01)); o.location=(0,0,0); o.scale=(k,k,k)
    o.rotation_euler=(0,0,math.radians(-25))
    studio.aim(cam,(0,0,0.5*k+0.02),5.4,6,lens=70)
    sc.render.filepath=PREV; bpy.ops.render.render(write_still=True)
