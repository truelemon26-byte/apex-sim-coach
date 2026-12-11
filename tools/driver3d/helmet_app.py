import bpy, math
from mathutils import Vector, Matrix
bpy.ops.wm.open_mainfile(filepath='/workspace/meshy-driver/work/helmet_new.blend')
o=bpy.data.objects['Helmet_meshy']
for im in bpy.data.images: im.reload()
pts=[o.matrix_world@v.co for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts)); c=(lo+hi)/2
s=2.1085*1.03/(hi.x-lo.x)
# Meshy helmet faces -Y; the app helmets face +Y in Blender (= -Z in glTF): turn 180deg, match width, top at the app helmets' top (+1.07)
M=Matrix.Rotation(math.pi,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-Vector((c.x,c.y,hi.z)))
o.data.transform(M); o.matrix_world=Matrix.Translation((0,0,1.07))
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True)
pts=[v.co for v in o.data.vertices]; print('APP bbox', tuple(round(x,3) for x in map(min,*pts)), tuple(round(x,3) for x in map(max,*pts)), 'scale', s)
bpy.ops.wm.save_as_mainfile(filepath='/workspace/meshy-driver/work/helmet_app.blend')
bpy.ops.export_scene.gltf(filepath='/workspace/meshy-driver/work/helmet_meshy_raw.glb', export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=85, export_yup=True, export_cameras=False, export_lights=False)
