# Minimal studio rig for trophy stills (re-created on this box for v1.5.42; the original driver-model studio.py was not on it).
import bpy, math
from mathutils import Vector
def setup_studio(sc, res=(360,480), samples=24):
    sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.device='CPU'
    sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Base Contrast'
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.55,0.56,0.6,1); bg.inputs[1].default_value=0.45
    bpy.ops.mesh.primitive_plane_add(size=40); cyc=bpy.context.active_object; cyc.name='cyc'
    m=bpy.data.materials.new('cyc'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.2,0.2,0.22,1); cyc.data.materials.append(m)
    def area(name,loc,energy,size,col=(1,1,1)):
        d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.size=size; d.color=col
        o=bpy.data.objects.new(name,d); sc.collection.objects.link(o); o.location=loc
        o.rotation_euler=(Vector((0,0,0.8))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area('key',(-3.5,-4.0,4.0),900,3.0,(1,0.96,0.9))
    area('fill',(4.0,-3.0,2.0),350,4.0,(0.92,0.95,1))
    area('rim',(0.5,4.5,3.5),700,3.0,(1,1,1))
    area('top',(0,0,6),300,5.0)
    cd=bpy.data.cameras.new('cam'); cam=bpy.data.objects.new('cam',cd); sc.collection.objects.link(cam); sc.camera=cam
    return cam
def aim(cam, target, dist, elev_deg, lens=70):
    cam.data.lens=lens; t=Vector(target); e=math.radians(elev_deg)
    cam.location=t+Vector((0,-dist*math.cos(e),dist*math.sin(e)))
    cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()
