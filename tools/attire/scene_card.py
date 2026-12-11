# Usage: blender -b -P scene.py -- <texdir> <outprefix> <res> <samples> [views] [params.json]
import bpy, sys, math, json, os
from mathutils import Vector
argv = sys.argv[sys.argv.index('--')+1:]
TEX, OUT, RES, SAMPLES = argv[0], argv[1], int(argv[2]), int(argv[3])
VIEWS = argv[4].split(',') if len(argv) > 4 else ['hero','side','rear']
P = json.load(open(argv[5])) if len(argv) > 5 else {}
PACK = '/workspace/helmet-livery/work/pack'

bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(os.environ['HBLEND']) as (src, dst): dst.objects = ['Helmet_meshy']
sc = bpy.context.scene
for o in dst.objects: sc.collection.objects.link(o)
o = bpy.data.objects['Helmet_meshy']
mat = o.data.materials[0]; nt = mat.node_tree; b = nt.nodes['Principled BSDF']
for n in nt.nodes:
    if n.type == 'TEX_IMAGE': n.image.reload()
b.inputs['Coat Weight'].default_value = P.get('coat', 0.6); b.inputs['Coat Roughness'].default_value = 0.05
# center helmet
objs = [o for o in bpy.data.objects if o.type=='MESH']
mn = Vector((1e9,)*3); mx = Vector((-1e9,)*3)
for o in objs:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
ctr = (mn+mx)/2
pivot = bpy.data.objects.new('pivot', None); sc.collection.objects.link(pivot)
pivot.location = (0,0,0)
for o in objs:
    o.location -= ctr; o.parent = pivot
floor_z = mn.z - ctr.z

# backdrop: seamless cyclorama sweep (floor curving up into a back wall)
import bmesh
bm = bmesh.new(); prof=[]
R=4.0; fz=floor_z-0.01
for i in range(0,41):
    t=i/40
    if t<0.5: prof.append((14.0 - t/0.5*(14.0-(-3.0)), fz))
    else:
        a_=(t-0.5)/0.5*math.pi/2; prof.append((-3.0 - R*math.sin(a_), fz + R*(1-math.cos(a_))))
prof.append((-3.0-R, fz+20))
vs=[]
for (yy,zz) in prof:
    vs.append((bm.verts.new((-25,yy,zz)), bm.verts.new((25,yy,zz))))
for i in range(len(vs)-1):
    bm.faces.new((vs[i][0],vs[i][1],vs[i+1][1],vs[i+1][0]))
me_=bpy.data.meshes.new('cyc'); bm.to_mesh(me_); cyc=bpy.data.objects.new('cyc',me_); sc.collection.objects.link(cyc)
for p_ in me_.polygons: p_.use_smooth=True
fm = bpy.data.materials.new('cyc'); fm.use_nodes=True; nt_=fm.node_tree
fb = nt_.nodes['Principled BSDF']; fb.inputs['Roughness'].default_value = 0.42; fb.inputs['Specular IOR Level'].default_value=0.35
# radial darkening: warm ember centre falling off to near-black
tc = nt_.nodes.new('ShaderNodeTexCoord'); grad = nt_.nodes.new('ShaderNodeTexGradient'); grad.gradient_type='SPHERICAL'
mp = nt_.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(0.085,0.085,0.085); mp.inputs['Location'].default_value=(0,0.25,0)
nt_.links.new(tc.outputs['Object'], mp.inputs[0]); nt_.links.new(mp.outputs[0], grad.inputs[0])
cr = nt_.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(0.0015,0.0012,0.0012,1); cr.color_ramp.elements[1].color=(0.016,0.007,0.005,1)
cr.color_ramp.elements[1].position=0.85
nt_.links.new(grad.outputs[0], cr.inputs[0]); nt_.links.new(cr.outputs[0], fb.inputs['Base Color'])
cyc.data.materials.append(fm)

world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
wb = world.node_tree.nodes['Background']; wb.inputs[0].default_value = (0.004,0.003,0.003,1); wb.inputs[1].default_value = 1.0

