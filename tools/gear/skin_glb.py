# Add a mixamorig skin to a fitted attire GLB. Suit sleeves are authored arms-down; inverse binds
# are the A-pose so the driver's T-pose rest (arms out) lifts them onto the arm bones.
# No quantization, no meshopt, no texture changes.
import json, struct, sys
import numpy as np

kind, src, dst, bones_path = sys.argv[1:5]
bones = json.load(open(bones_path))['bones']

def glb_read(path):
    d = open(path, 'rb').read()
    ln = struct.unpack_from('<I', d, 12)[0]
    js = json.loads(d[20:20 + ln])
    bo = 20 + ln
    bl = struct.unpack_from('<I', d, bo)[0]
    return js, d[bo + 8:bo + 8 + bl]

def acc_array(js, buf, idx):
    a = js['accessors'][idx]
    bv = js['bufferViews'][a['bufferView']]
    off = (bv.get('byteOffset') or 0) + (a.get('byteOffset') or 0)
    ncomp = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    ct = a['componentType']
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[ct]
    count = a['count']
    raw = np.frombuffer(buf, dtype=dt, count=count * ncomp, offset=off).astype(np.float64)
    return raw.reshape(count, ncomp)

js, buf = glb_read(src)
prim = js['meshes'][0]['primitives'][0]
pos = acc_array(js, buf, prim['attributes']['POSITION']).copy()
N = len(pos)
names = [b['name'] for b in bones]
short = [n.split(':')[-1] for n in names]
idx = {s: i for i, s in enumerate(short)}

def Tpose(i):
    return np.array(bones[i]['world'], dtype=np.float64).reshape((4, 4), order='F')

def head(i):
    M = Tpose(i)
    return M[:3, 3].copy()

