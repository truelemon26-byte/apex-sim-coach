# Meshy/Mixamo FBX -> Apex Sim Coach driver GLB.
# Keeps the mixamorig skeleton + Wave clip, adds a generated Idle loop, splits the fused mesh into
# Slot_<slot> meshes by dominant bone weight, adds HelmetMount (Head bone) + Slot_helmet_under filler.
# usage: blender -b -P convert.py -- <in.fbx> <texdir> <out.glb> [helmet_plain.glb for a preview scene]
import bpy, bmesh, sys, math, os, json, collections
from mathutils import Vector, Matrix, Quaternion, Euler
argv = sys.argv[sys.argv.index('--')+1:]
CFG = json.load(open(argv[0]))
FBX, TEX, OUT = CFG['fbx'], CFG['tex'], CFG['out']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 60
bpy.ops.import_scene.fbx(filepath=FBX)
arm = [o for o in bpy.data.objects if o.type=='ARMATURE'][0]
mesh = [o for o in bpy.data.objects if o.type=='MESH'][0]
arm.name = 'Driver'; arm.data.name = 'DriverRig'
# keep only the clips we use, renamed to the app's names (Idle, Greet, Celebrate, Victory)
CLIPS = {}
for app_name, src in CFG['clips'].items():
    a = [a for a in bpy.data.actions if ('|' + src + '|') in a.name][0]
    if a.name in [k.name for k in CLIPS.values()]: a = a.copy()
    CLIPS[app_name] = a
for a in list(bpy.data.actions):
    if a not in CLIPS.values(): bpy.data.actions.remove(a)
for app_name, a in CLIPS.items(): a.name = app_name; a.use_fake_user = True
if CFG.get('decimate'):
    bpy.context.view_layer.objects.active = mesh; mesh.select_set(True)
    d = mesh.modifiers.new('dec', 'DECIMATE'); d.ratio = CFG['decimate']; d.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
    print('decimated to', sum(len(p.vertices) - 2 for p in mesh.data.polygons), 'tris')

def img(name, cs):
    i = bpy.data.images.load(os.path.abspath(os.path.join(TEX, name))); i.colorspace_settings.name = cs; i.reload(); _ = i.pixels[0]; return i
