"""Procedural helmet livery painter.
Each livery is a function of the 3D surface position (baked per texel from the UV layout),
so stripes and panels are continuous across UV seams by construction.
Usage: python paint.py <livery_key|all> <S> <outdir_root>
"""
import numpy as np, sys, os, json, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage

W = '/workspace/helmet-livery/work'
PACK = W + '/pack'
FONTS = '/usr/share/fonts/truetype/sand-box/google/'
F_NUM = FONTS + 'Barlow Condensed/BarlowCondensed-BlackItalic.ttf'
F_MONO = FONTS + 'Chakra Petch/ChakraPetch-BoldItalic.ttf'
F_TXT = FONTS + 'Chakra Petch/ChakraPetch-SemiBold.ttf'

def hexc(h, a=None):
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t*t*(3-2*t)

AA = 0.006  # anti-alias width in world units (~3 texels at 4K)
def inside(sdf, aa=AA):  # sdf<0 inside
    return np.clip(0.5 - sdf/aa, 0, 1)

def hash3(ix, iy, iz, seed=0):
    h = (ix*73856093) ^ (iy*19349663) ^ (iz*83492791) ^ (seed*2654435761)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) & 0xffffff) / float(0xffffff)

def vnoise(P, scale, seed=0):
    q = P*scale; i = np.floor(q).astype(np.int64); f = q - i
    f = f*f*(3-2*f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1-f[:, 0])*(f[:, 1] if dy else 1-f[:, 1])*(f[:, 2] if dz else 1-f[:, 2])
                out = out + w*hash3(i[:, 0]+dx, i[:, 1]+dy, i[:, 2]+dz, seed)
    return out

def fbm(P, scale, oct=4, seed=0):
    a, s, t = 0.5, scale, 0
    for o in range(oct):
        t = t + a*vnoise(P, s, seed+o); a *= 0.5; s *= 2.03
    return t

