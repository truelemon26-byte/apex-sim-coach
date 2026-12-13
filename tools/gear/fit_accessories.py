# Place the Ferrari gloves, Sparco boots and starter helmet on driver_158. No decimation.
import bpy, sys, os, json
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
KIND, SRC, OUT, BONES = argv[:4]  # kind: glove-l, glove-r, boots, helmet
with open(BONES) as f:
    bones = json.load(f)['bones']

def g2b(p):
    x, y, z = p
    return np.array([x, -z, y], dtype=np.float64)
by = {b['name'].split(':')[-1]: g2b(b['world'][12:15]) for b in bones}

def norm(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-8 else v

def load(fbx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=fbx)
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
    co = np.empty(len(me.vertices) * 3, dtype=np.float64)
    me.vertices.foreach_get('co', co)
    return o, me, co.reshape(-1, 3)

def put(me, co):
    me.vertices.foreach_set('co', np.ascontiguousarray(co, dtype=np.float64).reshape(-1))
    me.update()

def export(o, path):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_skins=False, export_animations=False, export_morph=False, export_image_format='AUTO',
        export_draco_mesh_compression_enable=False, export_yup=True)

def materials_from_scan(me, folder):
    # FBX already brought the textures. Do not rescale them.
    for p in me.polygons:
        p.use_smooth = True

if KIND.startswith('glove'):
    side = 'Left' if KIND.endswith('l') else 'Right'
    sign = 1 if side == 'Left' else -1
    o, me, co = load(SRC)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    # Fingers are +Z, cuff is -Z. Palm of the left scan faces -Y; the right scan's back faces -Y.
    z0, z1 = float(co[:, 2].min()), float(co[:, 2].max())
    # Fingertips are the top, the cuff the bottom. The wrist is where the hand gets wider than the cuff.
    tip = co[co[:, 2] > z0 + 0.96 * (z1 - z0)].mean(0)
    # whole glove (fingertip to end of gauntlet) becomes 0.30 m: 0.22 m of hand + a short cuff
    scale = 0.30 / max(z1 - z0, 1e-4)
    wrist_z = z0 + 0.38 * (z1 - z0)
    wrist = np.array([np.median(co[np.abs(co[:, 2] - wrist_z) < 0.02 * (z1 - z0), 0]),
                      np.median(co[np.abs(co[:, 2] - wrist_z) < 0.02 * (z1 - z0), 1]), wrist_z])
    hand = by[side + 'Hand']
    finger = norm(by[side + 'HandMiddle4'] - hand)
    co = (co - wrist) * scale
    # rotate +Z (fingers) onto the finger direction
    src_dir = np.array([0.0, 0.0, 1.0])
    # Rodrigues
    a, b = src_dir, finger
    v = np.cross(a, b); c = float(np.dot(a, b)); s = np.linalg.norm(v)
    if s < 1e-6:
        R = np.eye(3) if c > 0 else np.diag([1.0, -1.0, -1.0])
    else:
        K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]) / s
        R = np.eye(3) + K * s + K @ K * (1 - c)
    co = co @ R.T
    # palm: left scan palm is -Y, right scan palm is +Y (its back faced the camera)
    palm = R @ np.array([0.0, -1.0 if side == 'Left' else 1.0, 0.0])
    thumb = norm(by[side + 'HandThumb1'] - hand)
    want = norm(np.cross(finger, thumb))
    if np.dot(palm, want) < 0:
        # 180 about the finger axis
        K = np.array([[0, -finger[2], finger[1]], [finger[2], 0, -finger[0]], [-finger[1], finger[0], 0]])
        R2 = np.eye(3) + 2 * (K @ K)  # 180 deg
        co = co @ R2.T
        print('PALM_FLIP', side)
    co += hand
    put(me, co)
    materials_from_scan(me, '')
    export(o, OUT)
    print('GLOVE', side, 'tris', tris, 'scale', round(scale, 4))

elif KIND == 'boots':
    o, me, co = load(SRC)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    # pair, sole toward -Z, length along Y, split by X
    for sign, side in ((1, 'Left'), (-1, 'Right')):
        m = co[:, 0] * sign > 0
        part = co[m]
        y0, y1 = part[:, 1].min(), part[:, 1].max()
        z0, z1 = part[:, 2].min(), part[:, 2].max()
        toe_end = part[part[:, 1] < y0 + 0.08 * (y1 - y0)].mean(0) if y1 > y0 else part.mean(0)
        # side view had the toe to the left; confirm by which end is lower (the toe/sole front)
        heel = part[part[:, 1] > y1 - 0.15 * (y1 - y0)].mean(0)
        foot, toe = by[side + 'Foot'], by[side + 'ToeBase']
        # scale length to ~0.27 m and height so the collar sits just above the ankle
        sl = 0.27 / max(y1 - y0, 1e-4)
        sh = 0.15 / max(z1 - z0, 1e-4)
        part = part.copy()
        part[:, 0] = (part[:, 0] - part[:, 0].mean()) * sl + foot[0]
        part[:, 1] = (part[:, 1] - (y0 + y1) / 2) * sl + (foot[1] + toe[1]) / 2
        part[:, 2] = (part[:, 2] - z0) * sh + 0.02
        co[m] = part
    put(me, co)
    materials_from_scan(me, '')
    export(o, OUT)
    print('BOOTS tris', tris)

elif KIND == 'helmet':
    o, me, co = load(SRC)
    tris = sum(len(p.vertices) - 2 for p in me.polygons)
    # visor faces -Y (front camera). Scale the width to 0.26 m and sit it on the head.
    ext = co.max(0) - co.min(0)
    width = float(max(ext[0], ext[1]))
    # leave it centred; HELMET_FIT scales this shell onto the head (same path as the other 11)
    centre = (co.max(0) + co.min(0)) / 2
    co = co - centre
    put(me, co)
    export(o, OUT)
    print('HELMET tris', tris, 'width', round(width, 4), 'fit_scale', round(0.26 / width, 5))