IM = dict(base=img('base.png','sRGB'), normal=img('normal.png','Non-Color'), metallic=img('metallic.png','Non-Color'), rough=img('roughness.png','Non-Color'))
def make_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def t(i): n = nt.nodes.new('ShaderNodeTexImage'); n.image = i; return n
    nt.links.new(t(IM['base']).outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t(IM['metallic']).outputs['Color'], b.inputs['Metallic'])
    nt.links.new(t(IM['rough']).outputs['Color'], b.inputs['Roughness'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(IM['normal']).outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m

# ---- slot split by dominant bone
def slot_of(bone):
    if bone is None: return 'suit'
    b = bone.replace('mixamorig:', '')
    if b == 'Head': return 'helmet'
    if 'Hand' in b: return 'gloves'
    if b.endswith('Foot') or b.endswith('ToeBase'): return 'boots'
    return 'suit'
gname = {g.index: g.name for g in mesh.vertex_groups}
neckz = (arm.matrix_world @ arm.data.bones['mixamorig:Neck'].head_local).z
def vs(v):
    s = slot_of(gname[max(v.groups, key=lambda x: x.weight).group] if v.groups else None)
    if s == 'helmet' and (mesh.matrix_world @ v.co).z < neckz - 0.03: s = 'suit'   # stray Head-weighted verts far below the neck
    return s
vslot = [vs(v) for v in mesh.data.vertices]
SLOTS = ['suit', 'helmet', 'gloves', 'boots']
mesh.data.materials.clear()
for s in SLOTS: mesh.data.materials.append(make_mat('Mat_' + s))
for p in mesh.data.polygons:
    c = collections.Counter(vslot[i] for i in p.vertices)
    top = c.most_common(1)[0]
    s = top[0] if top[1] >= 2 else 'suit'
    if s == 'helmet' and min((mesh.matrix_world @ mesh.data.vertices[i].co).z for i in p.vertices) < neckz - 0.06: s = 'suit'
    p.material_index = SLOTS.index(s)
bpy.context.view_layer.objects.active = mesh; mesh.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.delete_loose(); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
slot_objs = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    used = {o.data.materials[p.material_index].name for p in o.data.polygons}
    s = list(used)[0].replace('Mat_', '')
    o.name = o.data.name = 'Slot_' + s; slot_objs[s] = o
    # drop the other slot materials from this mesh
    keep = o.data.materials.find('Mat_' + s)
    for p in o.data.polygons: p.material_index = 0
    mats = [o.data.materials[keep]]; o.data.materials.clear(); o.data.materials.append(mats[0])
    print('slot', s, len(o.data.polygons), 'tris')

# ---- rest-pose bbox of the baked helmet (world)
arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
h = slot_objs['helmet']; ev = h.evaluated_get(dg).to_mesh()
pts = [h.matrix_world @ v.co for v in ev.vertices]
lo = Vector(map(min, *pts)); hi = Vector(map(max, *pts)); h.evaluated_get(dg).to_mesh_clear()
ctr = (lo + hi) / 2; ext = hi - lo
print('baked helmet bbox', tuple(lo), tuple(hi), 'ext', tuple(ext))
# app helmet GLB extents (glTF units): width X 2.1085, height Y 2.14, length Z 2.82, faces -Z, centred on bbox
HW, HH, HL = 2.1085, 2.14, 2.82
sc = ext.x / HW * 1.02    # match the baked helmet's width (Meshy heads are tall: its Head-weighted region runs down into the collar)
headbone = arm.data.bones['mixamorig:Head']
mount = bpy.data.objects.new('HelmetMount', None); bpy.context.scene.collection.objects.link(mount)
mount.empty_display_size = 0.05
# world: centre on baked helmet (a touch lower so the chin bar meets the collar), rotate 180deg about Z (glTF: helmet faces -Z, driver faces +Z)
hc = Vector((ctr.x, ctr.y + 0.012, hi.z + 0.004 - HH * sc / 2))   # top of the livery helmet = top of the baked one
mount.matrix_world = Matrix.Translation(hc) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Diagonal((sc, sc, sc, 1))
mw = mount.matrix_world.copy()
mount.parent = arm; mount.parent_type = 'BONE'; mount.parent_bone = 'mixamorig:Head'
bpy.context.view_layer.update(); mount.matrix_world = mw
print('mount scale', sc)
# filler under the livery helmet (hidden in the app unless a non-baked helmet is worn): dark balaclava head + neck
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=hc + Vector((0, 0.0, -0.01)))
f = bpy.context.active_object; f.scale = (HW * sc * 0.36, HL * sc * 0.34, HH * sc * 0.40)
bpy.ops.object.transform_apply(scale=True)
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.056, depth=(hc.z - lo.z) + 0.02, location=(ctr.x, ctr.y + 0.025, (hc.z + lo.z) / 2 - 0.02))
n = bpy.context.active_object
# fire-suit collar ring: hides the ragged suit edge left where the baked helmet's faces were split off
bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=0.128, radius2=0.088, depth=0.075, location=(ctr.x, ctr.y + 0.012, lo.z + 0.068))
k = bpy.context.active_object
bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); n.select_set(True); k.select_set(True); bpy.context.view_layer.objects.active = f; bpy.ops.object.join()
f.name = f.data.name = 'Slot_helmet_under'
bm = bpy.data.materials.new('Mat_balaclava'); bm.use_nodes = True; P = bm.node_tree.nodes['Principled BSDF']
P.inputs['Base Color'].default_value = (0.025, 0.027, 0.032, 1); P.inputs['Roughness'].default_value = 0.85
f.data.materials.append(bm)
for p in f.data.polygons: p.use_smooth = True
fw = f.matrix_world.copy(); f.parent = arm; f.parent_type = 'BONE'; f.parent_bone = 'mixamorig:Head'; bpy.context.view_layer.update(); f.matrix_world = fw
arm.data.pose_position = 'POSE'

arm.animation_data_create(); arm.animation_data.action = None
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
for name, a in CLIPS.items():
    t = arm.animation_data.nla_tracks.new(); t.name = name; t.strips.new(name, int(a.frame_range[0]), a); t.mute = True
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb', '.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True, export_anim_single_armature=True,
    export_image_format='WEBP', export_image_quality=86, export_yup=True, export_apply=False, export_extras=False, export_morph=False,
    export_cameras=False, export_lights=False)
json.dump({'clips': {k: [CFG['clips'][k], list(a.frame_range)] for k, a in CLIPS.items()}, 'bakedHelmetBBox': [list(lo), list(hi)], 'mountScale': sc}, open(OUT.replace('.glb', '.json'), 'w'), indent=1)
print('EXPORTED', OUT)