# ---------------------------------------------------------------- decals
def text_img(txt, font, size, fill=(255, 255, 255, 255), pad=0.12, stroke=0, stroke_fill=None, track=0):
    f = ImageFont.truetype(font, size)
    bb = f.getbbox(txt, stroke_width=stroke)
    w, h = bb[2]-bb[0], bb[3]-bb[1]
    p = int(size*pad)
    im = Image.new('RGBA', (w+2*p + track*len(txt), h+2*p), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if track:
        x = p - bb[0]
        for ch in txt:
            d.text((x, p-bb[1]), ch, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
            x += f.getlength(ch) + track
    else:
        d.text((p-bb[0], p-bb[1]), txt, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    return im

def monogram(fg, bg=None, ring=None, size=1024, style='hex'):
    """Liam Gate 'LG' monogram: italic letters inside a hexagon badge."""
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = size/2; R = size*0.47
    pts = [(c + R*math.cos(math.radians(a)), c + R*math.sin(math.radians(a))*0.92) for a in range(30, 390, 60)]
    if bg is not None: d.polygon(pts, fill=bg)
    if ring is not None:
        d.line(pts + [pts[0]], fill=ring, width=int(size*0.035), joint='curve')
        R2 = R*0.86
        pts2 = [(c + R2*math.cos(math.radians(a)), c + R2*math.sin(math.radians(a))*0.92) for a in range(30, 390, 60)]
        d.line(pts2 + [pts2[0]], fill=ring, width=int(size*0.012), joint='curve')
    t = text_img('LG', F_MONO, int(size*0.50), fill=fg, pad=0.02)
    t = t.resize((int(t.width*0.95), int(t.height*0.95)), Image.LANCZOS)
    im.alpha_composite(t, (int(c - t.width/2), int(c - t.height/2)))
    return im

def number_panel(num, panel, ink, outline=None, w=900, h=640, r=110, font=F_NUM, slant=True):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if outline is not None:
        d.rounded_rectangle((0, 0, w-1, h-1), r, fill=outline)
        d.rounded_rectangle((18, 18, w-19, h-19), r-18, fill=panel)
    else:
        d.rounded_rectangle((0, 0, w-1, h-1), r, fill=panel)
    t = text_img(num, font, int(h*0.95), fill=ink, pad=0.0)
    s = min((w*0.80)/t.width, (h*0.78)/t.height); t = t.resize((int(t.width*s), int(t.height*s)), Image.LANCZOS)
    im.alpha_composite(t, (int(w/2 - t.width/2), int(h/2 - t.height/2)))
    return im

def roundel(num, disc, ink, ring, size=900, font=F_NUM):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, size-1, size-1), fill=ring); k = int(size*0.045)
    d.ellipse((k, k, size-1-k, size-1-k), fill=disc)
    t = text_img(num, font, int(size*0.8), fill=ink, pad=0.0)
    s = min((size*0.62)/t.width, (size*0.62)/t.height); t = t.resize((int(t.width*s), int(t.height*s)), Image.LANCZOS)
    im.alpha_composite(t, (int(size/2 - t.width/2), int(size/2 - t.height/2)))
    return im

def sample_decal(img, u, v, u0, v0, width, rot=0.0):
    """Sample an RGBA decal centred at (u0,v0) world units, width in world units. returns rgb(N,3), a(N)."""
    a = np.asarray(img).astype(np.float32)/255
    h, w = a.shape[:2]; height = width*h/w
    du, dv = u-u0, v-v0
    if rot:
        cr, sr = math.cos(rot), math.sin(rot); du, dv = du*cr + dv*sr, -du*sr + dv*cr
    px = (du/width + 0.5)*w - 0.5; py = (0.5 - dv/height)*h - 0.5
    ok = (px > -2) & (px < w+1) & (py > -2) & (py < h+1)
    rgb = np.zeros((len(u), 3), np.float32); al = np.zeros(len(u), np.float32)
    if ok.any():
        coords = np.stack([py[ok], px[ok]])
        for ch in range(4):
            val = ndimage.map_coordinates(a[..., ch]*(a[..., 3] if ch < 3 else 1), coords, order=1, mode='constant')
            if ch < 3: rgb[ok, ch] = val
            else: al[ok] = val
        rgb[ok] /= np.maximum(al[ok, None], 1e-4)
    return rgb, al

class Canvas:
    def __init__(s, P, N):
        N = N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        s.P, s.N = P, N
        s.x, s.y, s.z = P[:, 0], P[:, 1], P[:, 2]
        n = len(P)
        s.col = np.ones((n, 3), np.float32)
        s.metal = np.zeros(n, np.float32); s.rough = np.full(n, 0.25, np.float32)
        s.coat = np.ones(n, np.float32); s.flake = np.zeros(n, np.float32)
    def lay(s, m, col=None, metal=None, rough=None, coat=None, flake=None):
        m = np.clip(m, 0, 1)
        if col is not None:
            col = np.asarray(col, np.float32)
            s.col = s.col*(1-m[:, None]) + (col if col.ndim == 2 else col[None])*m[:, None]
        for k, v in (('metal', metal), ('rough', rough), ('coat', coat), ('flake', flake)):
            if v is not None:
                setattr(s, k, getattr(s, k)*(1-m) + np.asarray(v, np.float32)*m)
    def side_decal(s, img, y0, v0, width, rot=0.0, both=True, nmin=0.35):
        # same world position on both sides; reading direction flips so text is never mirrored
        sgn = np.sign(s.x); u = sgn*(s.y - y0); v = s.z
        rgb, a = sample_decal(img, u, v, 0.0, v0, width, rot)
        a = a*ss(nmin-0.1, nmin+0.05, np.abs(s.N[:, 0]))*(np.abs(s.x) > 0.3)
        s.lay(a, rgb, metal=0.0, rough=0.2, flake=0.0)
        return a
    def rear_decal(s, img, u0, v0, width, nmin=0.3, **kw):
        rgb, a = sample_decal(img, s.x, s.z, u0, v0, width)
        a = a*ss(nmin-0.1, nmin+0.05, -s.N[:, 1])*(s.y < -0.4)
        s.lay(a, rgb, **({'metal': 0.0, 'rough': 0.2, 'flake': 0.0} | kw))
        return a
    def top_decal(s, img, u0, v0, width, nmin=0.5):
        # seen from above with front at the top of the image: u=x, v=y
        rgb, a = sample_decal(img, s.x, s.y, u0, v0, width)
        a = a*ss(nmin-0.1, nmin+0.05, s.N[:, 2])
        s.lay(a, rgb, metal=0.0, rough=0.2, flake=0.0)
        return a

# ------------------------------------------------------------- shared fields
def lower_band_sdf(c, h=0.0):
    """Signed distance-ish to a line around the lower shell that rises from the chin towards the neck.
    <0 below the line."""
    # base line: z = -0.30 at the chin (y=1.4) rising to -0.05 by the ears, then down to -0.45 at rear neck
    y = c.y
    zl = np.interp(y, [-1.5, -1.0, -0.3, 0.4, 1.0, 1.5], [-0.40, -0.30, -0.02, 0.02, -0.12, -0.30]) + h
    return c.z - zl

def carbon(c, scale=0.045, base=(0.030, 0.031, 0.034), hi=(0.085, 0.088, 0.095)):
    """Triplanar 2x2 twill carbon-effect. Returns rgb, rough."""
    P, N = c.P, np.abs(c.N)**4; N = N/N.sum(1, keepdims=True)
    acc = 0; racc = 0
    for (a, b), w in (((1, 2), N[:, 0]), ((0, 2), N[:, 1]), ((0, 1), N[:, 2])):
        A = (P[:, a]+P[:, b])/scale; B = (P[:, a]-P[:, b])/scale   # 45deg weave
        i = np.floor(A); j = np.floor(B)
        dirA = ((i + j) % 4) < 2
        fa = A - i; fb = B - j
        across = np.where(dirA, fb, fa)
        along = np.where(dirA, fa, fb)
        tow = np.sin(np.pi*np.clip(across, 0, 1))**0.6           # rounded tow profile
        sheen = np.where(dirA, 1.0, 0.35)*tow*(0.85+0.15*np.sin(along*np.pi*12))
        acc = acc + w*sheen; racc = racc + w*np.where(dirA, 0.22, 0.32)
    t = acc[:, None]
    rgb = np.asarray(base)[None]*(1-t) + np.asarray(hi)[None]*t
    return rgb.astype(np.float32), racc

def gold_leaf(c, cell=0.07, seed=5):
    """Gold leaf: smooth burnished gold with soft low-frequency tone drift and faint leaf-overlap creases."""
    P = c.P
    n = fbm(P, 4.0, 4, seed); n2 = fbm(P, 22.0, 3, seed+3)
    # faint creases: thin lines of a staggered lattice in a single smooth projection (y,z) to avoid triplanar blocks
    A = P[:, 1]/cell; B = P[:, 2]/cell + 0.5*np.floor(A)
    fa = A - np.floor(A); fb = B - np.floor(B)
    e = np.minimum(np.minimum(fa, 1-fa), np.minimum(fb, 1-fb))
    crease = (1 - ss(0.0, 0.025, e))*ss(0.3, 0.7, n2)
    g1, g2 = hexc('#F7D27A'), hexc('#D8A23E')
    t = np.clip(0.2 + 0.8*n, 0, 1)[:, None]
    rgb = g1[None]*(1-t) + g2[None]*t
    rgb = rgb*(1 - 0.06*crease[:, None])
    rough = 0.20 + 0.08*n2 + 0.05*crease
    return rgb.astype(np.float32), rough.astype(np.float32)

def pearl(c, base, shift, amount=0.08):
    """Pearl: angle-ish hue shift approximated with low-freq noise + normal.z."""
    n = fbm(c.P, 1.6, 3, 11)
    t = np.clip(0.5*n + 0.3*c.N[:, 2]*0.5 + 0.2, 0, 1)[:, None]
    return (np.asarray(base)[None]*(1-amount*t) + np.asarray(shift)[None]*(amount*t)).astype(np.float32)

def rear_cut(c, ztop=0.08):
    """1 except a window on the lower back where the monogram sits."""
    return 1 - inside(c.z - ztop, 0.01)*ss(-0.70, -0.85, c.y)

# ------------------------------------------------------------------ liveries
LIVERIES = {}
def livery(key, **meta):
    def deco(fn): LIVERIES[key] = (fn, meta); return fn
    return deco

ORANGE = hexc('#FF5A1F'); RED = hexc('#D7261E'); BLACK = hexc('#0D0D0F'); WHITE = hexc('#F4F4F2')

def centre_stripes(c, widths, cols, gap=0.0):
    """Symmetric stripes around x=0 running front to back. widths list from centre outward (half-widths cumulative)."""
    ax = np.abs(c.x); edge = 0.0
    for w, col in zip(widths, cols):
        m = inside(ax - (edge + w)) * (1 - inside(ax - edge)) if edge > 0 else inside(ax - w)
        c.lay(m*(c.z > -0.2), col, metal=0.0, rough=0.18, flake=0.0)
        edge += w + gap

@livery('rookie', name='Grid Start', tier='Rookie', price=2500,
        desc='Gloss white with twin Apex orange-and-red centre stripes and a satin-black lower band. Clean, classic, quick.',
        visor={'tint': [0.55, 0.56, 0.58], 'film': 0}, unlock='Starter licence')
def rookie(c):
    c.lay(np.ones(len(c.x)), WHITE, metal=0, rough=0.14, coat=1, flake=0)
    ax = np.abs(c.x)
    # twin stripes: orange (inner) + red (outer) each side of a white centre line
    rc = rear_cut(c)
    c.lay(inside(ax-0.165)*(1-inside(ax-0.035))*rc, BLACK, rough=0.15)
    c.lay(inside(ax-0.155)*(1-inside(ax-0.045))*rc, ORANGE, rough=0.15)
    c.lay(inside(ax-0.225)*(1-inside(ax-0.180))*rc, RED, rough=0.15)
    # satin black lower band with thin orange pinstripe
    d = lower_band_sdf(c)
    c.lay(inside(np.abs(d+0.0)-0.012), ORANGE, rough=0.15)
    c.lay(inside(d+0.03), BLACK, rough=0.45, coat=0.25)
    c.rear_decal(monogram((13, 13, 15, 255), None, (13, 13, 15, 255)), 0.0, -0.12, 0.30)
    return c

@livery('club', name='Chevron Club', tier='Club', price=9000,
        desc='Gunmetal metallic flake with forward-arrow orange chevrons over the crown and a white side number panel.',
        visor={'tint': [0.30, 0.31, 0.33], 'film': 0}, unlock='Club licence')
def club(c):
    gun = hexc('#3B4049')
    n = fbm(c.P, 30, 2, 3)
    c.lay(np.ones(len(c.x)), gun[None]*(0.94+0.12*n[:, None]), metal=0.55, rough=0.32, coat=1, flake=1)
    ax = np.abs(c.x)
    # chevrons pointing forward (apex at front), stacked down the crown and back
    for k, (y0, col) in enumerate([(0.55, ORANGE), (0.20, ORANGE), (-0.15, hexc('#FF8A3D'))]):
        line = (c.y - y0) + 0.55*ax       # =0 on chevron centre line
        endcap = inside(ax - 0.62, 0.02)
        m = inside(np.abs(line) - 0.075) * endcap * (c.z > 0.2)
        c.lay(inside(np.abs(line) - 0.093)*inside(ax-0.64, 0.02)*(c.z > 0.2), BLACK, metal=0, rough=0.2, flake=0)
        c.lay(m, col, metal=0, rough=0.18, flake=0)
    # thin orange centre line behind chevrons
    c.lay(inside(ax-0.012)*(c.y < -0.25)*(c.z > -0.2), ORANGE, metal=0, rough=0.2, flake=0)
    d = lower_band_sdf(c)
    c.lay(inside(np.abs(d)-0.010), ORANGE, metal=0, rough=0.2, flake=0)
    c.lay(inside(d+0.025), BLACK, metal=0, rough=0.5, coat=0.2, flake=0)
    c.side_decal(number_panel('27', (244, 244, 242, 255), (13, 13, 15, 255), outline=(255, 90, 31, 255)), -0.25, 0.30, 0.44)
    c.rear_decal(monogram((244, 244, 242, 255), None, (255, 90, 31, 255)), 0.0, -0.12, 0.30)
    return c

@livery('national', name='Heritage Green', tier='National', price=24000,
        desc='Deep racing-green pearl with an ivory centre band, gold pinstripes and a classic white number roundel.',
        visor={'tint': [0.18, 0.19, 0.19], 'film': 0}, unlock='National licence')
def national(c):
    grn = hexc('#0E3B2A'); ivory = hexc('#EFE6CF'); gold = hexc('#C9A24A')
    n = fbm(c.P, 25, 2, 7)
    c.lay(np.ones(len(c.x)), grn[None]*(0.92+0.16*n[:, None]), metal=0.35, rough=0.22, coat=1, flake=0.8)
    ax = np.abs(c.x)
    # ivory centre band with double gold pinstripes
    rc = rear_cut(c, 0.08)*(c.z > -0.35)
    c.lay(inside(ax-0.215)*rc, gold, metal=1.0, rough=0.22, flake=0)
    c.lay(inside(ax-0.200)*rc, grn, metal=0.35, rough=0.22, flake=0.8)
    c.lay(inside(ax-0.185)*rc, gold, metal=1.0, rough=0.22, flake=0)
    c.lay(inside(ax-0.172)*rc, ivory, metal=0, rough=0.18, flake=0)
    c.lay(inside(ax-0.030)*(1-inside(ax-0.018))*rc, grn, metal=0.35, rough=0.22, flake=0.8)
    # ivory chin / lower band with gold pinstripe
    d = lower_band_sdf(c, -0.02)
    c.lay(inside(np.abs(d)-0.010), gold, metal=1.0, rough=0.22, flake=0)
    c.lay(inside(d+0.022), ivory, metal=0, rough=0.2, flake=0)
    c.side_decal(roundel('7', (246, 243, 236, 255), (14, 59, 42, 255), (201, 162, 74, 255)), -0.20, 0.32, 0.42)
    c.rear_decal(monogram((201, 162, 74, 255), None, (201, 162, 74, 255)), 0.0, -0.12, 0.30, metal=1.0, rough=0.22)
    return c

@livery('pro', name='Carbon Strike', tier='Pro', price=60000,
        desc='Exposed twill carbon-effect crown over matte black, cut by a red-to-orange strike blade along each side.',
        visor={'tint': [0.20, 0.18, 0.16], 'film': 420}, unlock='Pro licence')
def pro(c):
    c.lay(np.ones(len(c.x)), hexc('#121214'), metal=0.0, rough=0.62, coat=0.0, flake=0)   # matte black
    # carbon crown: above a swept line
    zc = np.interp(c.y, [-1.5, -0.8, 0.0, 0.8, 1.5], [0.05, 0.25, 0.55, 0.55, 0.40])
    dcarb = c.z - zc
    rgb, rr = carbon(c)
    mcarb = inside(-dcarb)
    c.lay(mcarb, rgb, metal=0.0, rough=rr, coat=1.0, flake=0)
    # strike blade: side band, sloping up towards the rear, gradient red->orange
    u = c.y; v = c.z
    slope = 0.42
    centre = 0.10 - slope*(u - 0.6)                              # rises toward rear
    dist = (v - centre)/math.sqrt(1+slope**2)
    halfw = np.interp(u, [-1.5, -1.0, 0.2, 1.3], [0.0, 0.13, 0.09, 0.015])
    side = np.abs(c.x) > 0.25
    blade_out = inside(np.abs(dist) - (halfw + 0.022))*side*(u < 1.25)*(u > -1.35)
    blade = inside(np.abs(dist) - halfw)*side*(u < 1.25)*(u > -1.35)
    t = np.clip((u + 1.3)/2.5, 0, 1)[:, None]
    grad = RED[None]*(1-t) + ORANGE[None]*t
    c.lay(blade_out, WHITE, metal=0, rough=0.18, coat=1.0)
    c.lay(blade, grad, metal=0, rough=0.16, coat=1.0)
    # carbon edge pinline
    c.lay(inside(np.abs(dcarb)-0.008)*(1-blade_out), ORANGE, metal=0, rough=0.2, coat=1)
    c.side_decal(number_panel('44', (18, 18, 20, 255), (255, 255, 255, 255), outline=(255, 90, 31, 255)), -0.30, 0.10, 0.38)
    c.rear_decal(monogram((255, 255, 255, 255), None, (255, 90, 31, 255)), 0.0, -0.12, 0.30, coat=1.0)
    return c

@livery('elite', name='Pearl Inferno', tier='Elite', price=120000,
        desc='Pearl-white flake shell with swept flame blades burning from amber to deep red, outlined in gloss black.',
        visor={'tint': [0.22, 0.14, 0.10], 'film': 560}, unlock='Elite licence + 3 wins')
def elite(c):
    pw = pearl(c, hexc('#F3F1EC'), hexc('#E7DCF0'), 0.6)
    c.lay(np.ones(len(c.x)), pw, metal=0.15, rough=0.10, coat=1, flake=0.6)
    y, z = c.y, c.z
    def blades(base_pts, amp, freq, phase, lean=0.9, pw=1.3):
        zb = np.interp(y, [-1.5, -0.8, 0.0, 0.8, 1.5], base_pts)
        dz = z - zb
        s = (freq*(y - lean*dz) + phase) % 1.0         # slanted teeth => flame tips lean forward/up
        return dz - amp*np.clip(dz/amp, 0, 1)**0*s**pw  # <0 => inside the flame
    d1 = blades([0.42, 0.36, 0.20, 0.02, -0.18], 0.34, 2.6, 0.0)
    t = np.clip((z + 0.6)/1.3, 0, 1)
    ramp_t = np.array([0.0, 0.45, 0.8, 1.0]); ramp_c = np.stack([hexc('#4A070C'), RED, ORANGE, hexc('#FFB347')])
    rgb = np.stack([np.interp(t, ramp_t, ramp_c[:, k]) for k in range(3)], 1)
    c.lay(inside(d1 - 0.040), BLACK, metal=0.1, rough=0.1, flake=0.2)        # black keyline
    c.lay(inside(d1 - 0.026), hexc('#F1C75B'), metal=1.0, rough=0.18, flake=0)  # gold pin
    c.lay(inside(d1 - 0.016), BLACK, metal=0.1, rough=0.1, flake=0.2)
    c.lay(inside(d1), rgb, metal=0.3, rough=0.12, flake=0.6)
    d = lower_band_sdf(c, -0.06)
    c.lay(inside(np.abs(d)-0.010), hexc('#FFC15A'), metal=0.8, rough=0.2, flake=0)
    c.lay(inside(d+0.02), BLACK, metal=0.1, rough=0.10, flake=0.3)
    c.side_decal(number_panel('9', (13, 13, 15, 255), (244, 242, 238, 255), outline=(255, 90, 31, 255)), 0.0, 0.80, 0.30)
    c.rear_decal(monogram((244, 242, 238, 255), (13, 13, 15, 235), (255, 179, 71, 255)), 0.0, -0.12, 0.32)
    return c

@livery('champion', name='Gold Leaf Champion', tier='Champion', price=250000,
        desc='Hand-laid gold-leaf crown over piano black, satin tone-on-tone chequers, five title stars and a gold LG crest.',
        hardware=[0.80, 0.62, 0.28],
        visor={'tint': [0.30, 0.22, 0.10], 'film': 640}, unlock='Win the Apex Championship')
def champion(c):
    pb = hexc('#0A0A0C'); gb = hexc('#F1C75B')
    c.lay(np.ones(len(c.x)), pb, metal=0.0, rough=0.05, coat=1, flake=0.35)
    # tone-on-tone satin chequer on the lower sides (roughness only), fading towards the front
    q = 0.11
    chk = ((np.floor(c.y/q) + np.floor(c.z/q)) % 2).astype(np.float32)
    fade = ss(0.9, -0.2, c.y)*ss(0.45, 0.15, c.z)*(np.abs(c.x) > 0.2)
    c.lay(chk*fade, None, rough=0.42, coat=0.0)
    gold_rgb, gold_r = gold_leaf(c, cell=0.07)
    ax = np.abs(c.x)
    zc = np.interp(c.y, [-1.5, -0.8, 0.0, 0.8, 1.5], [0.22, 0.48, 0.74, 0.76, 0.62])
    dcrown = c.z - zc
    c.lay(inside(-dcrown + 0.045), gb, metal=1.0, rough=0.2, flake=0, coat=1)   # outer gold pinline
    c.lay(inside(-dcrown + 0.030), pb, metal=0.0, rough=0.05, flake=0.35, coat=1)
    c.lay(inside(-dcrown), gold_rgb, metal=1.0, rough=gold_r, flake=0, coat=1)
    # black centre stripe pinlined in gold
    c.lay(inside(ax-0.060)*(c.z > -0.2)*rear_cut(c, 0.06), gb, metal=1, rough=0.12, flake=0)
    c.lay(inside(ax-0.044)*(c.z > -0.2)*rear_cut(c, 0.06), pb, metal=0, rough=0.05, flake=0.35)
    d = lower_band_sdf(c, -0.05)
    c.lay(inside(np.abs(d)-0.009), gb, metal=1, rough=0.12, flake=0)
    star = Image.new('RGBA', (400, 400), (0, 0, 0, 0)); sd = ImageDraw.Draw(star)
    pts = []
    for i in range(10):
        r = 190 if i % 2 == 0 else 78; a = math.radians(-90 + 36*i)
        pts.append((200 + r*math.cos(a), 205 + r*math.sin(a)))
    sd.polygon(pts, fill=(241, 199, 91, 255))
    for i in range(5):
        c.rear_decal(star, -0.36 + 0.18*i, -0.34 + 0.035*abs(i-2)**1.5, 0.085, metal=1.0, rough=0.12)
    c.side_decal(number_panel('1', (10, 10, 12, 255), (241, 199, 91, 255), outline=(241, 199, 91, 255)), -0.30, 0.25, 0.34)
    c.rear_decal(monogram((241, 199, 91, 255), (10, 10, 12, 255), (241, 199, 91, 255)), 0.0, -0.06, 0.32, metal=1.0, rough=0.12)
    return c

# ----------------------------------------------------------------- texture IO
def load16(p): return np.asarray(Image.open(p)).astype(np.float32)/65535
def save_gray(a, p, S): Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)).resize((S, S), Image.LANCZOS).save(p)

