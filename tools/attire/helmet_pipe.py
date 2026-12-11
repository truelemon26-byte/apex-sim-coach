# Meshy helmet FBX -> app helmet space GLB (Y-up, faces -Z, width 2.1085*1.03, top +1.07), decimated, PBR webp.
import bpy, sys, glob, math, os
from mathutils import Vector, Matrix
A=sys.argv[sys.argv.index('--')+1:]; SRC=A[0]; OUT=A[1]; TARGET=int(A[2]); BLEND=A[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
fbx=glob.glob(SRC+'/*.fbx')[0]; base=fbx[:-4]
bpy.ops.import_scene.fbx(filepath=fbx)
for o in [x for x in bpy.data.objects if x.type!='MESH']: bpy.data.objects.remove(o)
o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tris=sum(len(p.vertices)-2 for p in o.data.polygons)
d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1.0,TARGET/tris); d.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
print('TRIS', tris, '->', sum(len(p.vertices)-2 for p in o.data.polygons))
m=bpy.data.materials.new('Helmet_meshy'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
def t(f,cs,size):
    n=nt.nodes.new('ShaderNodeTexImage'); im=bpy.data.images.load(f); im.colorspace_settings.name=cs; im.reload(); _=im.pixels[0]
    if im.size[0]>size: im.scale(size,size)
    n.image=im; return n
nt.links.new(t(base+'.png','sRGB',2048).outputs[0],b.inputs['Base Color'])
nt.links.new(t(base+'_metallic.png','Non-Color',1024).outputs[0],b.inputs['Metallic'])
nt.links.new(t(base+'_roughness.png','Non-Color',1024).outputs[0],b.inputs['Roughness'])
nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(base+'_normal.png','Non-Color',1024).outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
o.data.materials.clear(); o.data.materials.append(m)
for p in o.data.polygons: p.use_smooth=True
o.name=o.data.name='Helmet_meshy'
pts=[v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts)); c=(lo+hi)/2
s=2.1085*1.03/(hi.x-lo.x)
M=Matrix.Translation((0,0,1.07))@Matrix.Rotation(math.pi,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-Vector((c.x,c.y,hi.z)))
o.data.transform(M)
pts=[v.co for v in o.data.vertices]; print('APP bbox', tuple(round(x,3) for x in map(min,*pts)), tuple(round(x,3) for x in map(max,*pts)), 'scale', round(s,4))
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=85, export_yup=True, export_cameras=False, export_lights=False)