def normalize(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-8 else v

# --- where the sleeves and legs actually are on this (A-pose) mesh ---
def cluster(mask, q, low=True):
    sel = np.where(mask)[0]
    ys = pos[sel, 1]
    thr = np.quantile(ys, q)
    keep = ys < thr if low else ys > thr
    return pos[sel[keep]].mean(0)

Lsh, Rsh = head(idx['LeftArm']), head(idx['RightArm'])
hip_y = head(idx['Hips'])[1]
def sleeve_mask(sign):
    """Outer tube past the gap between torso and sleeve. The cut follows the mesh, per height."""
    sel = np.zeros(N, dtype=bool)
    side = pos[:, 0] * sign
    for y0 in np.arange(0.90, 1.50, 0.06):
        band = (np.abs(pos[:, 1] - y0) < 0.035) & (side > 0.04)
        if band.sum() < 40:
            continue
        xs = side[band]
        hist, edges = np.histogram(xs, bins=18)
        quiet = max(8, int(0.015 * band.sum()))
        inner_peak = int(np.argmax(hist[:9]))
        gap = np.where(hist < quiet)[0]
        gap = gap[gap > inner_peak]
        cut = float(edges[gap[0]]) if len(gap) else float(np.quantile(xs, 0.7))
        sel[band] = side[band] > cut
    return sel
Lcuff = Rcuff = Lelb = Relb = None
if kind == 'suit':
    Lcuff = cluster(sleeve_mask(1), 0.07, True)
    Rcuff = cluster(sleeve_mask(-1), 0.07, True)
    def bone_len(a, b):
        return float(np.linalg.norm(head(idx[a]) - head(idx[b])))
    up_l, fore_l = bone_len('LeftArm', 'LeftForeArm'), bone_len('LeftForeArm', 'LeftHand')
    ratio = up_l / (up_l + fore_l)
    def elbow_at(sh, cuff, sign):
        y = sh[1] + (cuff[1] - sh[1]) * ratio
        m = sleeve_mask(sign) & (np.abs(pos[:, 1] - y) < 0.035)
        return pos[m].mean(0) if m.sum() > 30 else sh + (cuff - sh) * ratio
    Lelb, Relb = elbow_at(Lsh, Lcuff, 1), elbow_at(Rsh, Rcuff, -1)
    print('CUFF_L', np.round(Lcuff, 3), 'ELB_L', np.round(Lelb, 3), 'SH', np.round(Lsh, 3))
    print('CUFF_R', np.round(Rcuff, 3), 'ELB_R', np.round(Relb, 3))

def frame(origin, toward, suit_len, driver_len, twist):
    """A-pose bone in the same space as the driver world matrices (0.01 scale, translation in metres).
    +Y points down the sleeve and is scaled so the suit's arm length lands on the driver's."""
    y = normalize(toward - origin)
    twist = normalize(twist)
    s = 0.01
    along = s * (suit_len / max(driver_len, 1e-4))
    x = twist - y * np.dot(twist, y)
    if np.linalg.norm(x) < 1e-4:
        x = np.cross(y, np.array([0.0, 0.0, 1.0]))
    x = normalize(x)
    z = normalize(np.cross(x, y))
    M = np.eye(4)
    M[:3, 0] = x * s
    M[:3, 1] = y * along
    M[:3, 2] = z * s
    M[:3, 3] = origin
    return M

A = [Tpose(i) for i in range(len(bones))]
def set_arm(side, sh, elb, cuff):
    sign = 1 if side == 'Left' else -1
    up_i, fo_i, ha_i = idx[side + 'Arm'], idx[side + 'ForeArm'], idx[side + 'Hand']
    twist = Tpose(up_i)[:3, 0]
    A[up_i] = frame(head(up_i), elb, np.linalg.norm(elb - sh), bone_len(side + 'Arm', side + 'ForeArm'), twist)
    A[fo_i] = frame(elb, cuff, np.linalg.norm(cuff - elb), bone_len(side + 'ForeArm', side + 'Hand'), Tpose(fo_i)[:3, 0])
    A[ha_i] = frame(cuff, cuff + normalize(cuff - elb) * 0.08, 0.08, 0.08, Tpose(ha_i)[:3, 0])
    # fingers stay with the hand so a stray weight cannot fling them
    direction = normalize(cuff - elb)
    for s, i in idx.items():
        if s.startswith(side + 'Hand') and s not in (side + 'Hand',):
            A[i] = frame(cuff + direction * 0.02, cuff + direction * 0.06, 0.04, 0.04, Tpose(i)[:3, 0])
if kind == 'suit':
    set_arm('Left', Lsh, Lelb, Lcuff)
    set_arm('Right', Rsh, Relb, Rcuff)

# segments used for weights, in the pose the vertices were authored in
ARM = {'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'}
SKIP = {'HeadTop_End', 'headfront'}
segs = []  # (a, b, bone index)
children = {b['parent']: [] for b in bones}
for b in bones:
    children.setdefault(b['parent'], []).append(b['name'])
byname = {b['name']: i for i, b in enumerate(bones)}
for i, b in enumerate(bones):
    s = short[i]
    fingers = any(k in s for k in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'))
    if s in SKIP or (kind != 'gloves' and fingers):
        continue
    if kind == 'gloves' and not any(k in s for k in ('ForeArm', 'Hand', 'Thumb', 'Index', 'Middle', 'Ring', 'Pinky')):
        continue
    if kind == 'boots' and not any(k in s for k in ('Leg', 'Foot', 'Toe')):
        continue
    origin = A[i][:3, 3]
    kids = [byname[n] for n in children.get(b['name'], []) if n in byname]
    if kids:
        tail = A[kids[0]][:3, 3]
    else:
        tail = origin + normalize(A[i][:3, 1]) * 0.04
    if np.linalg.norm(tail - origin) < 1e-4:
        tail = origin + np.array([0, 0.04, 0])
    segs.append((origin, tail, i))

def segdist(P, A0, B0):
    AB = B0 - A0
    d = float(np.dot(AB, AB)) or 1e-8
    t = np.clip((P - A0) @ AB / d, 0.0, 1.0)
    return np.linalg.norm(P - (A0 + t[:, None] * AB), axis=1)

SIG = 0.025 if kind == 'suit' else 0.012
K = len(segs)
sleeve_all = np.zeros(N, dtype=bool)
if kind == 'suit':
    sleeve_all = sleeve_mask(1) | sleeve_mask(-1)
    print('SLEEVE_VERTS', int(sleeve_all.sum()), 'cuff', np.round(Lcuff, 3), np.round(Rcuff, 3))
weights = np.zeros((N, 4), np.float32)
joints = np.zeros((N, 4), np.uint16)
for start in range(0, N, 80000):
    sl = pos[start:start + 80000]
    D = np.empty((len(sl), K), np.float32)
    for k, (a, b, _) in enumerate(segs):
        D[:, k] = segdist(sl, a, b)
    if kind == 'suit':
        arm_k = [k for k, s in enumerate(segs) if short[s[2]] in ARM]
        leg_k = [k for k, s in enumerate(segs) if short[s[2]] in ('LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg', 'LeftFoot', 'RightFoot')]
        sleeve = sleeve_all[start:start + len(sl)]
        D[np.ix_(sleeve, [k for k in range(K) if k not in arm_k])] += 0.5
        # the hanging cuff passes the waist; the torso must not bind to it
        D[np.ix_(~sleeve, arm_k)] += 1.0
        low = (sl[:, 1] < hip_y - 0.08) & (np.abs(sl[:, 0]) < 0.14) & ~sleeve
        D[np.ix_(low, [k for k in range(K) if k not in leg_k])] += 0.08
    part = np.argpartition(D, 4, axis=1)[:, :4]
    rows = np.arange(len(sl))[:, None]
    dd = D[rows, part]
    ww = np.exp(-dd / SIG).astype(np.float64)
    ww /= ww.sum(1, keepdims=True).clip(1e-8)
    weights[start:start + len(sl)] = ww.astype(np.float32)
    joints[start:start + len(sl)] = np.array([segs[k][2] for k in part.ravel()], np.uint16).reshape(part.shape)
print('WEIGHTED', N)

# hem: keep the ankle cuff on the shin, not the foot, so it does not bunch when the foot pitches
if kind == 'suit':
    foot_y = min(head(idx['LeftFoot'])[1], head(idx['RightFoot'])[1])
    hem = pos[:, 1] < foot_y + 0.045
    for side, leg_n, foot_n in (('Left', 'LeftLeg', 'LeftFoot'), ('Right', 'RightLeg', 'RightFoot')):
        m = hem & (pos[:, 0] * (1 if side == 'Left' else -1) > -0.02)
        li, fi = idx[leg_n], idx[foot_n]
        # put the leg bone in slot 0
        joints[m, 0] = li
        weights[m, 0] = 0.85
        joints[m, 1] = fi
        weights[m, 1] = 0.15
        weights[m, 2:] = 0
        joints[m, 2:] = li

invA = np.stack([np.linalg.inv(M) for M in A]).astype(np.float32)  # 64,4,4

# T-pose positions. Faces that stretch into armpit sheets (edge > 2.5 cm) are the webbing
# between the sleeve and the torso; dropping them leaves the suit surface intact.
sk = None
if kind == 'suit':
    sk = np.zeros_like(pos)
    Tm = [Tpose(i).astype(np.float64) for i in range(len(bones))]
    for slot in range(4):
        for i in range(len(bones)):
            m = joints[:, slot] == i
            if not np.any(m):
                continue
            ww = weights[m, slot].astype(np.float64)
            local = (invA[i].astype(np.float64) @ np.c_[pos[m], np.ones(m.sum())].T).T[:, :3]
            world = (Tm[i] @ np.c_[local, np.ones(len(local))].T).T[:, :3]
            sk[m] += world * ww[:, None]
    ia = js['accessors'][prim['indices']]
    ibv = js['bufferViews'][ia['bufferView']]
    ioff = (ibv.get('byteOffset') or 0) + (ia.get('byteOffset') or 0)
    idt = {5123: np.uint16, 5125: np.uint32}[ia['componentType']]
    tris = np.frombuffer(buf, dtype=idt, count=ia['count'], offset=ioff).reshape(-1, 3).astype(np.int64)
    tri = sk[tris]
    elen = np.maximum.reduce([
        np.linalg.norm(tri[:, 0] - tri[:, 1], axis=1),
        np.linalg.norm(tri[:, 1] - tri[:, 2], axis=1),
        np.linalg.norm(tri[:, 2] - tri[:, 0], axis=1),
    ])
    # only the armpit sheets (above the hip). Leg faces stay, even if a knee edge runs long.
    above = sk[tris].mean(axis=1)[:, 1] > 1.05
    keep = ~((elen >= 0.025) & above)
    print('WEBBING_FACES', int((~keep).sum()), 'of', len(keep))
    new_idx = np.ascontiguousarray(tris[keep], dtype=np.uint32)
    # point the index accessor at a new buffer view appended below
    prim['_new_index'] = new_idx
if len(sys.argv) > 5 and sys.argv[5] != '-' and sk is not None:
    outp = sys.argv[5]
    # binary ply
    with open(outp, 'wb') as f:
        header = f'ply\nformat binary_little_endian 1.0\nelement vertex {N}\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
        f.write(header.encode())
        f.write(sk.astype(np.float32).tobytes())
    print('BAKED', outp, 'span', np.round(sk.min(0), 3), np.round(sk.max(0), 3))

# --- write skinned glb ---
joints_bytes = joints.astype(np.uint16).tobytes()
weights_bytes = weights.astype(np.float32).tobytes()
ibm_bytes = np.ascontiguousarray(invA.reshape(len(bones), 16)).tobytes()  # row-major; glTF wants column-major
# invA was built from column-major matrices via numpy reshape F then linalg.inv which returns a normal C matrix.
# Store column-major:
ibm = np.stack([np.linalg.inv(M).T for M in A]).astype(np.float32)  # rows are glTF columns? 
# M is a proper math matrix (translation in column 3). glTF stores column-major, so flatten order='F'.
ibm_bytes = np.ascontiguousarray(np.stack([np.linalg.inv(M) for M in A]).astype(np.float32)).reshape(len(bones), 4, 4)
ibm_bytes = np.ascontiguousarray(np.transpose(ibm_bytes, (0, 2, 1))).tobytes()  # to column-major per matrix

def pad(n):
    return (4 - n % 4) % 4
base = len(buf)
pad0 = pad(base)
j_off = base + pad0
w_off = j_off + len(joints_bytes)
w_off += pad(w_off)
i_off = w_off + len(weights_bytes)
i_off += pad(i_off)
blob = buf + b'\x00' * pad0 + joints_bytes + b'\x00' * (w_off - (j_off + len(joints_bytes))) + weights_bytes + b'\x00' * (i_off - (w_off + len(weights_bytes))) + ibm_bytes
# rebuild offsets relative to the new buffer. The padding math above is messy if pad() of w_off uses absolute. Let me just concatenate cleanly.
new_idx = prim.pop('_new_index', None)
parts = [buf]
def align(parts):
    n = sum(len(p) for p in parts)
    if n % 4:
        parts.append(b'\x00' * (4 - n % 4))
    return sum(len(p) for p in parts)
align(parts)
j_off = align(parts)
parts.append(joints_bytes)
align(parts)
w_off = sum(len(p) for p in parts)
parts.append(weights_bytes)
align(parts)
i_off = sum(len(p) for p in parts)
parts.append(np.ascontiguousarray(np.transpose(np.stack([np.linalg.inv(M) for M in A]).astype(np.float32), (0, 2, 1))).tobytes())
idx_off = None
if new_idx is not None:
    align(parts)
    idx_off = sum(len(p) for p in parts)
    parts.append(new_idx.tobytes())
blob = b''.join(parts)

js['buffers'][0]['byteLength'] = len(blob)
bv = js['bufferViews']
acc = js['accessors']
def add_view(off, length, stride=None):
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': length}
    if stride:
        v['byteStride'] = stride
    bv.append(v)
    return len(bv) - 1
jv = add_view(j_off, len(joints_bytes), 8)
wv = add_view(w_off, N * 16, 16)
iv = add_view(i_off, len(bones) * 64)
def add_acc(view, comp, typ, count, **extra):
    a = {'bufferView': view, 'componentType': comp, 'count': count, 'type': typ}
    a.update(extra)
    acc.append(a)
    return len(acc) - 1
ja = add_acc(jv, 5123, 'VEC4', N)
wa = add_acc(wv, 5126, 'VEC4', N)
ia = add_acc(iv, 5126, 'MAT4', len(bones))
prim['attributes']['JOINTS_0'] = ja
prim['attributes']['WEIGHTS_0'] = wa
if new_idx is not None:
    iview = add_view(idx_off, new_idx.nbytes)
    ia_i = prim['indices']
    js['accessors'][ia_i]['bufferView'] = iview
    js['accessors'][ia_i]['componentType'] = 5125
    js['accessors'][ia_i]['count'] = int(new_idx.size)
    js['accessors'][ia_i].pop('byteOffset', None)

# nodes: 0 mesh, 1 armature, 2.. bones
arm_i = 1
bone_node = [2 + i for i in range(len(bones))]
js['nodes'][0]['skin'] = 0
children_of = {i: [] for i in range(len(bones))}
root_bones = []
for i, b in enumerate(bones):
    p = b['parent']
    if p in byname:
        children_of[byname[p]].append(bone_node[i])
    else:
        root_bones.append(bone_node[i])
# The driver armature is rotated onto Y-up and scaled 0.01 (Mixamo is in centimetres).
# Bone locals stay in that space so their world matrices match driver_158. The mesh is
# already in metres, so it must NOT inherit the 0.01 scale.
new_nodes = [{
    'name': 'Armature',
    'rotation': [0.7071068286895752, 0, 0, 0.7071068286895752],
    'scale': [0.01, 0.01, 0.01],
    'children': root_bones,
}]
for i, b in enumerate(bones):
    node = {
        'name': b['name'],
        'translation': [float(x) for x in b['translation']],
        'rotation': [float(x) for x in b['rotation']],
        'scale': [float(x) for x in b['scale']],
    }
    if children_of[i]:
        node['children'] = children_of[i]
    new_nodes.append(node)
js['nodes'] = [js['nodes'][0]] + new_nodes
js['scenes'][0]['nodes'] = [0, arm_i]
js['skins'] = [{
    'name': 'Driver',
    'inverseBindMatrices': ia,
    'joints': bone_node,
    'skeleton': arm_i,
}]
# mesh node is 0, armature is 1. Armature children include 0. Good.

out = json.dumps(js, separators=(',', ':')).encode()
padj = (4 - len(out) % 4) % 4
out += b' ' * padj
total = 12 + 8 + len(out) + 8 + len(blob)
chunk = b'glTF' + struct.pack('<II', 2, total)
chunk += struct.pack('<I', len(out)) + b'JSON' + out
chunk += struct.pack('<I', len(blob)) + b'BIN\x00' + blob
open(dst, 'wb').write(chunk)
print('SKINNED', dst, len(chunk))