def paint_part(part, fn, S, outdir, label_keep, label_paint=None, clean=False, hw=None):
    z = np.load(f'{W}/pos_{part}_4096.npz'); lab = np.load(f'{W}/lab_{part}.npy')
    step = 4096//S
    pos = z['pos'][::step, ::step]; nrm = z['nrm'][::step, ::step]; pid = z['pid'][::step, ::step]
    lab = lab[::step, ::step]
    # dilate island labels so the bleed area follows the paint decision of the nearest island
    _, (iy, ix) = ndimage.distance_transform_edt(lab == 0, return_indices=True); labd = lab[iy, ix]
    paint = (pid >= 0) & (~np.isin(labd, label_keep)) if label_paint is None else (pid >= 0) & np.isin(labd, label_paint)
    base = np.asarray(Image.open(f'{PACK}/{part}_Bcolor.png').convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32)/255
    rough0 = np.asarray(Image.fromarray(load16(f'{PACK}/{part}_Rough.png')).resize((S, S), Image.BILINEAR))
    met0 = np.asarray(Image.fromarray(load16(f'{PACK}/{part}_Metallic.png')).resize((S, S), Image.BILINEAR))
    idx = np.nonzero(paint)
    c = Canvas(pos[idx].astype(np.float64), nrm[idx].astype(np.float64))
    fn(c)
    col = base.copy(); col[idx] = np.clip(c.col, 0, 1)
    if clean:  # remove third-party logos from the unpainted (dark) parts: flatten each island to its median colour
        keep = (~paint) & (lab > 0)
        for l in np.unique(lab[keep]):
            m = lab == l
            med = np.median(base[m], 0)
            dev = np.abs(base[m] - med).max(1) > 0.12
            sub = base[m]; sub[dev] = med
            g = sub.mean(1, keepdims=True)*0.55   # desaturate red anodised hardware to dark gunmetal
            col[m] = np.repeat(g, 3, 1) if hw is None else np.repeat(g, 3, 1)*0.3 + np.asarray(hw, np.float32)[None]*0.7
        # and bleed areas
        _, (iy2, ix2) = ndimage.distance_transform_edt(lab == 0, return_indices=True)
        bleed = (lab == 0) & (~paint); col[bleed] = col[iy2[bleed], ix2[bleed]]
    rough = rough0.copy(); rough[idx] = c.rough
    met = met0.copy(); met[idx] = c.metal
    coat = np.zeros((S, S), np.float32); coat[idx] = c.coat
    flake = np.zeros((S, S), np.float32); flake[idx] = c.flake
    # normal map: original (flat for main) + metallic flake micro-normals
    nm = np.asarray(Image.open(f'{PACK}/{part}_Norm.png').convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32)/255 \
        if os.path.exists(f'{PACK}/{part}_Norm.png') else np.tile(np.array([0.5, 0.5, 1.0], np.float32), (S, S, 1))
    rng = np.random.default_rng(42)
    noise = ndimage.gaussian_filter(rng.normal(0, 1, (S, S, 2)).astype(np.float32), (0.6, 0.6, 0))
    nm[..., :2] += noise*0.06*flake[..., None]
    col = col*(1 + (rng.normal(0, 1, (S, S, 1)).astype(np.float32))*0.015*flake[..., None])
    short = part.replace('Helmet_', '')
    Image.fromarray((np.clip(col, 0, 1)*255+0.5).astype(np.uint8)).save(f'{outdir}/Helmet_{short}_Bcolor.png')
    save_gray(rough, f'{outdir}/Helmet_{short}_Rough.png', S)
    save_gray(met, f'{outdir}/Helmet_{short}_Metallic.png', S)
    save_gray(coat, f'{outdir}/Helmet_{short}_Coat.png', S)
    Image.fromarray((np.clip(nm, 0, 1)*255+0.5).astype(np.uint8)).save(f'{outdir}/Helmet_{short}_Norm.png')

