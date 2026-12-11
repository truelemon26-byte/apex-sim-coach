# Recolour mask for a Meshy attire texture: R = main, G = panel, B = accent weight (soft k-means in Lab on the base colour).
# The app's shader does rgb' = mix(rgb, colour * lum(rgb)/ref[ch], weight) in linear light; refs are printed as JSON.
# usage: python3 attire_mask.py <base.png> <out_mask.webp> [k=5]
import sys, json
import numpy as np
from PIL import Image
def srgb2lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
src, out = sys.argv[1], sys.argv[2]; K = int(sys.argv[3]) if len(sys.argv) > 3 else 7
im = Image.open(src).convert('RGB').resize((512, 512), Image.LANCZOS)
rgb = np.asarray(im).astype(np.float32) / 255
def to_lab(c):
    l = srgb2lin(c); xyz = l @ np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]], np.float32).T
    xyz /= np.array([0.9505, 1.0, 1.089], np.float32)
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
lab = to_lab(rgb)
X = lab.reshape(-1, 3); rng = np.random.default_rng(7)
used = np.ones(len(X), bool)
# Meshy atlases pad unused UV space with flat fill: ignore the exact most-common colour if it covers > 20%
vals, counts = np.unique((rgb.reshape(-1, 3) * 255).astype(np.uint8), axis=0, return_counts=True)
if counts.max() > 0.2 * len(X): used &= ~np.all((rgb.reshape(-1, 3) * 255).astype(np.uint8) == vals[counts.argmax()], axis=1)
S = X[used][rng.choice(used.sum(), 20000, replace=False)]
C = S[rng.choice(len(S), K, replace=False)]
for _ in range(30):
    d = ((S[:, None, :] - C[None]) ** 2).sum(-1); a = d.argmin(1)
    C = np.array([S[a == k].mean(0) if (a == k).any() else C[k] for k in range(K)])
d = np.sqrt(((X[:, None, :] - C[None]) ** 2).sum(-1)); a = d.argmin(1)
share = np.array([(a[used] == k).mean() for k in range(K)])
# merge near-duplicate clusters (two shades of the same black/white) so the three channels are three distinct colours
groups = [[k] for k in np.argsort(-share)]
merged = True
while merged:
    merged = False
    for i in range(len(groups)):
        for j in range(i + 1, len(groups)):
            if min(np.linalg.norm(C[p] - C[q]) for p in groups[i] for q in groups[j]) < 12:
                groups[i] += groups.pop(j); merged = True; break
        if merged: break
gshare = [sum(share[k] for k in g) for g in groups]
order = [groups[i] for i in np.argsort(-np.array(gshare))[:3]]
mask = np.zeros((len(X), 3), np.float32)
for ch, g in enumerate(order):
    rest = [k for k in range(K) if k not in g]
    own = d[:, g].min(1); other = d[:, rest].min(1) if rest else own + 100
    mask[:, ch] = np.clip((other - own) / 8.0 + 0.5, 0, 1) * used
mask = mask.reshape(512, 512, 3)
Image.fromarray((mask * 255).astype(np.uint8)).save(out, 'WEBP', quality=90)
lum = srgb2lin(rgb) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
refs = []
for ch in range(3):
    sel = mask[..., ch] > 0.8
    refs.append(round(float(np.median(lum[sel])), 5) if sel.sum() > 200 else 0.5)
print(json.dumps({'refs': refs, 'share': [round(float(sum(share[k] for k in g)), 3) for g in order], 'colours': ['#%02x%02x%02x' % tuple(int(x) for x in (rgb.reshape(-1, 3)[a == g[0]].mean(0) * 255)) for g in order]}))
