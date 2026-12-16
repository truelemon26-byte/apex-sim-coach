# Retired. This rendered the White Suit driver (white_plain.glb), not driver_158.glb.
import sys
sys.exit('render_attire.py is retired: it used the White Suit driver, not driver_158.glb.')
# Render the White Suit driver wearing attire GLBs (bound to its skeleton by bone name, like the app does).
# args: -- <outprefix> <width> <samples> <action> <frames> <views> <helmet.glb|-> <attire.glb,...|->
import bpy, sys, math
sys.path.insert(0,'/workspace/driver-model/src'); import studio
a=sys.argv[sys.argv.index('--')+1:]
OUT,RW,SAMP,ACT=a[0],int(a[1]),int(a[2]),a[3]; FRAMES=[int(x) for x in a[4].split(',')]; VIEWS=a[5].split(','); HELM=a[6]; ATT=[x for x in a[7].split(',') if x!='-']
BASE=a[8] if len(a)>8 else '/workspace/meshy-driver/work/white_plain.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=BASE)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
act=[x for x in bpy.data.actions if x.name.startswith(ACT)][0]
arm.animation_data_create(); arm.animation_data.action=act
und=bpy.data.objects.get('Slot_helmet_under')
if und: und.hide_render=True
for f in ATT:
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
    new=set(bpy.data.objects)-before
    for o in new:
        if o.type=='MESH':
            slot=o.name.split('.')[0]
            old=[x for x in bpy.data.objects if x.name==slot and x not in new]
            for x in old: x.hide_render=True
            for md in o.modifiers:
                if md.type=='ARMATURE': md.object=arm
            mw=o.matrix_world.copy(); o.parent=arm; o.matrix_world=mw
    for o in new:
        if o.type in ('ARMATURE','EMPTY'): o.hide_render=True
    for o in new:
        if o.type=='ARMATURE':
            for c in list(o.children): c.parent=arm
for o in list(bpy.data.objects):
    if o.type=='ARMATURE' and o!=arm: bpy.data.objects.remove(o)
if HELM!='-':
    mount=bpy.data.objects['HelmetMount']
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=HELM)
    for o in set(bpy.data.objects)-before:
        if o.parent is None: mb=o.matrix_basis.copy(); o.parent=mount; o.matrix_parent_inverse.identity(); o.matrix_basis=mb
    bpy.data.objects['Slot_helmet'].hide_render=True
    if und: und.hide_render=False
sc=bpy.context.scene
cam=studio.setup_studio(sc,res=(RW,int(RW*1.5)),samples=SAMP)
pv=bpy.data.objects.new('pv',None); sc.collection.objects.link(pv)
for o in list(bpy.data.objects):
    if o.parent is None and o.name not in ('pv','cyc') and o.type in ('ARMATURE','MESH','EMPTY') and o.users_collection and o.users_collection[0].name!='studio': o.parent=pv
VIEW={'hero':(-30,3,4.9,0.95),'front':(0,2,4.9,0.95),'side':(-90,2,4.9,0.95),'rear':(-180,3,4.9,0.95),'close':(-28,4,1.7,1.66),'hands':(-20,4,2.8,0.95),'wave':(-20,4,2.4,1.55)}
for fr in FRAMES:
    sc.frame_set(fr)
    for v in VIEWS:
        az,el,d,th=VIEW[v]; pv.rotation_euler=(0,0,math.radians(az))
        studio.aim(cam,(0,0,th),d,el,lens=70 if v not in ('close','hands') else 85)
        sc.render.filepath=f'{OUT}_f{fr}_{v}.png'; bpy.ops.render.render(write_still=True)
