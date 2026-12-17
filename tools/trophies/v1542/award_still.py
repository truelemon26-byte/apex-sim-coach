# Transparent-background studio still of an app trophy GLB (for cards, the no-WebGL fallback and silhouettes).
# args: -- <in.glb> <out.png> <w> <h>
import bpy, sys, math
sys.path.insert(0,'/workspace/trophies1542/studio'); import studio
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:]; SRC,OUT,W,H=A[0],A[1],int(A[2]),int(A[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ms=[o for o in bpy.data.objects if o.type=='MESH']
pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices]; lo=Vector(map(min,*pts)); hi=Vector(map(max,*pts))
sc=bpy.context.scene; cam=studio.setup_studio(sc,res=(W,H),samples=24)
bpy.data.objects['cyc'].visible_camera=False
sc.render.film_transparent=True; sc.render.image_settings.color_mode='RGBA'
w=max(hi.x-lo.x,hi.y-lo.y,(hi.z-lo.z)*0.70); k=0.84*min(1.45,1.5/max(w,0.01))
pv=bpy.data.objects.new('pv',None); sc.collection.objects.link(pv)
for o in bpy.data.objects:
    if o.parent is None and o.type in ('MESH','EMPTY') and o.name not in ('pv','cyc'): o.parent=pv
pv.scale=(k,k,k); pv.rotation_euler=(0,0,math.radians(-20)); cx=(lo.x+hi.x)/2; cy=(lo.y+hi.y)/2
for o in pv.children: o.location=(o.location.x-cx,o.location.y-cy,o.location.z-lo.z)
studio.aim(cam,(0,0,0.5*k*(hi.z-lo.z)),5.0,5,lens=70)
sc.render.filepath=OUT; bpy.ops.render.render(write_still=True)
