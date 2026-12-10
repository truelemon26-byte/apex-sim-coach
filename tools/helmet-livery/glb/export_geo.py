import bpy, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='/workspace/helmet-livery/work/pack/Helmet_uv2.fbx')
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
objs=[o for o in bpy.data.objects if o.type=='MESH']
mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
for o in objs:
    print(o.name, len(o.data.vertices), len(o.data.polygons), [ (u.name) for u in o.data.uv_layers], o.scale[:], o.rotation_euler[:])
    for c in o.bound_box:
        w=o.matrix_world@Vector(c); mn=Vector(map(min,mn,w)); mx=Vector(map(max,mx,w))
print('bbox',mn,mx)
ctr=(mn+mx)/2
for o in objs:
    o.location-=ctr
    o.select_set(True)
bpy.context.view_layer.update()
for o in objs:
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.clear()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath='/workspace/helmet-livery/glb/geo.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True, export_apply=True, export_normals=True, export_texcoords=True, export_tangents=False, export_draco_mesh_compression_enable=False)
print('done')