def area(name, loc, size, energy, color, tgt=(0,0,0), shape='RECTANGLE', sx=None, sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = energy; l.color = color
    l.shape = shape; l.size = sx or size
    if shape=='RECTANGLE': l.size_y = sy or size
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    d = Vector(tgt) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z','Y').to_euler()
    return o
K = P.get('light', 1.0)
area('key', (-5.0, 6.0, 5.0), 4.0, 2600*K, (1.0,0.97,0.94), sx=5.0, sy=2.2)
area('fill', (6.5, 4.0, 1.0), 4.0, 450*K, (0.92,0.95,1.0), sx=2.0, sy=4.0)
area('rimL', (-5.0, -4.5, 2.5), 1.0, 1400*K, (1.0,0.42,0.14), sx=0.5, sy=5.0)
area('rimR', (5.0, -4.5, 2.5), 1.0, 1400*K, (1.0,0.30,0.12), sx=0.5, sy=5.0)
area('top', (0, 1.0, 7.0), 1.0, 1100*K, (1,1,1), sx=7.0, sy=0.7)
area('low', (0, 7.0, -0.6), 1.0, 220*K, (1.0,0.6,0.4), sx=6.0, sy=0.5)
sp = bpy.data.lights.new('wallspot','SPOT'); sp.energy=P.get('glow',2500); sp.spot_size=math.radians(50); sp.spot_blend=1.0; sp.color=(1.0,0.30,0.08)
spo = bpy.data.objects.new('wallspot', sp); sc.collection.objects.link(spo); spo.location=(0,2.0,4.0)
spo.rotation_euler = (Vector((0,-7.0,2.0))-Vector(spo.location)).to_track_quat('-Z','Y').to_euler()
spo.data.use_shadow = False

il = bpy.data.lights.new('inner','POINT'); il.energy = P.get('inner', 1.5); il.color=(1.0,0.85,0.75); il.shadow_soft_size=0.4
ilo = bpy.data.objects.new('inner', il); sc.collection.objects.link(ilo); ilo.location=(0,0.2,0.1); ilo.parent = pivot
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 85
cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
tgt = bpy.data.objects.new('tgt', None); sc.collection.objects.link(tgt); tgt.location=(0,0,0)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis='TRACK_NEGATIVE_Z'; c.up_axis='UP_Y'

VIEWDEF = {  # angle about Z measured from +Y (front), elevation, distance
 'hero': (-38, 12, 11.0),
 'side': (-90, 4, 10.8),
 'rear': (-150, 14, 11.0),
 'front': (0, 6, 11.0),
 'heroxl': (-32, 9, 8.6),
 'top': (-60, 55, 13.0),
}
# rotate helmet instead of the camera so the lighting/backdrop stay consistent
cam.location = (0, 13.0, 0.9)
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8; sc.cycles.transparent_max_bounces=16
sc.render.resolution_x = RES; sc.render.resolution_y = int(RES*P.get('aspect',0.75))
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Punchy'
sc.view_settings.exposure = P.get('exposure', -0.35)
sc.render.image_settings.file_format = 'PNG'
sc.render.film_transparent = False

if VIEWS == ['turntable']:
    frames = P.get('frames', 168)
    sc.frame_start = 1; sc.frame_end = frames
    el = math.radians(P.get('tt_el', 9)); dist = P.get('tt_dist', 10.0)
    cam.location = (0, dist*math.cos(el), dist*math.sin(el) + 0.1)
    pivot.rotation_euler = (0,0,0)
    pivot.keyframe_insert('rotation_euler', index=2, frame=1)
    pivot.rotation_euler = (0,0,-2*math.pi)
    pivot.keyframe_insert('rotation_euler', index=2, frame=frames+1)
    for fc in pivot.animation_data.action.fcurves:
        for k in fc.keyframe_points: k.interpolation='LINEAR'
    sc.render.filepath = OUT + '_####'
    bpy.ops.render.render(animation=True)
else:
    for v in VIEWS:
        az, el, dist = VIEWDEF[v]; dist *= P.get('distmul', 1.0)
        pivot.rotation_euler = (0, 0, math.radians(az))
        cam.location = (0, dist*math.cos(math.radians(el)), dist*math.sin(math.radians(el)) + 0.1)
        sc.render.filepath = f'{OUT}_{v}.png'
        bpy.ops.render.render(write_still=True)
