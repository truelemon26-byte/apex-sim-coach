# Apex Wardrobe Creator — optional local Blender engine (headless).
#   blender --background --python wardrobe_blender.py -- convert   --in model.fbx --out model.glb
#   blender --background --python wardrobe_blender.py -- rig      --driver driver.glb --item item.glb --out rigged.glb [--bone mixamorig:Head] [--mode transfer|rigid]
#   blender --background --python wardrobe_blender.py -- bake     --in item.glb --out item.glb [--max-texture 2048]
#   blender --background --python wardrobe_blender.py -- render   --in item.glb --out still.png [--size 1024]
# Full detail always: no decimation. Prints one REPORT:{json} line.
import bpy, sys, os, json, traceback

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    cmd = a[0] if a else ''
    opts = {}
    i = 1
    while i < len(a):
        if a[i].startswith('--'):
            opts[a[i][2:]] = a[i + 1] if i + 1 < len(a) and not a[i + 1].startswith('--') else True
            i += 2
        else:
            i += 1
    return cmd, opts

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def load(path):
    before = set(bpy.data.objects)
    ext = os.path.splitext(path)[1].lower()
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == '.fbx':
        bpy.ops.import_scene.fbx(filepath=path)
    elif ext == '.obj':
        bpy.ops.wm.obj_import(filepath=path)
    else:
        raise RuntimeError('Unsupported file type: ' + ext)
    return [o for o in bpy.data.objects if o not in before]

def cap_textures(limit):
    for im in bpy.data.images:
        w, h = im.size
        if limit and max(w, h) > limit:
            s = limit / max(w, h)
            im.scale(int(round(w * s)), int(round(h * s)))

def export_glb(path, animations=False):
    kw = dict(filepath=path, export_format='GLB', export_skins=True, export_animations=animations, export_yup=True, export_tangents=True, export_normals=True)
    bpy.ops.export_scene.gltf(**kw)

def stats(objs):
    ms = [o for o in objs if o.type == 'MESH']
    return {'meshes': len(ms), 'vertices': sum(len(o.data.vertices) for o in ms), 'triangles': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in ms)}

def cmd_convert(o):
    reset()
    objs = load(o['in'])
    cap_textures(int(o.get('max-texture', 2048)))
    export_glb(o['out'], animations=True)
    arms = [a for a in objs if a.type == 'ARMATURE']
    return {'ok': True, 'out': o['out'], **stats(objs), 'bones': sum(len(a.data.bones) for a in arms), 'actions': [a.name for a in bpy.data.actions]}

def cmd_rig(o):
    reset()
    drv = load(o['driver'])
    arm = next(a for a in drv if a.type == 'ARMATURE')
    body = [m for m in drv if m.type == 'MESH' and any(md.type == 'ARMATURE' for md in m.modifiers)]
    item = load(o['item'])
    targets = [m for m in item if m.type == 'MESH']
    mode = o.get('mode', 'transfer')
    for t in targets:
        # bake the item's object transform into its mesh so the bind pose is clean
        bpy.context.view_layer.objects.active = t
        t.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        t.select_set(False)
        for vg in list(t.vertex_groups):
            t.vertex_groups.remove(vg)
        if mode == 'rigid':
            bone = o.get('bone', 'mixamorig:Head')
            vg = t.vertex_groups.new(name=bone)
            vg.add(list(range(len(t.data.vertices))), 1.0, 'REPLACE')
        else:
            for b in arm.data.bones:
                t.vertex_groups.new(name=b.name)
            for srcm in body:
                mod = t.modifiers.new('ApexWeightTransfer', 'DATA_TRANSFER')
                mod.object = srcm
                mod.use_vert_data = True
                mod.data_types_verts = {'VGROUP_WEIGHTS'}
                mod.vert_mapping = 'POLYINTERP_NEAREST'
                mod.layers_vgroup_select_src = 'ALL'
                mod.layers_vgroup_select_dst = 'NAME'
                bpy.context.view_layer.objects.active = t
                bpy.ops.object.modifier_apply(modifier=mod.name)
                break
            bpy.context.view_layer.objects.active = t
            bpy.ops.object.vertex_group_clean(group_select_mode='ALL', limit=0.01, keep_single=True)
            bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
            bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
        for md in list(t.modifiers):
            if md.type == 'ARMATURE':
                t.modifiers.remove(md)
        am = t.modifiers.new('Armature', 'ARMATURE')
        am.object = arm
        t.parent = arm
        t.matrix_parent_inverse = arm.matrix_world.inverted()
    # drop the driver meshes: export the rigged item + skeleton only
    for m in drv:
        if m.type == 'MESH':
            bpy.data.objects.remove(m, do_unlink=True)
    for ob in bpy.data.objects:
        ob.select_set(ob.type in ('MESH', 'ARMATURE') and (ob == arm or ob in targets))
    bpy.ops.export_scene.gltf(filepath=o['out'], export_format='GLB', use_selection=True, export_skins=True, export_animations=False, export_yup=True, export_tangents=True)
    weighted = sum(1 for t in targets for v in t.data.vertices if v.groups)
    return {'ok': True, 'out': o['out'], 'mode': mode, 'weightedVertices': weighted, **stats(targets), 'bones': len(arm.data.bones)}

def cmd_bake(o):
    reset()
    objs = load(o['in'])
    for m in [x for x in objs if x.type == 'MESH']:
        bpy.context.view_layer.objects.active = m
        m.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.object.shade_smooth_by_angle() if hasattr(bpy.ops.object, 'shade_smooth_by_angle') else None
        m.select_set(False)
    cap_textures(int(o.get('max-texture', 2048)))
    export_glb(o['out'], animations=False)
    return {'ok': True, 'out': o['out'], **stats(objs)}

def cmd_render(o):
    reset()
    objs = load(o['in'])
    size = int(o.get('size', 1024))
    ms = [m for m in objs if m.type == 'MESH']
    from mathutils import Vector
    pts = [m.matrix_world @ Vector(c) for m in ms for c in m.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    c = (mn + mx) / 2
    r = max((mx - mn).length / 2, 0.05)
    cam_data = bpy.data.cameras.new('Cam'); cam_data.lens = 70
    cam = bpy.data.objects.new('Cam', cam_data); bpy.context.scene.collection.objects.link(cam)
    d = r / 0.32
    cam.location = c + Vector((0.55, -1.0, 0.35)).normalized() * d
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc = bpy.context.scene
    sc.camera = cam
    for name, loc, energy, sz in (('Key', (2, -3, 4), 900, 3), ('Fill', (-3, -2, 2), 350, 4), ('Rim', (0, 3, 3), 600, 3)):
        ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy * r * r * 4; ld.size = sz * r
        lo = bpy.data.objects.new(name, ld); lo.location = c + Vector(loc) * r; bpy.context.scene.collection.objects.link(lo)
        lo.rotation_euler = (c - lo.location).to_track_quat('-Z', 'Y').to_euler()
    world = bpy.data.worlds.new('W'); world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.05, 0.06, 1)
    sc.world = world
    try:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    except Exception:
        sc.render.engine = 'BLENDER_EEVEE'
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = o['out']
    bpy.ops.render.render(write_still=True)
    return {'ok': os.path.exists(o['out']), 'out': o['out']}

def main():
    cmd, o = args()
    try:
        fn = {'convert': cmd_convert, 'rig': cmd_rig, 'bake': cmd_bake, 'render': cmd_render}[cmd]
        rep = fn(o)
    except Exception as e:
        rep = {'ok': False, 'error': str(e), 'trace': traceback.format_exc()[-2000:]}
    print('REPORT:' + json.dumps(rep))

main()
