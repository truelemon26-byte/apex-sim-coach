import * as T from 'three'
import {makeFurniture} from './furniture.js'
import {lookup} from './upgrades.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import circuit from './assets/circuit.jpg'
import stone from './assets/basalt.jpg'
import relief from './assets/basalt-normal.jpg'
import gloss from './assets/basalt-rough.jpg'

const TAU = Math.PI * 2
export function disposeTree(root) {
  const mats=new Set(), tex=new Set(), geo=new Set()
  root.traverse(m=>{if(m.geometry)geo.add(m.geometry); if(m.material)for(const v of [].concat(m.material))mats.add(v)})
  for(const m of mats){for(const v of Object.values(m))if(v?.isTexture)tex.add(v);m.dispose()}
  for(const g of geo)g.dispose();for(const t of tex)t.dispose()
}
function drawn(w,h,paint) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d');paint(c,w,h);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function typography(){
  return drawn(2048,512,(c,w,h)=>{
    c.save();c.translate(1070,254);c.transform(1,0,-.22,1,0,0);c.fillStyle='#f7f9fc';c.font='1000 352px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.scale(1.22,1);c.letterSpacing='18px';c.fillText('APEX',0,-30);c.restore()
    const g=c.createLinearGradient(122,0,320,0);g.addColorStop(0,'#ff2d55');g.addColorStop(1,'#ff7622');c.fillStyle=g
    for(let i=0;i<3;i++){let x=154+i*52;c.beginPath();c.moveTo(x,344);c.lineTo(x+35,344);c.lineTo(x+110,102);c.lineTo(x+75,102);c.closePath();c.fill()}
    c.fillStyle='#e8edf0';c.textBaseline='middle';c.textAlign='center';c.font='bold 44px Arial,sans-serif';c.letterSpacing='29px';c.fillText('CAREER SIM',1024,435)
  })
}
function shadowTexture(){return drawn(512,512,c=>{const g=c.createRadialGradient(256,256,5,256,256,255);g.addColorStop(0,'#000');g.addColorStop(.53,'#000e');g.addColorStop(.8,'#0005');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,512,512)})}
export function contactShade(car){
 const sz=new T.Box3().setFromObject(car).getSize(new T.Vector3()),group=new T.Group(),tex=shadowTexture();group.name='Ground contact';
 function add(x,z,w,l,a){const shadow=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:a,map:tex,polygonOffset:true,polygonOffsetFactor:-1}));shadow.rotation.x=-Math.PI/2;shadow.position.set(x,.003,z);group.add(shadow)}
 add(0,0,sz.x*1.55,sz.z*1.35,.8);add(0,0,sz.x*1.03,sz.z*1.1,.48)
 car.traverse(o=>{if(/^WHEEL_(LF|RF|LR|RR)$/i.test(o.name)){const v=o.getWorldPosition(new T.Vector3());add(v.x,v.z,.52,.56,.93)}});return group
}
export function pavilion(scene,renderer,changed){
 const room=new T.Group();room.name='APEX • Trackside gallery';room.rotation.y=.64;scene.add(room)
 const loads=[];let alive=true;const loader=new T.TextureLoader()
 function map(url,color=false){let done;loads.push(new Promise(r=>done=r));const t=loader.load(url,()=>{done(true);if(alive)changed()},undefined,()=>{done(false);if(alive)changed()});if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.wrapS=t.wrapT=T.RepeatWrapping;return t}
 const color=map(stone,true),normal=map(relief),roughness=map(gloss),track=map(circuit,true)
 track.wrapS=T.MirroredRepeatWrapping;track.wrapT=T.ClampToEdgeWrapping;track.repeat.set(3,1);track.offset.x=.11
 const pbr=(color,roughness=.42,metalness=.18,other={})=>new T.MeshStandardMaterial({color,roughness,metalness,...other})
 const flat=(color,opts={})=>new T.MeshBasicMaterial({color,toneMapped:false,...opts})
 const carbon=pbr(0x202932,.39,.57),iron=pbr(0x55616b,.33,.7),alloy=pbr(0xadb8c2,.31,.83),dark=pbr(0x151c22,.53,.25),chrome=pbr(0xc6cdd2,.18,.8),black=pbr(0x0e1115,.74,.15),light=flat(0xf6faff),ember=flat(0xff482f),accent=pbr(0xdf3421,.29,.3),glass=pbr(0x9fbfd1,.12,.52,{transparent:true,opacity:.078,depthWrite:false,side:T.DoubleSide}),smoke=flat(0x153447,{transparent:true,opacity:.15,depthWrite:false,side:T.DoubleSide})
 const basalt=pbr(0x858c92,.85,.06,{map:color,roughnessMap:roughness,normalMap:normal,normalScale:new T.Vector2(.25,.25)})
 const diskMat=pbr(0x69727c,.64,.24,{map:color,roughnessMap:roughness,normalMap:normal,normalScale:new T.Vector2(.14,.14)})
 const batches=new Map()
 function part(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');m.updateMatrix();geo.applyMatrix4(m.matrix);if(!batches.has(mat))batches.set(mat,[]);batches.get(mat).push(geo)}
 const box=(x,y,z,w,h,d,m,a=0)=>part(new T.BoxGeometry(w,h,d),m,x,y,z,0,a)
 const round=(r,y,h,m)=>part(new T.CylinderGeometry(r,r,h,192,1,false),m,0,y,0)
 const ring=(r,w,y,m,start=0,len=TAU)=>part(new T.RingGeometry(r-w,r,Math.max(10,Math.ceil(192*len/TAU)),1,start,len),m,0,y,0,-Math.PI/2)
 function arcbar(a,r,y,w,h,d,m){box(Math.sin(a)*r,y,Math.cos(a)*r,w,h,d,m,a)}
 const horizon=flat(0xf4f8ff,{map:track,side:T.BackSide});const band=new T.CylinderGeometry(38,38,26.53,192,1,true);part(band,horizon,0,-1.96,0)
 scene.background=new T.Color(0x8bb8e1)
 const wrapFloor=new T.CircleGeometry(13,192);let uv=wrapFloor.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*5,uv.getY(i)*5)
 part(wrapFloor,basalt,0,-.124,0,-Math.PI/2)
 round(3.86,-.083,.086,black);round(3.77,-.043,.06,iron);round(3.72,-.017,.03,dark)
 part(new T.CircleGeometry(3.63,192),diskMat,0,0,0,-Math.PI/2)
 ring(3.664,.035,.0006,alloy);ring(3.707,.036,-.001,carbon);ring(3.74,.016,-.012,chrome);ring(3.77,.018,-.012,light)
 ring(3.872,.008,-.122,alloy);ring(4.34,.012,-.122,carbon);ring(7.8,.014,-.122,carbon)
 for(let i=0;i<4;i++){const a=i*Math.PI/2;ring(3.706,.026,.0004,ember,a+.21,.34);ring(3.706,.026,.0004,light,a+.60,.048);ring(3.706,.026,.0004,light,a+.67,.016)}
 for(let i=0;i<120;i++)arcbar(i*TAU/120,3.687,.0006,.008,.002,i%10===0?.04:.014,alloy)
 for(let i=0;i<24;i++)arcbar(i*TAU/24,6.85,-.122,.009,.002,5.91,dark)
 const count=28,S=TAU/count,R=9.35,span=2*R*Math.tan(S/2),word=flat(0xffffff,{map:typography(),transparent:true,alphaTest:.04,depthWrite:false})
 for(let i=0;i<count;i++){
  const a=i*S,aa=a+S/2;const fixed=(i>=15&&i<=18)||(i>=1&&i<=3)
  const strips= (i===14||i===19||i===0||i===4)
  arcbar(a,R,2.16,span+.018,4.58,.024,fixed||strips?carbon:glass)
  arcbar(a,R-.08,.02,span+.009,.265,.142,iron);arcbar(a,R-.096,.157,span+.01,.027,.17,alloy)
  arcbar(a,R-.12,4.275,span+.03,.34,.22,steelMat());arcbar(a,R-.17,4.08,span+.002,.027,.028,light)
  arcbar(aa,R/Math.cos(S/2)-.063,2.1,i%4===0?.147:.059,4.44,.16,steelMat());arcbar(aa,R/Math.cos(S/2)-.17,2.1,.021,4.42,.029,alloy)
  if(fixed){arcbar(a,R-.089,2.1,span-.033,4.33,.105,dark);arcbar(a,R-.15,.25,span-.009,.021,.04,ember)}
  if(strips){for(let q=0;q<16;q++){let phi=a+S*(q/16-.47);arcbar(phi,R-.19,2.1,.058,4.35,.21,q%3===0?iron:dark)}arcbar(a-S*.485,R-.32,2.12,.04,4.25,.05,light)}
  if(!fixed&&!strips){arcbar(a,R-.135,.908,span,.027,.018,smoke);arcbar(a,R-.135,.964,span,.011,.018,smoke)}
  arcbar(aa,7.27,4.36,.075,.222,4.11,carbon);arcbar(aa,7.27,4.24,.13,.026,4.11,iron)
  arcbar(aa,7.27,4.464,.124,.033,4.11,iron)
  if(i%2===0)arcbar(aa,7.26,4.21,.033,.019,3.48,light)
 }
 function steelMat(){return carbon}
 for(const a of [16.5*S,2*S]){
  const r=8.93;const x=r*Math.sin(a),z=r*Math.cos(a);box(x,2.34,z,5.85,1.83,.137,dark,a)
  part(new T.PlaneGeometry(5.48,1.37),word,Math.sin(a)*(r-.08),2.33,Math.cos(a)*(r-.08),0,a+Math.PI)
  arcbar(a,r-.05,1.415,5.88,.022,.083,iron);arcbar(a,r-.061,3.269,5.87,.018,.083,alloy)
 }
 round(10,4.568,.15,black);round(5.37,4.298,.21,carbon);round(5.32,4.174,.086,iron);round(5.255,4.111,.041,light);round(5.215,4.072,.053,black)
 for(let i=-7;i<=7;i++){const len=Math.sqrt(4.91**2-(i*.628)**2)*2;box(i*.628,4.023,0,.563,.041,len,carbon);box(i*.628,3.997,0,.524,.014,len-.12,light)}
 for(const [mat,parts] of batches){const geo=mergeGeometries(parts,false);const m=new T.Mesh(geo,mat);m.name='Pavilion '+mat.uuid.substring(0,5);m.receiveShadow=mat===diskMat||mat===basalt;room.add(m);parts.forEach(g=>g.dispose())}
 const hemi=new T.HemisphereLight(0xf2f8ff,0xabb7c1,.69);scene.add(hemi)
 const sun=new T.DirectionalLight(0xfff5e5,1.75);sun.position.set(4,7,4);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:1,far:19});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.009;scene.add(sun)
 const edge=new T.DirectionalLight(0xc1e3ff,1.3);edge.position.set(-4,2,-4);scene.add(edge)
 // The reflection probe uses actual pavilion geometry with bright softbox strips for the paint.
 const pm=new T.PMREMGenerator(renderer);let env=null
 const ready=Promise.all(loads).then(ok=>{
  if(!alive)return false
  const probe=new T.Scene();probe.background=scene.background;const shell=room.clone();probe.add(shell);probe.add(hemi.clone(),sun.clone());const boxLight=new T.MeshBasicMaterial({color:new T.Color(4.6,4.8,5.1)});const windowLight=new T.MeshBasicMaterial({color:new T.Color(1.5,1.65,1.85),side:T.BackSide});shell.traverse(o=>{if(o.material===light)o.material=boxLight;if(o.material===horizon)o.material=windowLight})
  env=pm.fromScene(probe,.008,.1,65,{size:256,position:new T.Vector3(0,1,0)});scene.environment=env.texture;boxLight.dispose();windowLight.dispose();pm.dispose();changed();return ok.every(Boolean)
 })
 const furniture=makeFurniture(room)
 const tiles=drawn(1024,1024,(c,w)=>{for(let i=0;i<12;i++)for(let j=0;j<12;j++){c.fillStyle=(i+j)%2?'#35383c':'#e7e8e8';c.fillRect(i*w/12,j*w/12,w/12+1,w/12+1);c.strokeStyle='#888a8c';c.lineWidth=1.6;c.strokeRect(i*w/12,j*w/12,w/12,w/12)}})
 const white=new T.Color(0xffffff),wall=new T.Color(),shine=new T.Color(),edgeTint=new T.Color()
 function apply(look){
  const t=lookup(look.theme),l=lookup(look.light),f=lookup(look.floor)
  wall.set(look.theme==='bespoke'?look.wall:t.color);const trim=look.theme==='bespoke'?look.trim:t.accent
  carbon.color.copy(wall);dark.color.copy(wall).multiplyScalar(.54);iron.color.copy(wall).lerp(white,.082)
  ember.color.set(trim);accent.color.set(trim)
  const custom=look.light==='rgb',power=custom?look.intensity/100:1
  shine.set(custom?look.beam:l.color);edgeTint.set(custom?look.rim:l.color)
  light.color.copy(shine).multiplyScalar(power);sun.color.copy(shine).lerp(white,custom?.24:.38);sun.intensity=1.75*power
  edge.color.copy(edgeTint).lerp(white,.12);edge.intensity=(look.light==='day'?1.3:2.7)*power
  hemi.color.copy(shine).lerp(white,.53);hemi.intensity=.69*Math.sqrt(power)
  scene.environmentIntensity=.76*(.48+.52*power)
  const floor=look.floor==='resin'?look.resin:f.color, grid=look.floor==='grid'
  for(const m of [diskMat,basalt]){
   const map=grid?tiles:color;if(m.map!==map){m.map=map;m.needsUpdate=true}
   m.color.set(grid?'#ffffff':floor);if(!grid&&m===basalt)m.color.multiplyScalar(1.47)
   m.roughness=look.floor==='resin'?.92-.79*look.finish/100:look.floor==='slate'?.39:grid?.43:m===basalt?.85:.64
   m.metalness=look.floor==='copper'?.74:look.floor==='resin'?.36:m===basalt?.06:.24
  }
  for(const [key,group] of Object.entries(furniture))group.visible=look.furniture.includes(key)
  renderer.shadowMap.needsUpdate=true;changed()
 }
 return {ready,apply,dispose(){alive=false;tiles.dispose();color.dispose();sun.shadow.dispose();env?.dispose();if(!env)pm.dispose();scene.environment=null;disposeTree(room);room.removeFromParent()}}
}
