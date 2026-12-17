# Fit one unrigged Meshy overalls FBX onto driver_158's rest pose.
# Geometry stays at the scan's triangle count except faces that stretch into armpit/crotch
# webbing (those edges are deleted). Textures are the original PNGs, unmodified.
import bpy, sys, os, json
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
FBX, OUT, BASE, NORMAL, ROUGH, METAL, BONES_JSON, PREVIEW = argv[:8]

with open(BONES_JSON) as f:
    BONES = json.load(f)['bones']

def gltf_to_bl(p):
    x, y, z = p
    return np.array([x, -z, y], dtype=np.float64)

by = {b['name'].split(':')[-1]: gltf_to_bl(b['world'][12:15]) for b in BONES}
HIP = (by['LeftUpLeg'] + by['RightUpLeg']) / 2
SHOULDER_L, SHOULDER_R = by['LeftArm'], by['RightArm']
HAND_L, HAND_R = by['LeftHand'], by['RightHand']
FOOT_L, FOOT_R = by['LeftFoot'], by['RightFoot']
NECK, HEAD = by['Neck'], by['Head']
KNEE_L, KNEE_R = by['LeftLeg'], by['RightLeg']
# ankle hem sits on the foot bone; collar top meets the neck under the jaw
ANKLE_Z = float((FOOT_L[2] + FOOT_R[2]) / 2)
COLLAR_Z = float(HEAD[2] - 0.02)
HIP_Z = float(HIP[2])
SHOULDER_Z = float((SHOULDER_L[2] + SHOULDER_R[2]) / 2)

def norm(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-8 else v

def segdist(P, A, B):
    AB = B - A
    d = float(np.dot(AB, AB)) or 1e-8
    t = np.clip((P - A) @ AB / d, 0, 1)
    return np.linalg.norm(P - (A + t[:, None] * AB), axis=1)

def rotation_between(a, b):
    a, b = norm(a), norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c > 0.9995:
        return np.eye(3)
    if c < -0.9995:
        axis = norm(np.cross(a, np.array([1.0, 0, 0])))
        if np.linalg.norm(axis) < 0.1:
            axis = norm(np.cross(a, np.array([0, 1.0, 0])))
        return rotation_axis(axis, np.pi)
    s = np.linalg.norm(v)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k * ((1 - c) / (s * s))

def rotation_axis(axis, ang):
    a = norm(axis)
    x, y, z = a
    c, s = np.cos(ang), np.sin(ang)
    C = 1 - c
    return np.array([
        [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
        [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
        [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
    ])

def apply_R(P, origin, R, w):
    d = P - origin
    rot = d @ R.T
    return origin + d * (1 - w)[:, None] + rot * w[:, None]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = o.data
tris_in = sum(len(p.vertices) - 2 for p in me.polygons)
co = np.empty(len(me.vertices) * 3, dtype=np.float64)
me.vertices.foreach_get('co', co)
co = co.reshape(-1, 3)
z0, z1 = float(np.quantile(co[:, 2], 0.002)), float(np.quantile(co[:, 2], 0.998))
H = z1 - z0
# centre the garment on X and on its own depth
co[:, 0] -= np.median(co[:, 0])
co[:, 1] -= np.median(co[:, 1])
# A-pose overalls. Pin hem, hip, shoulder and collar on Z (the scan's proportions
# are not the driver's) and scale X/Y so the hip matches the driver's pelvis.
# Arms stay down; skinning lifts them. No triangles are deleted.
suit_hip = z0 + 0.52 * H
hip_band = np.abs(co[:, 2] - suit_hip) < 0.035 * H
# Chest, not the hip: the cuffs hang at the hip and would be measured as the torso.
chest = np.abs(co[:, 2] - (z0 + 0.70 * H)) < 0.04 * H
xs = np.abs(co[chest, 0]) if chest.sum() > 50 else np.abs(co[:, 0])
torso_half = float(np.quantile(xs, 0.35))
sxy = 0.15 / max(torso_half, 1e-4)
co[:, 0] *= sxy
co[:, 1] *= sxy
# depth of the hip onto the driver
co[:, 1] += float(HIP[1] - np.median(co[hip_band, 1] if hip_band.any() else co[:, 1]))
zn = (co[:, 2] - z0) / H
anchors = np.array([0.0, 0.46, 0.52, 0.78, 1.0])  # hem, crotch, hip, shoulder, collar
targets = np.array([ANKLE_Z, (ANKLE_Z + HIP_Z) * 0.55, HIP_Z, SHOULDER_Z, COLLAR_Z])
co[:, 2] = np.interp(zn, anchors, targets)
crotch_z_suit = float(targets[1])
scale = sxy

me.vertices.foreach_set('co', np.ascontiguousarray(co, dtype=np.float64).reshape(-1))
me.update()
tris_out = sum(len(p.vertices) - 2 for p in me.polygons)
stats = {
    'tris_in': tris_in, 'tris_out': tris_out, 'scale_xy': round(float(sxy), 4),
    'z': [round(float(co[:, 2].min()), 3), round(float(co[:, 2].max()), 3)],
    'x': [round(float(co[:, 0].min()), 3), round(float(co[:, 0].max()), 3)],
    'collar_target': round(COLLAR_Z, 3), 'ankle_target': round(ANKLE_Z, 3),
    'shoulder_z': round(SHOULDER_Z, 3), 'hip_z': round(HIP_Z, 3),
}
print('STATS', json.dumps(stats))

# material — original PNGs, no rescale
mat = bpy.data.materials.new('Scan')
mat.use_nodes = True
mat.use_backface_culling = False
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
def tex(path, cs, name):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = cs
    im.name = name
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = im
    n.name = name
    return n
nt.links.new(tex(BASE, 'sRGB', 'baseColor').outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(tex(METAL, 'Non-Color', 'metallic').outputs['Color'], bsdf.inputs['Metallic'])
nt.links.new(tex(ROUGH, 'Non-Color', 'roughness').outputs['Color'], bsdf.inputs['Roughness'])
nmap = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tex(NORMAL, 'Non-Color', 'normal').outputs['Color'], nmap.inputs['Color'])
nt.links.new(nmap.outputs['Normal'], bsdf.inputs['Normal'])
me.materials.clear()
me.materials.append(mat)
for p in me.polygons:
    p.use_smooth = True

if PREVIEW != '-':
    marks = [SHOULDER_L, SHOULDER_R, HAND_L, HAND_R, FOOT_L, FOOT_R, NECK, HEAD, HIP, KNEE_L, KNEE_R, by['LeftForeArm'], by['RightForeArm']]
    for i, pt in enumerate(marks):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, location=tuple(float(x) for x in pt), segments=8, ring_count=6)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x = 480
    sc.render.resolution_y = 860
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.05
    for name, dv in [('front', (0, -1, 0)), ('side', (1, 0, 0))]:
        dv = Vector(dv)
        cam.location = Vector((0, 0, 0.95)) + dv * 4
        cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{PREVIEW}_{name}.png'
        bpy.ops.render.render(write_still=True)

bpy.ops.object.select_all(action='DESELECT')
o.select_set(True)
bpy.context.view_layer.objects.active = o
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', use_selection=True, export_apply=True,
    export_skins=False, export_animations=False, export_morph=False,
    export_image_format='AUTO', export_draco_mesh_compression_enable=False,
    export_yup=True, export_materials='EXPORT',
)
print('EXPORTED', OUT, os.path.getsize(OUT))