def paint_visor(key, meta, S, outdir):
    """Replace the third-party tear-off strip on the visor with an Apex strip; write visor mask."""
    base = np.asarray(Image.open(f'{PACK}/Helmet_glass_Bcolor.png').convert('RGB')).astype(np.float32)/255
    op = load16(f'{PACK}/Helmet_glass_Opacity.png'); met = load16(f'{PACK}/Helmet_glass_Metallic.png')
    strip = (op > 0.9) & (met < 0.5)
    lab = np.load(f'{W}/lab_Helmet_glass.npy'); strip &= (lab == 13)
    ys, xs = np.nonzero(strip); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    col = base.copy()
    acc = {'rookie': (255, 90, 31), 'club': (255, 90, 31), 'national': (201, 162, 74), 'pro': (255, 90, 31),
           'elite': (255, 179, 71), 'champion': (241, 199, 91)}[key]
    bg = (13, 13, 15) if key != 'rookie' else (13, 13, 15)
    w, h = x1-x0+1, y1-y0+1
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    d.rectangle((0, int(h*0.82), w, h), fill=acc)
    t = text_img('APEX SIM COACH', F_TXT, int(h*0.42), fill=(244, 244, 242, 255), pad=0.0, track=int(h*0.10))
    im.paste(t, (w//2 - t.width//2, int(h*0.40) - t.height//2), t)
    for side in (0, 1):
        m = monogram(acc + (255,), None, acc + (255,), size=int(h*0.9))
        xx = int(w*0.10) if side == 0 else int(w*0.90) - m.width
        im.paste(m, (xx, int(h*0.40) - m.height//2), m)
    sa = np.asarray(im).astype(np.float32)/255
    vents = np.isin(lab, [1, 2, 3, 4, 5, 6, 7, 9])
    col[vents] = np.array([0.05, 0.05, 0.055], np.float32)
    region = strip[y0:y1+1, x0:x1+1]
    col[y0:y1+1, x0:x1+1][region] = sa[region]
    # visor mask: 1 = clear visor glass (transmissive), 0 = printed strip / other parts
    vm = ((met > 0.5) & ~strip).astype(np.float32)
    short = 'glass'
    Image.fromarray((col*255+0.5).astype(np.uint8)).resize((S, S), Image.LANCZOS).save(f'{outdir}/Helmet_glass_Bcolor.png')
    save_gray(vm, f'{outdir}/Helmet_glass_VisorMask.png', S)

def run(key, S, root):
    fn, meta = LIVERIES[key]
    outdir = f'{root}/{key}'; os.makedirs(outdir, exist_ok=True)
    paint_part('Helmet_main', fn, S, outdir, label_keep=[7, 8])
    paint_part('Helmet_Component', fn, S, outdir, label_keep=None, label_paint=[14, 22], clean=True, hw=meta.get('hardware'))
    paint_visor(key, meta, S, outdir)
    json.dump({'key': key, **meta}, open(f'{outdir}/livery.json', 'w'), indent=1)
    json.dump({'visor_tint': meta['visor']['tint'], 'visor_film': meta['visor']['film']}, open(f'{outdir}/render.json', 'w'))
    print('painted', key)

if __name__ == '__main__':
    key, S, root = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    for k in (LIVERIES if key == 'all' else key.split(',')): run(k, S, root)
