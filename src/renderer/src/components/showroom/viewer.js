import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { pavilion, disposeTree, contactShade } from './pavilion.js'
import { loadKn5 } from './kn5.js'
import badge from './assets/apex.svg'
import './showroom.css'
import './studio.css'

const views={Hero:[.81,.164],Front:[0,.119],Side:[Math.PI/2,.113],Rear:[Math.PI,.128],High:[-.64,.51]}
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
  <label>Trim <input type="color" data-tint="trim" value="#ffffff" title="Plastic / carbon"></label>
  <label>Glass <input type="color" data-tint="glass" value="#88aacc" title="Windows"></label>
  <label>Glass opacity <input type="range" data-glass-opacity min="0.15" max="0.85" step="0.05" value="0.55" title="Transparency"></label>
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
 const shop=openShop(root,env,options.profile,go,message)
 const collectionView=collection(root,options,{busy:setBusy,blocked:()=>capturing,message,
  specs:(info)=>{const p=root.querySelector('.apx-specs');const dl=p.querySelector('dl');const rows=[['Name',info.name],['Brand',info.brand],['Year',info.year],['Class',info.class],['Country',info.country],['Power',info.bhp?info.bhp+' bhp':''],['Weight',info.weight?info.weight+' kg':''],['Torque',info.torque?info.torque+' Nm':'']].filter(([,v])=>v);dl.innerHTML=rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');p.hidden=!rows.length},
  clear(){release();chosen=null;delete root.dataset.loaded;delete root.dataset.triangles;toast.hidden=true;renderer.shadowMap.needsUpdate=true;draw()},
  async mount(buffer,tex,name,key,stale){
   const obj=await loadKn5(buffer,tex);if(stale()){disposeTree(obj);return}
   const size=new T.Box3().setFromObject(obj,true).getSize(new T.Vector3());if(size.x>6||size.z>7.15||size.y>3.78){disposeTree(obj);throw new Error('This model is larger than the display pad. Choose the car, not the circuit.')}
   release();car=obj;dim=size;shade=contactShade(car);scene.add(car,shade);renderer.shadowMap.needsUpdate=true;chosen={name};window.__apexShowroomUid=name.replace(/\.kn5$/i,'')
   const info=obj.userData.kn5;note.textContent='KN5 v'+info.version+'  /  '+info.triangles.toLocaleString('en-US')+' triangles  /  '+(key?key.replaceAll('_',' ')+' · '+info.skinTextures.length+' skin maps':'Embedded paint');note.title=obj.userData.note
   if(info.warnings.length)message(info.warnings.length+' material notices. Hover over the details to review.',true)
   root.dataset.loaded='true';root.dataset.triangles=String(info.triangles);go(active||'Hero');loadCustom()
  }})
 const openFiles=collectionView.add
 for(const input of root.querySelectorAll('input[type=file]'))listen(input,'change',()=>{openFiles(input.files);input.value=''})
 for(const ev of ['dragenter','dragover','dragleave','drop'])listen(root,ev,e=>{e.preventDefault();if(ev==='drop'){drop.hidden=true;openFiles(e.dataTransfer.files)}else if(ev!=='dragleave')drop.hidden=false;else if(!root.contains(e.relatedTarget))drop.hidden=true})
 function hide(){if(shop.visible)shop.close();hidden=!hidden;root.classList.toggle('apx-hidden',hidden);$('.apx-show').hidden=!hidden}
 async function makePlateTexture(){
  const text=(root.querySelector('[data-plate=text]').value||'APEX').toUpperCase().slice(0,12)
  const style=root.querySelector('[data-plate=style]').value
  const bg=root.querySelector('[data-plate=bg]').value
  const fg=root.querySelector('[data-plate=fg]').value
  const c=document.createElement('canvas');c.width=1024;c.height=512
  const ctx=c.getContext('2d')
  ctx.clearRect(0,0,1024,512)
  ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512)
  if(style==='eu'){ctx.fillStyle='#003399';ctx.fillRect(0,0,120,512);ctx.fillStyle='#ffcc00';ctx.font='bold 80px sans-serif';ctx.fillText('EU',10,280)}
  else if(style==='us'){ctx.strokeStyle='#000';ctx.lineWidth=16;ctx.strokeRect(8,8,1008,496)}
  else if(style==='jp'){ctx.fillStyle='#1a5f1a';ctx.fillRect(0,0,1024,80);ctx.fillStyle='#fff';ctx.font='40px sans-serif';ctx.fillText('JAPAN',380,55)}
  ctx.fillStyle=fg;ctx.font='bold 140px monospace';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.strokeStyle='#000';ctx.lineWidth=8;ctx.strokeText(text,style==='eu'?560:512,280)
  ctx.fillText(text,style==='eu'?560:512,280)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;tex.flipY=false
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
   const n=((o.name||'')+' '+(o.material.name||'')+' '+(o.material.map?.name||'')).toLowerCase()
   if(/plate|licence|license|numberplate|number_plate|ext_plate/.test(n)){
    const old=o.material.map
    if(old&&old!==tex){old.dispose?.();o.material.map=null}
    if(o.material.normalMap){o.material.normalMap.dispose?.();o.material.normalMap=null}
    o.material.map=tex;o.material.color.set(0xffffff);o.material.needsUpdate=true;hit++
   }
  })
  draw()
  const dataUrl=tex.image.toDataURL('image/png')
  const wrote=await writeToSkin('Plate_D.png',dataUrl)
  message(hit?(wrote?'Plate applied and written to AC skin':'Plate applied in showroom — AC write failed (path missing or folder not writable)'):'No plate material found',!hit)
  saveCustom()
 }
 function customKey(){return 'apex-custom-'+(chosen?.name||'unknown')}
 function saveCustom(){
  if(!chosen)return
  const data={
   plate:{text:root.querySelector('[data-plate=text]').value,style:root.querySelector('[data-plate=style]').value,bg:root.querySelector('[data-plate=bg]').value,fg:root.querySelector('[data-plate=fg]').value},
   tints:{}
  }
  for(const t of root.querySelectorAll('[data-tint]'))data.tints[t.dataset.tint]=t.value
  try{
   localStorage.setItem(customKey(),JSON.stringify(data))
   if(data.tints.exterior)localStorage.setItem('apex-ext-'+ (chosen.name||''),data.tints.exterior)
   capturePreview()
  }catch{}
 }
 function capturePreview(){
  if(!car||!renderer||!chosen)return
  try{
   const prevSize=renderer.getSize(new T.Vector2())
   renderer.setSize(320,180,false)
   renderer.render(scene,camera)
   const url=renderer.domElement.toDataURL('image/jpeg',0.7)
   localStorage.setItem('apex-preview-'+ (chosen.name||''),url)
   renderer.setSize(prevSize.x,prevSize.y,false)
   draw()
  }catch{}
 }
 function loadCustom(){
  if(!chosen||!car)return
  try{
   const raw=localStorage.getItem(customKey());if(!raw)return
   const data=JSON.parse(raw)
   if(data.plate){
    root.querySelector('[data-plate=text]').value=data.plate.text||''
    root.querySelector('[data-plate=style]').value=data.plate.style||'eu'
    root.querySelector('[data-plate=bg]').value=data.plate.bg||'#ffffff'
    root.querySelector('[data-plate=fg]').value=data.plate.fg||'#000000'
    applyPlate()
   }
   if(data.tints){
    // Apply all tints in one controlled pass so order is stable
    const order=['exterior','interior','alloys','trim','glass']
    for(const cat of order){
     const v=data.tints[cat];if(!v)continue
     const el=root.querySelector(`[data-tint=${cat}]`);if(el)el.value=v
     const col=new T.Color(v)
     car.traverse(o=>{
      if(!o.isMesh||!o.material)return
      const n=((o.material.name||'')+' '+(o.name||'')).toLowerCase()
      let match=false
      if(cat==='exterior') match=/paint|body|livery|carpaint|skin|exterior|ext_|car_paint|bodypaint|body_paint/.test(n)&&!/int|seat|dash|cabin|rim|wheel|alloy|glass|window|interior|door|handle|light|lamp|skirt|arch|splitter|aero|surround|frame|plastic|trim|bumper|grill|badge|mirror|caliper|spoke|disc|tyre|tire/.test(n)
      else if(cat==='interior') match=/int(erior)?|seat|cloth|leather|dash|cabin|cockpit/.test(n)&&!/paint|body|livery|carpaint|exterior/.test(n)
      else if(cat==='alloys') match=/rim|wheel|alloy|disc|caliper|spoke/.test(n)
      else if(cat==='glass') match=/glass|window|windscreen|windshield|rear.?glass|back.?window|side.?glass/.test(n)
      else match=/trim|plastic|carbon|chrome|badge|grill|skirt|arch|splitter|aero|surround|frame|bumper|mirror|side.?skirt/.test(n)&&!/paint|body|livery|carpaint|glass|window|int|seat/.test(n)
      else if(cat==='interior') match=/int(erior)?|seat|cloth|leather|dash|cabin|cockpit/.test(n)&&!/paint|body|livery|carpaint|exterior/.test(n)
      else if(cat==='alloys') match=/rim|wheel|alloy|disc|caliper|spoke/.test(n)
      else if(cat==='glass') match=/glass|window|windscreen|windshield/.test(n)
      else match=/trim|plastic|carbon|chrome|badge|grill|skirt|bumper|mirror/.test(n)&&!/paint|body|livery|carpaint|glass|window|int|seat/.test(n)
      if(match){o.material.color.copy(col);o.material.needsUpdate=true}
     })
    }
    draw()
   }
  }catch{}
 }
 root.querySelector('[data-plate=apply]').onclick=applyPlate
 root.querySelector('[data-plate=install]').onclick=async()=>{
  if(!car||!chosen)return message('Load a car first',true)
  const tex=await makePlateTexture()
  const canvas=tex.image
  canvas.toBlob(async blob=>{
   if(!blob)return message('Could not generate plate',true)
   // Best-effort: download for the user to drop into the skin folder as Plate_D.png
   const url=URL.createObjectURL(blob),a=document.createElement('a')
   a.download='Plate_D.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)
   message('Plate_D.png downloaded — drop it into the car skin folder')
   saveCustom()
  },'image/png')
 }
 for(const tint of root.querySelectorAll('[data-tint]')){
  tint.oninput=()=>{
   if(!car)return
   const cat=tint.dataset.tint
   const col=new T.Color(tint.value)
   car.traverse(o=>{
    if(!o.isMesh||!o.material)return
    const n=((o.material.name||'')+' '+(o.name||'')).toLowerCase()
    let match=false
    if(cat==='exterior') match=/paint|body|livery|carpaint|skin|exterior|ext_|car_paint|bodypaint|body_paint|diffuse/.test(n)&&!/int|seat|dash|cabin|rim|wheel|alloy|glass|window|interior|door|handle|light|lamp|skirt|arch|splitter|aero|surround|frame|plastic|trim|bumper|grill|badge|mirror|caliper|spoke|disc|tyre|tire/.test(n)
    else if(cat==='interior') match=/int(erior)?|seat|cloth|leather|dash|cabin|cockpit/.test(n)&&!/paint|body|livery|carpaint|exterior/.test(n)
    else if(cat==='alloys') match=/rim|wheel|alloy|disc|caliper|spoke/.test(n)&&!/tyre|tire/.test(n)
    else if(cat==='glass') match=/glass|window|windscreen|windshield|rear.?glass|back.?window|side.?glass/.test(n)
    else match=/trim|plastic|carbon|chrome|badge|grill|skirt|arch|splitter|aero|surround|frame|bumper|mirror|side.?skirt/.test(n)&&!/paint|body|livery|carpaint|glass|window|int|seat|tyre|tire/.test(n)
    if(match){
     o.material.color.copy(col);o.material.needsUpdate=true
     if(cat==='exterior'&&tint.value!=='#ffffff'){o.material.map=null;o.material.needsUpdate=true}
     if(cat==='glass'){
      const op=parseFloat(root.querySelector('[data-glass-opacity]')?.value||0.55)
      o.material.transparent=true;o.material.opacity=op;o.material.depthWrite=false
     }
    }
   })
   draw();saveCustom()
  }
 }
 root.querySelector('[data-glass-opacity]')?.addEventListener('input',()=>{
  const glass=root.querySelector('[data-tint=glass]');if(glass)glass.dispatchEvent(new Event('input'))
 })
 const bakeCanvas=document.createElement('canvas')
 const bakeCtx=bakeCanvas.getContext('2d')
 let lastBakeKey=''
 const lastUrls=new Map()
 function solid(color,w,h){
  bakeCanvas.width=w;bakeCanvas.height=h
  bakeCtx.fillStyle=color;bakeCtx.fillRect(0,0,w,h)
  return bakeCanvas.toDataURL('image/png')
 }
 async function bakeAndApply(){
  if(!car)return message('Load a car first',true)
  const plateText=root.querySelector('[data-plate=text]')?.value||''
  const style=root.querySelector('[data-plate=style]')?.value||'eu'
  const bg=root.querySelector('[data-plate=bg]')?.value||'#fff'
  const fg=root.querySelector('[data-plate=fg]')?.value||'#000'
  const ext=root.querySelector('[data-tint=exterior]')?.value||'#ffffff'
  const int=root.querySelector('[data-tint=interior]')?.value||'#ffffff'
  const key=plateText+'|'+style+'|'+bg+'|'+fg+'|'+ext+'|'+int
  message('Baking…')
  const jobs=[]
  // Plate
  const plateTex=await makePlateTexture()
  const plateUrl=plateTex.image.toDataURL('image/png')
  plateTex.dispose?.()
  jobs.push(writeToSkin('Plate_D.png',plateUrl).then(ok=>{if(ok)lastUrls.set('Plate_D.png',plateUrl);return ok}))
  // Exterior
  if(ext!=='#ffffff'){
   const url=solid(ext,1024,1024)
   jobs.push(writeToSkin('Skin_00.png',url).then(ok=>{if(ok)lastUrls.set('Skin_00.png',url);return ok}))
   jobs.push(writeToSkin('car_paint.png',url).then(ok=>{if(ok)lastUrls.set('car_paint.png',url);return ok}))
  }
  // Interior
  if(int!=='#ffffff'){
   const url=solid(int,512,512)
   jobs.push(writeToSkin('interior.png',url).then(ok=>{if(ok)lastUrls.set('interior.png',url);return ok}))
  }
  const results=await Promise.all(jobs)
  const wrote=results.filter(Boolean).length
  lastBakeKey=key
  message(wrote?`Applied ${wrote} texture(s) to the AC skin`:'Write failed — check car is linked and AC folder is writable',!wrote)
  saveCustom()
 }
 root.querySelector('[data-cmd=apply-bake]')?.addEventListener('click',bakeAndApply)
 root.querySelector('[data-cmd=save-skin]')?.addEventListener('click',()=>{
  const name=(root.querySelector('[data-skin-name]')?.value||'').trim()
  if(!name)return message('Enter a skin name first',true)
  const sel=root.querySelector('select[aria-label=Skin]')
  if(sel){
   const opt=new Option(name+' (Custom)',name)
   sel.appendChild(opt);sel.value=name;sel.hidden=false
  }
  try{
   const key='apex-skins-'+(chosen?.name||'car')
   const list=JSON.parse(localStorage.getItem(key)||'[]')
   if(!list.includes(name))list.push(name)
   localStorage.setItem(key,JSON.stringify(list))
  }catch{}
  message('Skin "'+name+'" added to the dropdown')
  saveCustom()
 })
 root.querySelector('[data-cmd=reset-colours]')?.addEventListener('click',()=>{
  if(!car)return
  car.traverse(o=>{if(o.isMesh&&o.material){o.material.color.set(0xffffff);o.material.needsUpdate=true}})
  for(const t of root.querySelectorAll('[data-tint]'))t.value='#ffffff'
  try{localStorage.removeItem(customKey())}catch{}
  draw();message('Colours reset')
 })
 async function capture(){if(capturing||loading||dead)return;await env.ready;if(dead||capturing||loading)return;capturing=true;const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio(),fov=camera.fov,aspect=camera.aspect
  try{renderer.setPixelRatio(1);renderer.setSize(3840,2160,false);camera.aspect=16/9;camera.fov=2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1.24,Math.max(.68,aspect/camera.aspect)))*180/Math.PI;camera.updateProjectionMatrix();renderer.render(scene,camera)
   const png=await new Promise(r=>renderer.domElement.toBlob(r,'image/png'));if(!png)throw new Error('No PNG returned');if(dead)return
   const url=URL.createObjectURL(png),a=document.createElement('a');a.download='APEX-'+(chosen?.name.replace(/\.kn5$/i,'')||'Trackside')+'-4K.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);message('3840 × 2160 PNG ready')
  }catch{message('4K export unavailable on this graphics device.',true)}finally{if(!dead){renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();capturing=false;draw()}}
 }
 listen(root,'click',e=>{const cmd=e.target.closest('button')?.dataset.cmd;if(!cmd)return;if(cmd==='library')collectionView.toggle();else if(cmd==='photo')collectionView.photo();else if(cmd==='shop')shop.toggle();else if(cmd==='buy'){options.purchase?.buy();const b=e.target.closest('button');if(b){b.textContent='Owned';b.disabled=true}}else if(cmd==='prev'||cmd==='next')collectionView.move(cmd==='next'?1:-1);else if(cmd in views)go(cmd);else if(cmd==='spin')spin(!controls.autoRotate);else if(cmd==='clean')hide();else if(cmd==='specs'){const p=root.querySelector('.apx-specs');p.hidden=!p.hidden}else if(cmd==='colours'){const p=root.querySelector('.apx-colours');p.hidden=!p.hidden}else if(cmd==='plate'){const p=root.querySelector('.apx-plate');p.hidden=!p.hidden}else if(cmd==='open')$('[data-files]').click();else if(cmd==='folder')$('[data-dir]').click();else if(cmd==='shot')capture();else if(cmd==='exit')close?.()})
 listen(renderer.domElement,'dblclick',()=>go('Hero'));listen(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();message('Graphics context lost. Reopen the showroom if it does not recover.',true)})
 listen(window,'keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target===sel||e.target.tagName==='INPUT')return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();if(!e.repeat)collectionView.move(e.key==='ArrowRight'?1:-1)}else if(e.key==='Escape'){if(shop.visible)shop.close();else if(hidden)hide();else close?.()}else if(e.key.toLowerCase()==='h')hide();else if(e.key.toLowerCase()==='r')go('Hero')})
 return ()=>{dead=true;collectionView.stop();cancelAnimationFrame(queued);clearTimeout(msgTimer);ctl.abort();ro.disconnect();controls.dispose();env.dispose();release();renderer.dispose();root.remove()}
}
