# Export one baked slot of a converted driver as a standalone attire GLB on the same mixamorig skeleton (no animation).
import bpy, sys, os
a = sys.argv[sys.argv.index('--')+1:]; BLEND, SLOT, OUT, TEX = a
bpy.ops.wm.open_mainfile(filepath=BLEND)
arm = bpy.data.objects['Driver']
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name != 'Slot_' + SLOT: bpy.data.objects.remove(o)
    elif o.type == 'EMPTY': bpy.data.objects.remove(o)
arm.animation_data_clear()
for ac in list(bpy.data.actions): bpy.data.actions.remove(ac)
for im in bpy.data.images:
    if im.size[0] > 1024: im.scale(1024, 1024)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=False, export_image_format='WEBP', export_image_quality=82, export_yup=True, export_cameras=False, export_lights=False)
