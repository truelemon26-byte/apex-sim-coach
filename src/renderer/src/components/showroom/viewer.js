import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { pavilion, disposeTree, contactShade } from './pavilion.js'
import { loadKn5 } from './kn5.js'
import { classifyPart, categoryMaps } from './parts.js'
import { canvasRGBA, ddsDataUrl, drawPlateCanvas, plateNormalCanvas } from './plate.js'
import { decodeDDS } from './dds.js'
import badge from './assets/apex.svg'
import { ALLOY_CATALOG, DRIVE14_PACKED_ASSETS, alloyById } from './alloyCatalog.js'
import './showroom.css'
import './studio.css'

const views={Hero:[.81,.164],Front:[0,.119],Side:[Math.PI/2,.113],Rear:[Math.PI,.128],High:[-.64,.51]}
void DRIVE14_PACKED_ASSETS
void alloyById
import {openShop} from './shop.js'
import {collection} from './collection.js'
const furnitureViews={cabinet:.81,bench:2.53,racks:-.415,lounge:1.75}
export function mountShowroom(parent,close,options={}){
 const root=document.createElement('section');root.className='apx-studio';root.setAttribute('aria-label','APEX trackside showroom');root.tabIndex=-1
 root.innerHTML=`<div class="apx-stage"></div>
 <div class="apx-top"><div class="apx-title"><img alt="APEX"/><div><strong>APEX</strong><span>TRACKSIDE &nbsp; / &nbsp; SHOWROOM</span></div></div>
 <div class="apx-actions"><button data-cmd="library" aria-expanded="false">Library</button><button data-cmd="photo" hidden>Photo</button><button data-cmd="shop" class="apx-hot" aria-expanded="false">Customise</button><button data-cmd="open">＋ Open KN5</button><button data-cmd="folder">Car folder</button><button data-cmd="shot" title="Save 3840 × 2160 PNG">4K PNG</button>${close?'<button data-cmd="exit" aria-label="Close showroom">✕</button>':''}</div></div>
 <button class="apx-nav apx-prev" data-cmd="prev" title="Previous car (←)" aria-label="Previous car">‹</button><button class="apx-nav apx-next" data-cmd="next" title="Next car (→)" aria-label="Next car">›</button>
 <div class="apx-bottom"><div class="apx-details"><div class="apx-cap">DISPLAY &nbsp; / &nbsp; 01</div><div class="apx-car">Trackside Pavilion</div><div class="apx-note" role="status">Choose a car folder or drop an extracted .kn5 here.</div></div>
 <div class="apx-controls"><button data-cmd="specs">Specifications</button><button data-cmd="colours">Colours</button><button data-cmd="plate">Plate</button><select aria-label="Skin" hidden></select><div class="apx-strip">${Object.keys(views).map(v=>`<button data-cmd="${v}">${v}</button>`).join('')}</div><button data-cmd="spin" aria-pressed="false">Orbit</button><button data-cmd="clean" title="Toggle interface (H)">Hide UI</button></div></div>
 <div class="apx-drop" hidden>Drop a KN5 with optional DDS skin files</div><div class="apx-toast" role="alert" hidden></div>
 <aside class="apx-specs" hidden><div class="al-header"><strong>Specifications</strong><button data-cmd="specs" aria-label="Close specs">✕</button></div><dl></dl>${options.purchase?`<button data-cmd="buy" class="apx-buy" ${options.purchase.disabled?'disabled':''}>${options.purchase.label}</button>`:''}</aside>
 <aside class="apx-colours" hidden><div class="al-header"><strong>Colours</strong><button data-cmd="colours" aria-label="Close colours">✕</button></div>
  <label>Exterior <input type="color" data-tint="exterior" value="#ffffff" title="Body paint"></label>
  <label>Interior <input type="color" data-tint="interior" value="#ffffff" title="Seats / dash"></label>
  <label>Alloys <input type="color" data-tint="alloys" value="#ffffff" title="Wheels"></label>
  <label>Alloy model <select data-alloy>${ALLOY_CATALOG.map(a=>`<option value="${a.id}">${a.brand} — ${a.name}</option>`).join('')}</select></label>
  <label>Calipers <input type="color" data-tint="calipers" value="#ffffff" title="Brake calipers"></label>
  <label>Trim <input type="color" data-tint="trim" value="#ffffff" title="Plastic / carbon"></label>
  <label>Glass <input type="color" data-tint="glass" value="#1a2228" title="Windows"></label>
  <label>Glass opacity <input type="range" data-glass-opacity min="0.35" max="0.92" step="0.05" value="0.78" title="Darkness"></label>
  <label>Skin name <input data-skin-name placeholder="My colour" maxlength="24"></label>
  <button data-cmd="save-skin">Save as skin</button>
  <button data-cmd="reset-colours">Reset colours</button>
  <button data-cmd="apply-bake">Apply to AC</button>
 </aside>
 <aside class="apx-plate" hidden><div class="al-header"><strong>License Plate</strong><button data-cmd="plate" aria-label="Close plate">✕</button></div>
  <label>Text <input data-plate="text" maxlength="12" placeholder="ABC 123" value="APEX"></label>
  <label>Style <select data-plate="style"><option value="eu">European</option><option value="us">US</option><option value="jp">Japanese</option><option value="plain">Plain</option></select></label>
  <label>Bg <input type="color" data-plate="bg" value="#ffffff"></label>
  <label>Text colour <input type="color" data-plate="fg" value="#000000"></label>
  <button data-plate="apply">Apply plate</button>
  <button data-plate="install">Install to AC skin</button>
 </aside>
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
 let dead=false,queued=0,dirty=true,car=null,shade=null,loading=false,capturing=false,active='Hero',dim=new T.Vector3(2,1.52,4.35),chosen=null,hidden=false
 function update(){if(dead||capturing||queued)return;queued=requestAnimationFrame(tick)}
 function draw(){dirty=true;update()}
 function tick(){queued=0;if(dead||capturing)return;const moved=controls.update();if(dirty||moved||controls.autoRotate){renderer.render(scene,camera);dirty=false}if(moved||controls.autoRotate)update()}
 const env=pavilion(scene,renderer,draw)
 env.ready.then(ok=>{if(!dead&&!ok)message('Some pavilion maps failed to load.',true)}).catch(e=>{if(!dead)message(e.message,true)})
 function sized(){const w=Math.max(2,stage.clientWidth),h=Math.max(2,stage.clientHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2,3840/w,2160/h));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(active)go(active);else draw()}
 function spin(on){controls.autoRotate=on;$('[data-cmd="spin"]').setAttribute('aria-pressed',String(on));if(on){active='';pressed()}draw()}
 function pressed(){for(const b of root.querySelectorAll('.apx-strip button'))b.setAttribute('aria-pressed',String(b.dataset.cmd===active))}
 function go(v){spin(false);active=v;pressed();const furnishing=v in furnitureViews;const [az,alt]=furnishing?[furnitureViews[v],.105]:views[v],aspect=camera.aspect
  const width=dim.x*Math.abs(Math.cos(az))+dim.z*Math.abs(Math.sin(az));const depth=dim.z*Math.abs(Math.cos(az))+dim.x*Math.abs(Math.sin(az));const gap=Math.max(5.12,Math.min(8.3,(width+.5)/(.84*aspect)+depth*.39+1.31,7.68));const targetY=T.MathUtils.clamp(dim.y*.45,.58,1.09)
  const dist=furnishing?7.15:car?gap:7.25;camera.fov=furnishing?Math.min(83,Math.max(33,54/Math.max(.5,aspect))):T.MathUtils.clamp(2*Math.atan(Math.max((width*1.28)/Math.max(aspect,.26),(dim.y+Math.sin(alt)*depth)*1.52)/(2*(dist-.59)))*180/Math.PI,car?29:35,80)
  camera.updateProjectionMatrix();controls.target.set(0,targetY,0);const elev=Math.min(alt,Math.asin(Math.min(.99,(3.61-targetY)/dist)));camera.position.set(dist*Math.sin(az)*Math.cos(elev),targetY+dist*Math.sin(elev),dist*Math.cos(az)*Math.cos(elev));controls.minPolarAngle=Math.acos(Math.min(.97,(3.68-targetY)/controls.maxDistance));controls.update();draw()
 }
 controls.addEventListener('start',()=>{spin(false);active='';pressed()});controls.addEventListener('change',draw)
 const ro=new ResizeObserver(sized);ro.observe(stage);sized()
 function release(){for(const o of [car,shade])if(o){scene.remove(o);disposeTree(o)}car=null;shade=null}
 function setBusy(v){loading=v;root.classList.toggle('apx-loading',v);for(const b of root.querySelectorAll('[data-cmd="open"],[data-cmd="folder"],[data-cmd="shot"],select'))b.disabled=v}
 let skinMaps=new Map()
 const shop=openShop(root,env,options.profile,go,message)
 const collectionView=collection(root,options,{busy:setBusy,blocked:()=>capturing,message,
  specs:(info)=>{const p=root.querySelector('.apx-specs');const dl=p.querySelector('dl');const rows=[['Name',info.name],['Brand',info.brand],['Year',info.year],['Class',info.class],['Country',info.country],['Power',info.bhp?info.bhp+' bhp':''],['Weight',info.weight?info.weight+' kg':''],['Torque',info.torque?info.torque+' Nm':'']].filter(([,v])=>v);dl.innerHTML=rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');p.hidden=!rows.length},
  clear(){release();chosen=null;delete root.dataset.loaded;delete root.dataset.triangles;toast.hidden=true;renderer.shadowMap.needsUpdate=true;draw()},
  async mount(buffer,tex,name,key,stale){
   skinMaps=tex instanceof Map?new Map([...tex].map(([k,v])=>[String(k).toLowerCase(),v])):new Map()
   const obj=await loadKn5(buffer,tex);if(stale()){disposeTree(obj);return}
   const size=new T.Box3().setFromObject(obj,true).getSize(new T.Vector3())
   // A circuit KN5 is tens of metres. A car that is only longer than the pad (trucks, prototypes, open-wheelers) must still be shown.
   if(!(size.x>0&&size.y>0&&size.z>0)||size.x>80||size.z>80||size.y>30){disposeTree(obj);throw new Error('This model is larger than a car. Choose the car KN5, not the circuit.')}
   const fit=Math.min(1,6/size.x,7.15/size.z,3.78/size.y)
   if(fit<0.999){obj.scale.setScalar(fit);obj.updateMatrixWorld(true);size.multiplyScalar(fit)}
   release();car=obj;dim=size;shade=contactShade(car);scene.add(car,shade);renderer.shadowMap.needsUpdate=true;chosen={name};window.__apexShowroomUid=(window.__apexCarPath||'').split(/[\\/]/).pop()||name.replace(/\.kn5$/i,'')
   const info=obj.userData.kn5;note.textContent='KN5 v'+info.version+'  /  '+info.triangles.toLocaleString('en-US')+' triangles  /  '+(key?key.replaceAll('_',' ')+' · '+info.skinTextures.length+' skin maps':'Embedded paint');note.title=obj.userData.note
   if(info.warnings.length)message(info.warnings.length+' material notices. Hover over the details to review.',true)
   root.dataset.loaded='true';root.dataset.triangles=String(info.triangles);go(active||'Hero');loadCustom()
  }})
 const openFiles=collectionView.add
 for(const input of root.querySelectorAll('input[type=file]'))listen(input,'change',()=>{openFiles(input.files);input.value=''})
 for(const ev of ['dragenter','dragover','dragleave','drop'])listen(root,ev,e=>{e.preventDefault();if(ev==='drop'){drop.hidden=true;openFiles(e.dataTransfer.files)}else if(ev!=='dragleave')drop.hidden=false;else if(!root.contains(e.relatedTarget))drop.hidden=true})
 function hide(){if(shop.visible)shop.close();hidden=!hidden;root.classList.toggle('apx-hidden',hidden);$('.apx-show').hidden=!hidden}
 async function plateSpec(){
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  try{
   const info=await window.apex?.career?.skinPlateInfo?.(uid,!!window.__apexShowroomInstalled,path,skin)
   if(info?.width&&info?.height)return info
  }catch{}
  return {diffuse:'Plate_D.dds',normals:'Plate_NM.dds',width:1024,height:256}
 }
 async function makePlateTexture(){
  const spec=await plateSpec()
  const canvas=await drawPlateCanvas({
   text:root.querySelector('[data-plate=text]').value,
   style:root.querySelector('[data-plate=style]').value,
   bg:root.querySelector('[data-plate=bg]').value,
   fg:root.querySelector('[data-plate=fg]').value,
   width:spec.width,height:spec.height
  })
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;tex.flipY=false
  // AC plate UVs sit in negative V tiles (e.g. -7..-6). Clamp wrapping samples only the edge, so the text never appears.
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.userData.spec=spec
  return tex
 }
 async function writeToSkin(filename, dataUrl){
  if(!window.apex?.career?.writeSkinTexture)return false
  try{
   const uid=window.__apexShowroomUid||chosen?.name||''
   const path=window.__apexCarPath||''
   const skin=window.__apexCarSkin||''
   const ok=await window.apex.career.writeSkinTexture(uid,!!window.__apexShowroomInstalled,filename,dataUrl,path,skin)
   return !!ok
  }catch{return false}
 }
 async function applyPlate(){
  if(!car)return message('Load a car first',true)
  const tex=await makePlateTexture()
  let hit=0
  car.traverse(o=>{
   if(!o.isMesh||!o.material)return
   if(classifyPart(o)==='plate'){
    o.material.map=tex;o.material.color.set(0xffffff);o.material.needsUpdate=true;hit++
   }
  })
  draw()
  const spec=tex.userData.spec||await plateSpec()
  const diffuse=canvasRGBA(tex.image)
  const wroteD=await writeToSkin(spec.diffuse,ddsDataUrl(diffuse.data,diffuse.width,diffuse.height))
  const nm=plateNormalCanvas(tex.image)
  const nmPix=canvasRGBA(nm)
  const wroteN=await writeToSkin(spec.normals,ddsDataUrl(nmPix.data,nmPix.width,nmPix.height))
  const wrote=wroteD&&wroteN
  message(hit?(wrote?'Plate text written to '+spec.diffuse+' and '+spec.normals:'Plate shown in showroom — AC write failed (path missing or folder not writable)'):'No plate material found',!hit||!wrote)
  await capturePreview()
  saveCustom()
 }
 async function previewPlate(){
  if(!car)return
  const tex=await makePlateTexture()
  car.traverse(o=>{
   if(!o.isMesh||!o.material)return
   if(classifyPart(o)==='plate'){
    o.material.map=tex;o.material.color.set(0xffffff);o.material.needsUpdate=true
   }
  })
  draw()
 }
 function customKey(){return 'apex-custom-'+((window.__apexCarPath||chosen?.name||'unknown')+'|'+(window.__apexCarSkin||''))}
 function saveCustom(){
  if(!chosen)return
  const data={
   plate:{text:root.querySelector('[data-plate=text]').value,style:root.querySelector('[data-plate=style]').value,bg:root.querySelector('[data-plate=bg]').value,fg:root.querySelector('[data-plate=fg]').value},
   tints:{},
   glassOpacity:root.querySelector('[data-glass-opacity]')?.value||'0.78'
  }
  for(const t of root.querySelectorAll('[data-tint]'))data.tints[t.dataset.tint]=t.value
  try{
   localStorage.setItem(customKey(),JSON.stringify(data))
   if(data.tints.exterior)localStorage.setItem('apex-ext-'+ (chosen.name||''),data.tints.exterior)
   stashPreview()
  }catch{}
  persistCustom(customSpec())
 }
 function customSpec(){
  const data={
   plate:{text:root.querySelector('[data-plate=text]')?.value||'',style:root.querySelector('[data-plate=style]')?.value||'eu',bg:root.querySelector('[data-plate=bg]')?.value||'#ffffff',fg:root.querySelector('[data-plate=fg]')?.value||'#000000'},
   tints:{},
   maps:{},
   alloy:root.querySelector('[data-alloy]')?.value||'stock'
  }
  for(const t of root.querySelectorAll('[data-tint]'))data.tints[t.dataset.tint]=t.value
  if(car){
   for(const cat of ['exterior','interior','alloys','calipers','trim','glass'])data.maps[cat]=categoryMaps(car,cat)
  }
  return data
 }
 async function persistCustom(data){
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  try{await window.apex?.career?.saveCustomSkin?.(uid,!!window.__apexShowroomInstalled,data||customSpec(),path,skin)}catch{}
 }
 function previewKeys(){
  const keys=new Set()
  if(chosen?.name)keys.add(chosen.name)
  if(window.__apexShowroomUid)keys.add(window.__apexShowroomUid)
  const folder=(window.__apexCarPath||'').split(/[\\/]/).pop()
  if(folder)keys.add(folder)
  return [...keys]
 }
 function stashPreview(){
  if(!car||!renderer||!chosen)return ''
  try{
   renderer.render(scene,camera)
   const canvas=document.createElement('canvas')
   canvas.width=640;canvas.height=360
   canvas.getContext('2d').drawImage(renderer.domElement,0,0,canvas.width,canvas.height)
   const url=canvas.toDataURL('image/jpeg',0.82)
   const png=canvas.toDataURL('image/png')
   for(const key of previewKeys())localStorage.setItem('apex-preview-'+key,url)
   return {url,png}
  }catch{return null}
 }
 async function capturePreview(){
  const shot=stashPreview()
  if(!shot)return
  try{
   const wrote=await writeToSkin('preview.jpg',shot.url)
   await writeToSkin('livery.png',shot.png)
   window.dispatchEvent(new CustomEvent('apex:skin-updated',{detail:{path:window.__apexCarPath||'',skin:window.__apexCarSkin||'',preview:shot.url,wrote}}))
  }catch{}
 }
 async function loadCustom(){
  if(!chosen||!car)return
  try{
   const raw=localStorage.getItem(customKey());if(!raw)return
   const data=JSON.parse(raw)
   if(data.plate){
    root.querySelector('[data-plate=text]').value=data.plate.text||''
    root.querySelector('[data-plate=style]').value=data.plate.style||'eu'
    root.querySelector('[data-plate=bg]').value=data.plate.bg||'#ffffff'
    root.querySelector('[data-plate=fg]').value=data.plate.fg||'#000000'
    await previewPlate()
   }
   if(data.glassOpacity){
    const op=root.querySelector('[data-glass-opacity]');if(op)op.value=data.glassOpacity
   }
   if(data.tints){
    const order=['exterior','interior','alloys','calipers','trim','glass']
    for(const cat of order){
     const v=data.tints[cat];if(!v)continue
     const el=root.querySelector(`[data-tint=${cat}]`);if(el)el.value=v
     applyTint(cat,v)
    }
    draw()
   }
   persistCustom(customSpec())
  }catch{}
 }
 root.querySelector('[data-plate=apply]').onclick=applyPlate
 root.querySelector('[data-plate=install]').onclick=async()=>{
  if(!car||!chosen)return message('Load a car first',true)
  const tex=await makePlateTexture()
  const canvas=tex.image
  const spec=tex.userData.spec||await plateSpec()
  const diffuse=canvasRGBA(canvas)
  car.traverse(o=>{
   if(!o.isMesh||!o.material)return
   if(classifyPart(o)==='plate'){
    o.material.map=tex;o.material.color.set(0xffffff);o.material.needsUpdate=true
   }
  })
  draw()
  const wroteD=await writeToSkin(spec.diffuse,ddsDataUrl(diffuse.data,diffuse.width,diffuse.height))
  const nm=plateNormalCanvas(canvas)
  const nmPix=canvasRGBA(nm)
  const wroteN=await writeToSkin(spec.normals,ddsDataUrl(nmPix.data,nmPix.width,nmPix.height))
  message(wroteD&&wroteN?('Wrote '+spec.diffuse+' and '+spec.normals+' into the AC skin folder'):'Could not write the plate DDS files',!(wroteD&&wroteN))
  await capturePreview()
  saveCustom()
 }
 const tintCache=new Map()
 function recolorRGBA(src,hex){
  const tr=parseInt(hex.slice(1,3),16),tg=parseInt(hex.slice(3,5),16),tb=parseInt(hex.slice(5,7),16)
  const out=new Uint8Array(src.length)
  for(let i=0;i<src.length;i+=4){
   const lum=0.299*src[i]+0.587*src[i+1]+0.114*src[i+2]
   const shade=Math.max(0.42,Math.min(1,lum/180))
   out[i]=Math.round(tr*shade);out[i+1]=Math.round(tg*shade);out[i+2]=Math.round(tb*shade);out[i+3]=src[i+3]
  }
  return out
 }
 function recolorMap(map,hex){
  const img=map?.image
  const w=img?.width,h=img?.height
  if(!img||!w||!h)return map
  const key=(map.uuid||map.name||'map')+'|'+hex
  if(tintCache.has(key))return tintCache.get(key)
  let src=img.data
  if(!src){
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0)
   src=ctx.getImageData(0,0,w,h).data
  }
  const tex=new T.DataTexture(recolorRGBA(src,hex),w,h)
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=map.wrapS;tex.wrapT=map.wrapT;tex.flipY=map.flipY;tex.needsUpdate=true;tex.name=map.name
  tintCache.set(key,tex)
  return tex
 }
 function applyTint(cat,value){
  if(!car)return
  const col=new T.Color(value)
  car.traverse(o=>{
   if(!o.isMesh||!o.material)return
   if(classifyPart(o)!==cat)return
   const orig=o.userData.paint
   if(orig){
    o.material.normalMap=orig.normalMap
    o.material.map=orig.map
   }
   if(cat==='glass'){
    o.material.color.copy(col)
   }else if(value==='#ffffff'&&orig){
    o.material.color.copy(orig.color)
   }else if(orig?.map){
    o.material.map=recolorMap(orig.map,value)
    o.material.color.set(0xffffff)
   }else o.material.color.copy(col)
   o.material.needsUpdate=true
   if(cat==='glass'){
    const op=parseFloat(root.querySelector('[data-glass-opacity]')?.value||0.78)
    o.material.transparent=true;o.material.opacity=Math.max(op,0.62);o.material.depthWrite=false
   }
  })
 }
 for(const tint of root.querySelectorAll('[data-tint]')){
  tint.oninput=()=>{
   if(!car)return
   applyTint(tint.dataset.tint,tint.value)
   draw();saveCustom()
  }
 }
 root.querySelector('[data-glass-opacity]')?.addEventListener('input',()=>{
  const glass=root.querySelector('[data-tint=glass]');if(glass)glass.dispatchEvent(new Event('input'))
 })
 const bakeCanvas=document.createElement('canvas')
 const bakeCtx=bakeCanvas.getContext('2d')
 const lastUrls=new Map()
 function asBytes(buf){
  if(!buf)return null
  if(buf instanceof Uint8Array)return buf
  if(buf instanceof ArrayBuffer)return new Uint8Array(buf)
  if(buf.buffer)return new Uint8Array(buf.buffer,buf.byteOffset||0,buf.byteLength||buf.length)
  return new Uint8Array(buf)
 }
 function tintRGBA(pixels,hex){
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16)
  const out=new Uint8Array(pixels)
  for(let i=0;i<out.length;i+=4){
   out[i]=Math.round(out[i]*r/255)
   out[i+1]=Math.round(out[i+1]*g/255)
   out[i+2]=Math.round(out[i+2]*b/255)
  }
  return out
 }
 function solidRGBA(hex,w,h){
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16)
  const out=new Uint8Array(w*h*4)
  for(let i=0;i<w*h;i++){out[i*4]=r;out[i*4+1]=g;out[i*4+2]=b;out[i*4+3]=255}
  return out
 }
 async function decodeSkinTexture(name,buf){
  const bytes=asBytes(buf)
  if(!bytes)return null
  if(/\.dds$/i.test(name)||(bytes[0]===0x44&&bytes[1]===0x44&&bytes[2]===0x53)){
   try{return decodeDDS(bytes,4096)}catch{return null}
  }
  try{
   const blob=new Blob([bytes])
   const bmp=await createImageBitmap(blob)
   bakeCanvas.width=bmp.width;bakeCanvas.height=bmp.height
   bakeCtx.drawImage(bmp,0,0)
   const img=bakeCtx.getImageData(0,0,bmp.width,bmp.height)
   return {pixels:new Uint8Array(img.data),width:bmp.width,height:bmp.height}
  }catch{return null}
 }
 function pngDataUrl(rgba,w,h){
  bakeCanvas.width=w;bakeCanvas.height=h
  bakeCtx.putImageData(new ImageData(new Uint8ClampedArray(rgba),w,h),0,0)
  return bakeCanvas.toDataURL('image/png')
 }
 async function writeTintedMap(mapName,hex){
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  let files=[]
  try{files=await window.apex?.career?.listSkinFiles?.(uid,!!window.__apexShowroomInstalled,path,skin)||[]}catch{}
  const file=files.find(n=>n.toLowerCase()===String(mapName).toLowerCase())||mapName
  const buf=skinMaps.get(String(mapName).toLowerCase())||skinMaps.get(String(file).toLowerCase())
  const decoded=buf?await decodeSkinTexture(file,buf):null
  const pixels=decoded?tintRGBA(decoded.pixels,hex):solidRGBA(hex,1024,1024)
  const w=decoded?.width||1024,h=decoded?.height||1024
  const url=/\.dds$/i.test(file)?ddsDataUrl(pixels,w,h):pngDataUrl(pixels,w,h)
  const ok=await writeToSkin(file,url)
  if(ok)lastUrls.set(file,url)
  return ok
 }
 async function bakeAndApply(){
  if(!car)return message('Load a car first',true)
  message('Baking…')
  const jobs=[]
  const plateTex=await makePlateTexture()
  const plate=plateTex.userData.spec||await plateSpec()
  const diffuse=canvasRGBA(plateTex.image)
  const plateUrl=ddsDataUrl(diffuse.data,diffuse.width,diffuse.height)
  const nm=plateNormalCanvas(plateTex.image)
  const nmPix=canvasRGBA(nm)
  const nmUrl=ddsDataUrl(nmPix.data,nmPix.width,nmPix.height)
  plateTex.dispose?.()
  jobs.push(writeToSkin(plate.diffuse,plateUrl).then(ok=>{if(ok)lastUrls.set(plate.diffuse,plateUrl);return ok}))
  jobs.push(writeToSkin(plate.normals,nmUrl).then(ok=>{if(ok)lastUrls.set(plate.normals,nmUrl);return ok}))
  const results=await Promise.all(jobs)
  const spec=customSpec()
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  let painted={ok:false,wrote:[]}
  try{painted=await window.apex?.career?.applyCustomSkin?.(uid,!!window.__apexShowroomInstalled,spec,path,skin)||painted}catch{}
  const wrote=results.filter(Boolean).length+(painted.wrote?.length||0)
  message(wrote?`Applied ${wrote} texture(s) to the AC skin. Launch the career car to spawn these colours.`:'Write failed — check car is linked and AC folder is writable',!wrote)
  await capturePreview()
  saveCustom()
 }
 root.querySelector('[data-cmd=apply-bake]')?.addEventListener('click',bakeAndApply)
 root.querySelector('[data-cmd=save-skin]')?.addEventListener('click',async()=>{
  const name=(root.querySelector('[data-skin-name]')?.value||'').trim()
  if(!name)return message('Enter a skin name first',true)
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  const created=await window.apex?.career?.createSkin?.(uid,!!window.__apexShowroomInstalled,name,path,skin)
  if(!created)return message('Could not create that skin folder. Pick a new name.',true)
  window.__apexCarSkin=name
  const sel=root.querySelector('select[aria-label=Skin]')
  if(sel){
   if(![...sel.options].some(o=>o.value===name))sel.appendChild(new Option(name.replaceAll('_',' ')+' (Exterior)',name))
   sel.value=name;sel.hidden=false
  }
  await bakeAndApply()
  message('Saved skin "'+name+'" into the AC skins folder')
 })
 root.querySelector('[data-cmd=reset-colours]')?.addEventListener('click',async()=>{
  if(!car)return
  const uid=window.__apexShowroomUid||chosen?.name||''
  const path=window.__apexCarPath||''
  const skin=window.__apexCarSkin||''
  try{await window.apex?.career?.restoreSkin?.(uid,!!window.__apexShowroomInstalled,path,skin)}catch{}
  car.traverse(o=>{
   if(!o.isMesh||!o.material)return
   const orig=o.userData.paint
   if(orig){
    o.material.color.copy(orig.color)
    o.material.map=orig.map
    o.material.normalMap=orig.normalMap
    o.material.opacity=orig.opacity
    o.material.transparent=orig.transparent
    o.material.depthWrite=orig.depthWrite
   }else o.material.color.set(0xffffff)
   o.material.needsUpdate=true
  })
  for(const t of root.querySelectorAll('[data-tint]'))t.value=t.dataset.tint==='glass'?'#1a2228':'#ffffff'
  const op=root.querySelector('[data-glass-opacity]');if(op)op.value='0.78'
  const text=root.querySelector('[data-plate=text]');if(text)text.value='APEX'
  const style=root.querySelector('[data-plate=style]');if(style)style.value='eu'
  const bg=root.querySelector('[data-plate=bg]');if(bg)bg.value='#ffffff'
  const fg=root.querySelector('[data-plate=fg]');if(fg)fg.value='#000000'
  try{
   localStorage.removeItem(customKey())
   for(const key of previewKeys())localStorage.removeItem('apex-preview-'+key)
  }catch{}
  window.dispatchEvent(new CustomEvent('apex:skin-updated',{detail:{path,skin,preview:null,wrote:true}}))
  draw();message('Colours and original skin restored')
 })
 async function capture(){if(capturing||loading||dead)return;await env.ready;if(dead||capturing||loading)return;capturing=true;const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio(),fov=camera.fov,aspect=camera.aspect
  try{renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);camera.aspect=16/9;camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1.24,Math.max(.68,aspect/camera.aspect)))*180/Math.PI;camera.updateProjectionMatrix();renderer.render(scene,camera)
   const png=await new Promise(r=>renderer.domElement.toBlob(r,'image/png'));if(!png)throw new Error('No PNG returned');if(dead)return
   const url=URL.createObjectURL(png),a=document.createElement('a');a.download='APEX-'+(chosen?.name.replace(/\.kn5$/i,'')||'Trackside')+'-4K.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);message('3840 × 2160 PNG ready')
  }catch{message('4K export unavailable on this graphics device.',true)}finally{if(!dead){renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();capturing=false;draw()}}
 }
 listen(root,'click',e=>{const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return;if(cmd==='library')collectionView.toggle();else if(cmd==='photo')collectionView.photo();else if(cmd==='shop')shop.toggle();else if(cmd==='buy'){const bought=options.purchase?.buy?.();if(bought===false){message('Could not buy this car. Check credits, garage space, and that a career is open.',true);return}const b=e.target.closest('button');if(b){b.textContent='Owned';b.disabled=true}}else if(cmd==='prev'||cmd==='next')collectionView.move(cmd==='next'?1:-1);else if(cmd in views)go(cmd);else if(cmd==='spin')spin(!controls.autoRotate);else if(cmd==='clean')hide();else if(cmd==='specs'){const p=root.querySelector('.apx-specs');p.hidden=!p.hidden}else if(cmd==='colours'){const p=root.querySelector('.apx-colours');p.hidden=!p.hidden}else if(cmd==='plate'){const p=root.querySelector('.apx-plate');p.hidden=!p.hidden}else if(cmd==='open')$('[data-files]').click();else if(cmd==='folder')$('[data-dir]').click();else if(cmd==='shot')capture();else if(cmd==='exit')close?.()})
 listen(renderer.domElement,'dblclick',()=>go('Hero'));listen(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();message('Graphics context lost. Reopen the showroom if it does not recover.',true)})
 listen(window,'keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target===sel||e.target.tagName==='INPUT')return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();if(!e.repeat)collectionView.move(e.key==='ArrowRight'?1:-1)}else if(e.key==='Escape'){if(shop.visible)shop.close();else if(hidden)hide();else close?.()}else if(e.key.toLowerCase()==='h')hide();else if(e.key.toLowerCase()==='r')go('Hero')})
 return ()=>{dead=true;collectionView.stop();cancelAnimationFrame(queued);clearTimeout(msgTimer);ctl.abort();ro.disconnect();controls.dispose();env.dispose();release();renderer.dispose();root.remove()}
}
