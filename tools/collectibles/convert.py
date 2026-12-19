# Full-detail Meshy FBX -> GLB (no decimation). args: -- <fbx> <workdir with 2048 maps> <key> <out.glb> <stats.json>
import bpy, sys, os, json
A=sys.argv[sys.argv.index('--')+1:]; FBX,W,KEY,OUT,STATS=A
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
ms=[o for o in bpy.data.objects if o.type=='MESH']
src={'verts':0,'tris':0}
for o in ms:
    me=o.data; me.calc_loop_triangles(); src['verts']+=len(me.vertices); src['tris']+=len(me.loop_triangles)
mat=bpy.data.materials.new('collectible'); mat.use_nodes=True; nt=mat.node_tree
bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
def img(name,non_color):
    n=nt.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(os.path.join(W,name))
    if non_color: n.image.colorspace_settings.name='Non-Color'
    return n
has=lambda f: os.path.exists(os.path.join(W,f))
nt.links.new(img('basecolor.jpg',False).outputs['Color'],bs.inputs['Base Color'])
if has('normal.png'):
    nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(img('normal.png',True).outputs['Color'],nm.inputs['Color']); nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
if has('metallic.png'): nt.links.new(img('metallic.png',True).outputs['Color'],bs.inputs['Metallic'])
if has('roughness.png'): nt.links.new(img('roughness.png',True).outputs['Color'],bs.inputs['Roughness'])
if has('emission.png'):
    nt.links.new(img('emission.png',False).outputs['Color'],bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value=1.0
for ob in ms:
    ob.data.materials.clear(); ob.data.materials.append(mat)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='AUTO', export_draco_mesh_compression_enable=False, export_apply=False, export_animations=False, export_tangents=False)
json.dump({'key':KEY,'source':src},open(STATS,'w'))
print('DONE',KEY,src)
