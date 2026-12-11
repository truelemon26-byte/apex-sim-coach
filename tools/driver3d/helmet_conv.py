# Meshy image-to-3D helmet FBX -> decimated mesh with PBR material; saves a .blend and renders orientation checks.
import bpy, sys, os, glob, math
sys.path.insert(0,'/workspace/driver-model/src'); import studio
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:]; RATIO=float(A[0]); OUT=A[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=glob.glob('/workspace/meshy-driver/src/helmet_new/*.fbx')[0])
o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
d=o.modifiers.new('d','DECIMATE'); d.ratio=RATIO; d.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
print('tris', sum(len(p.vertices)-2 for p in o.data.polygons))
T='/workspace/meshy-driver/work/tex_helmet/'
m=bpy.data.materials.new('Helmet_meshy'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
def t(f,cs):
    n=nt.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(T+f); n.image.colorspace_settings.name=cs; n.image.reload(); _=n.image.pixels[0]; return n
nt.links.new(t('base.png','sRGB').outputs[0],b.inputs['Base Color'])
nt.links.new(t('metallic.png','Non-Color').outputs[0],b.inputs['Metallic'])
nt.links.new(t('roughness.png','Non-Color').outputs[0],b.inputs['Roughness'])
nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t('normal.png','Non-Color').outputs[0],nm.inputs['Color']); nt.links.new(nm.outputs[0],b.inputs['Normal'])
o.data.materials.clear(); o.data.materials.append(m)
for p in o.data.polygons: p.use_smooth=True
o.name=o.data.name='Helmet_meshy'
bpy.ops.wm.save_as_mainfile(filepath=OUT)
sc=bpy.context.scene; cam=studio.setup_studio(sc,res=(400,400),samples=24)
pts=[o.matrix_world@v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts)); c=(lo+hi)/2
o.location-=Vector((c.x,c.y,lo.z)); 
for nm_,az in [('px',90),('ny',0),('nx',-90),('py',180)]:
    # camera orbit: view from direction
    pv=bpy.data.objects.new('pv'+nm_,None)
    studio.aim(cam,(0,0,(hi.z-lo.z)/2),6.5,8,lens=70)
    o.rotation_euler=(0,0,math.radians(az)); bpy.context.view_layer.update()
    sc.render.filepath=OUT.replace('.blend',f'_{nm_}.png'); bpy.ops.render.render(write_still=True)
