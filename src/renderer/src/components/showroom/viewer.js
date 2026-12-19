import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { pavilion, disposeTree, contactShade } from './pavilion.js'
import { loadKn5 } from './kn5.js'
import badge from './assets/apex.svg'
import './showroom.css'

const views={Hero:[.81,.164],Front:[0,.119],Side:[Math.PI/2,.113],Rear:[Math.PI,.128],High:[-.64,.51]}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const bytesLimit=512*1024*1024
const shortName=n=>n.replace(/\.kn5$/i,'').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase())
const base=n=>n.split(/[\\/]/).pop().toLowerCase()
export function mountShowroom(parent,close){
 const root=document.createElement('section');root.className='apx-studio';root.setAttribute('aria-label','APEX trackside showroom');root.tabIndex=-1
 root.innerHTML=`<div class="apx-stage"></div>
 <div class="apx-top"><div class="apx-title"><img alt="APEX"/><div><strong>APEX</strong><span>TRACKSIDE &nbsp; / &nbsp; SHOWROOM</span></div></div>
 <div class="apx-actions"><button data-cmd="open" class="apx-hot">＋ Open KN5</button><button data-cmd="folder">Car folder</button><button data-cmd="shot" title="Save 3840 × 2160 PNG">4K PNG</button>${close?'<button data-cmd="exit" aria-label="Close showroom">✕</button>':''}</div></div>
 <div class="apx-bottom"><div class="apx-details"><div class="apx-cap">DISPLAY &nbsp; / &nbsp; 01</div><div class="apx-car">Trackside Pavilion</div><div class="apx-note" role="status">Choose a car folder or drop an extracted .kn5 here.</div></div>
 <div class="apx-controls"><select aria-label="Skin" hidden></select><div class="apx-strip">${Object.keys(views).map(v=>`<button data-cmd="${v}">${v}</button>`).join('')}</div><button data-cmd="spin" aria-pressed="false">Orbit</button><button data-cmd="clean" title="Toggle interface (H)">Hide UI</button></div></div>
 <div class="apx-drop" hidden>Drop a KN5 with optional DDS skin files</div><div class="apx-toast" role="alert" hidden></div>
 <input type="file" accept=".kn5,.dds,.png" multiple hidden data-files><input type="file" webkitdirectory multiple hidden data-dir>
 <button class="apx-show" data-cmd="clean" hidden>Show UI</button>`
 parent.appendChild(root);root.focus();const $=q=>root.querySelector(q);$('img').src=badge
 const stage=$('.apx-stage'),note=$('.apx-note'),sel=$('select'),toast=$('.apx-toast'),drop=$('.apx-drop');const ctl=new AbortController();const listen=(el,ev,fn)=>el.addEventListener(ev,fn,{signal:ctl.signal});let msgTimer
 function message(txt,error=false){clearTimeout(msgTimer);toast.textContent=txt;toast.hidden=false;toast.classList.toggle('apx-error',error);msgTimer=setTimeout(()=>toast.hidden=true,error?10000:3200)}
 let renderer
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})}catch(e){stage.textContent='WebGL 2 is unavailable. Enable hardware acceleration and reopen the showroom.';if(close)listen($('[data-cmd="exit"]'),'click',close);return ()=>{ctl.abort();root.remove()}}
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 stage.appendChild(renderer.domElement);const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.044,95);camera.position.set(4,1.9,5)
 const controls=new OrbitControls(camera,renderer.domElement);controls.enablePan=false;controls.enableDamping=true;controls.dampingFactor=.095;controls.autoRotateSpeed=.56;controls.minDistance=1.15;controls.maxDistance=8.53;controls.maxPolarAngle=1.565;controls.minPolarAngle=1.18
 let dead=false,queued=0,dirty=true,car=null,shade=null,loading=false,capturing=false,active='Hero',dim=new T.Vector3(2,1.52,4.35),chosen=null,skins=new Map(),skinName='',hidden=false
 function update(){if(dead||capturing||queued)return;queued=requestAnimationFrame(tick)}
 function draw(){dirty=true;update()}
 function tick(){queued=0;if(dead||capturing)return;const moved=controls.update();if(dirty||moved||controls.autoRotate){renderer.render(scene,camera);dirty=false}if(moved||controls.autoRotate)update()}
 const env=pavilion(scene,renderer,draw)
 env.ready.then(ok=>{if(!dead&&!ok)message('Some pavilion maps failed to load.',true)}).catch(e=>{if(!dead)message(e.message,true)})
 function sized(){const w=Math.max(2,stage.clientWidth),h=Math.max(2,stage.clientHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,3840/w,2160/h));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(active)go(active);else draw()}
 function spin(on){controls.autoRotate=on;$('[data-cmd="spin"]').setAttribute('aria-pressed',String(on));if(on){active='';pressed()}draw()}
 function pressed(){for(const b of root.querySelectorAll('.apx-strip button'))b.setAttribute('aria-pressed',String(b.dataset.cmd===active))}
 function go(v){spin(false);active=v;pressed();const [az,alt]=views[v],aspect=camera.aspect
  const width=dim.x*Math.abs(Math.cos(az))+dim.z*Math.abs(Math.sin(az));const depth=dim.z*Math.abs(Math.cos(az))+dim.x*Math.abs(Math.sin(az));const gap=Math.max(5.12,Math.min(8.3,(width+.5)/(.84*aspect)+depth*.39+1.31,7.68));const targetY=T.MathUtils.clamp(dim.y*.45,.58,1.09)
  const dist=car?gap:7.25;camera.fov=T.MathUtils.clamp(2*Math.atan(Math.max((width*1.28)/Math.max(aspect,.26),(dim.y+Math.sin(alt)*depth)*1.52)/(2*(dist-.59)))*180/Math.PI,car?29:35,80)
  camera.updateProjectionMatrix();controls.target.set(0,targetY,0);const elev=Math.min(alt,Math.asin(Math.min(.99,(3.61-targetY)/dist)));camera.position.set(dist*Math.sin(az)*Math.cos(elev),targetY+dist*Math.sin(elev),dist*Math.cos(az)*Math.cos(elev));controls.minPolarAngle=Math.acos(Math.min(.97,(3.68-targetY)/controls.maxDistance));controls.update();draw()
 }
 controls.addEventListener('start',()=>{spin(false);active='';pressed()});controls.addEventListener('change',draw)
 const ro=new ResizeObserver(sized);ro.observe(stage);sized()
 function release(){for(const o of [car,shade])if(o){scene.remove(o);disposeTree(o)}car=null;shade=null}
 function setBusy(v){loading=v;root.classList.toggle('apx-loading',v);for(const b of root.querySelectorAll('[data-cmd="open"],[data-cmd="folder"],[data-cmd="shot"],select'))b.disabled=v}
 async function install(model,styles,key){
  if(loading||dead||capturing)return
  if(!model||!model.size||model.size>bytesLimit){message('Select an extracted car .kn5 file up to 512 MB.',true);return}
  const oldnote=note.textContent;setBusy(true);note.textContent='Loading '+model.name+' …';toast.hidden=true
  try{
   await nextFrame();const files=styles.get(key)||[],tex=new Map();if(files.reduce((v,f)=>v+f.size,0)>384*1024*1024)throw new Error('This skin exceeds the 384 MB texture file limit.')
   for(const f of files){if(dead)return;tex.set(base(f.name),await f.arrayBuffer())}
   const obj=await loadKn5(await model.arrayBuffer(),tex);if(dead){disposeTree(obj);return}
   const size=new T.Box3().setFromObject(obj,true).getSize(new T.Vector3());if(size.x>6||size.z>7.15||size.y>3.78){disposeTree(obj);throw new Error('This model is larger than the display pad. Choose the car, not the circuit.')}
   release();car=obj;dim=size;shade=contactShade(car);scene.add(car,shade);renderer.shadowMap.needsUpdate=true;chosen=model;skins=styles;skinName=key
   sel.replaceChildren(new Option('Embedded paint',''),...[...skins.keys()].map(s=>new Option(s.replaceAll('_',' '),s)));sel.hidden=styles.size===0;sel.value=key
   const info=obj.userData.kn5;$('.apx-car').textContent=shortName(model.name);note.textContent=`KN5 v${info.version}  /  ${info.triangles.toLocaleString('en-US')} triangles  /  ${key?info.skinTextures.length+' skin maps':'Embedded paint'}`;note.title=obj.userData.note
   if(info.warnings.length)message(`${info.warnings.length} material notices. Hover over the model details to review.`,true)
   root.dataset.loaded='true';root.dataset.triangles=String(info.triangles);go('Hero')
  }catch(err){if(!dead){note.textContent=oldnote;sel.value=skinName;message(err?.message||'Could not open this car.',true)}}finally{if(!dead)setBusy(false)}
 }
 function openFiles(list){const files=Array.from(list);if(!files.length)return
  const models=files.filter(f=>/\.kn5$/i.test(f.name)&&!/^collider\.kn5$/i.test(f.name)&&!/(?:^|[\\/])(?:extension|animations|skins)[\\/]/i.test(f.webkitRelativePath||'')).sort((a,b)=>b.size-a.size)
  const model=models[0];if(!model){message('Choose the main .kn5 or an extracted car folder, not an archive or collider.',true);return}
  const styles=new Map();for(const f of files){if(!/\.(dds|png)$/i.test(f.name))continue;const path=f.webkitRelativePath||'';const key=path?path.match(/\/skins\/([^/]+)\/[^/]+$/i)?.[1]:'Selected skin';if(!key)continue;if(!styles.has(key))styles.set(key,[]);styles.get(key).push(f)}
  install(model,styles,styles.keys().next().value||'')
 }
 listen(sel,'change',()=>{if(chosen)install(chosen,skins,sel.value)})
 for(const input of root.querySelectorAll('input[type=file]'))listen(input,'change',()=>{openFiles(input.files);input.value=''})
 for(const ev of ['dragenter','dragover','dragleave','drop'])listen(root,ev,e=>{e.preventDefault();if(ev==='drop'){drop.hidden=true;openFiles(e.dataTransfer.files)}else if(ev!=='dragleave')drop.hidden=false;else if(!root.contains(e.relatedTarget))drop.hidden=true})
 function hide(){hidden=!hidden;root.classList.toggle('apx-hidden',hidden);$('.apx-show').hidden=!hidden}
 async function capture(){if(capturing||loading||dead)return;await env.ready;if(dead||capturing||loading)return;capturing=true;const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio(),fov=camera.fov,aspect=camera.aspect
  try{renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);camera.aspect=16/9;camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1.24,Math.max(.68,aspect/camera.aspect)))*180/Math.PI;camera.updateProjectionMatrix();renderer.render(scene,camera)
   const png=await new Promise(r=>renderer.domElement.toBlob(r,'image/png'));if(!png)throw new Error('No PNG returned');if(dead)return
   const url=URL.createObjectURL(png),a=document.createElement('a');a.download='APEX-'+(chosen?.name.replace(/\.kn5$/i,'')||'Trackside')+'-4K.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);message('3840 × 2160 PNG ready')
  }catch{message('4K export unavailable on this graphics device.',true)}finally{if(!dead){renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();capturing=false;draw()}}
 }
 listen(root,'click',e=>{const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return;if(cmd in views)go(cmd);else if(cmd==='spin')spin(!controls.autoRotate);else if(cmd==='clean')hide();else if(cmd==='open')$('[data-files]').click();else if(cmd==='folder')$('[data-dir]').click();else if(cmd==='shot')capture();else if(cmd==='exit')close?.()})
 listen(renderer.domElement,'dblclick',()=>go('Hero'));listen(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();message('Graphics context lost. Reopen the showroom if it does not recover.',true)})
 listen(window,'keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target===sel)return;if(e.key==='Escape'){if(hidden)hide();else close?.()}else if(e.key.toLowerCase()==='h')hide();else if(e.key.toLowerCase()==='r')go('Hero')})
 return ()=>{dead=true;cancelAnimationFrame(queued);clearTimeout(msgTimer);ctl.abort();ro.disconnect();controls.dispose();env.dispose();release();renderer.dispose();root.remove()}
}
