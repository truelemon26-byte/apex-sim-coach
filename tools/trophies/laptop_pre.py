# Runs on Liam's laptop (Blender 5.2): Meshy FBX -> lighter intermediate GLB (decimated, textures resized, webp).
import bpy, sys, os, glob
A=sys.argv[sys.argv.index('--')+1:]; SRC=A[0]; OUT=A[1]; TARGET=int(A[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
fbx=glob.glob(os.path.join(SRC,'*.fbx'))[0]; base=fbx[:-4]
try: bpy.ops.import_scene.fbx(filepath=fbx)
except Exception as e:
    print('legacy fbx failed',e); bpy.ops.wm.fbx_import(filepath=fbx)
for o in [x for x in bpy.data.objects if x.type!='MESH']: bpy.data.objects.remove(o)
ms=[x for x in bpy.data.objects if x.type=='MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
if len(ms)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tris=sum(len(p.vertices)-2 for p in o.data.polygons)
if tris>TARGET:
    d=o.modifiers.new('d','DECIMATE'); d.ratio=TARGET/tris; d.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='d')
print('TRIS', tris, '->', sum(len(p.vertices)-2 for p in o.data.polygons))
m=bpy.data.materials.new('Trophy'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
def t(f,cs,size):
    if not os.path.exists(f): return None
    n=nt.nodes.new('ShaderNodeTexImage'); im=bpy.data.images.load(f); im.colorspace_settings.name=cs
    if im.size[0]>size: im.scale(size,size)
    n.image=im; return n
x=t(base+'.png','sRGB',2048); x and nt.links.new(x.outputs[0],b.inputs['Base Color'])
x=t(base+'_metallic.png','Non-Color',1024); x and nt.links.new(x.outputs[0],b.inputs['Metallic'])
x=t(base+'_roughness.png','Non-Color',1024); x and nt.links.new(x.outputs[0],b.inputs['Roughness'])
x=t(base+'_normal.png','Non-Color',2048)
if x:
    nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(x.outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
o.data.materials.clear(); o.data.materials.append(m)
o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=90, export_yup=True, export_cameras=False, export_lights=False, export_animations=False)
print('DONE', OUT, os.path.getsize(OUT))
