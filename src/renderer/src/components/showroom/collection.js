import {folderRows,handleRows} from './library.js'
const base=name=>name.split(/[\\/]/).pop().toLowerCase()
const shortName=n=>n.replace(/\.kn5$/i,'').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase())
export function collection(root,options,actions){
 const career=Array.isArray(options?.cars),personal=career?[...options.cars]:[], $=q=>root.querySelector(q),back=$('[data-cmd=prev]'),next=$('[data-cmd=next]'),caption=$('.apx-cap'),title=$('.apx-car'),note=$('.apx-note'),select=$('select')
 let installed=[],rows=personal,index=Math.max(0,rows.findIndex(c=>c.uid===options?.selected)),serial=0,request=null,processing=false,alive=true,loadingList=false,photoURL='',current=null
 const positions=[index,0];const panel=document.createElement('aside');panel.className='apx-library';panel.hidden=true;panel.setAttribute('aria-label','Browse cars');panel.innerHTML=`<div class="al-header"><strong>Car library</strong><button data-lib="close" aria-label="Close car library">✕</button></div><div class="al-types"><button data-lib="personal">${career?'Owned':'Imported'}</button><button data-lib="installed">Installed</button><button data-lib="rescan" title="Refresh installed cars">${career?'Refresh':'Choose folder'}</button></div><input type="search" aria-label="Find car" placeholder="Search name or folder…"><p role="status"></p><div class="al-rows"></div><input type="file" data-bulk webkitdirectory multiple hidden>`;root.appendChild(panel)
 const search=$('.apx-library [type=search]'),list=$('.al-rows'),trigger=$('[data-cmd=library]'),status=$('.apx-library p'),photoBtn=$('[data-cmd=photo]')
 const photo=document.createElement('figure');photo.className='apx-photo';photo.hidden=true;photo.innerHTML='<img alt="Local car preview"><figcaption>CONTENT MANAGER &nbsp; / &nbsp; PHOTO</figcaption>';root.appendChild(photo)
 const image=photo.querySelector('img');function hidePhoto(){photo.hidden=true;image.removeAttribute('src');if(photoURL)URL.revokeObjectURL(photoURL);photoURL='';root.classList.remove('apx-photograph');photoBtn.textContent='Photo'}
 function label(){const n=rows.length;caption.textContent=(rows===installed?'INSTALLED':career?'OWNED':'IMPORTED')+'   /   '+(n?`${index+1} of ${n}`:'Empty');back.disabled=next.disabled=n<2;root.dataset.index=String(index);title.textContent=rows[index]?.name||'Trackside Pavilion';photoBtn.hidden=!rows[index]?.photo;photoBtn.disabled=!n}
 function renderList(){
  for(const k of ['personal','installed'])$(`[data-lib=${k}]`).setAttribute('aria-pressed',String((k==='installed')===(rows===installed)))
  const term=search.value.toLowerCase().trim(),frag=document.createDocumentFragment();let count=0
  rows.forEach((row,i)=>{if(!(`${row.name} ${row.id||''}`.toLowerCase().includes(term)))return;count++;const b=document.createElement('button');b.dataset.pick=String(i);b.textContent=row.name;b.setAttribute('aria-pressed',String(i===index));const sub=document.createElement('small');sub.textContent=row.id||row.local?.file.name||'';b.appendChild(sub);frag.appendChild(b)})
  list.replaceChildren(frag);status.textContent=loadingList?'Scanning local cars…':rows.length?`${count} of ${rows.length} cars · Select to view`:career?'No owned cars yet. Try Installed.':'Choose your Assetto Corsa content\\cars folder or import individual KN5s.'
 }
 function show(on){panel.hidden=!on;trigger.setAttribute('aria-expanded',String(on));if(on){search.value='';renderList();search.focus();list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})}else trigger.focus()}
 function requestRow(i,justPhoto=false){if(!alive||!rows.length||actions.blocked())return;index=(i+rows.length)%rows.length;const row=rows[index];positions[Number(rows===installed)]=index;current=row;hidePhoto();label();actions.clear();select.hidden=true;note.title='';note.textContent='Loading '+row.name+' …';request={row,seq:++serial,justPhoto};if(!panel.hidden)renderList();run()}
 async function tryPhoto(row,stale,reason){
  const blob=await row.photo?.();if(!blob||stale()||blob.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(blob.type))return false
  const url=URL.createObjectURL(blob),probe=new Image();probe.src=url;try{await probe.decode()}catch{URL.revokeObjectURL(url);return false}
  if(stale()){URL.revokeObjectURL(url);return false}
  photoURL=url;image.src=url;image.alt=row.name+' — local preview';photo.hidden=false;root.classList.add('apx-photograph');root.dataset.loaded='photo';photoBtn.hidden=false;photoBtn.textContent='Try 3D';note.textContent=reason?'Photo preview · 3D unavailable for this model':'Local photo · choose Try 3D to return';note.title=reason||'';return true
 }
 async function run(){if(processing||!request)return;processing=true;actions.busy(true)
  try{while(request&&alive){const{row,seq,justPhoto}=request;request=null;const stale=()=>!alive||seq!==serial
   try{
    if(justPhoto&&await tryPhoto(row,stale,'').catch(()=>false))continue
    if(stale())continue
    const src=row.local||await row.load?.();if(stale())continue
    if(!src)throw new Error('Model unavailable. Link the AC car in Garage or choose a local KN5.')
    const files=src.styles?.get(row.key)||[],maps=new Map();let bytes
    if(src.file){if(!src.file.size||src.file.size>512*1024*1024)throw new Error('Choose a car .kn5 under 512 MB.')
     if(files.reduce((v,f)=>v+f.size,0)>384*1024*1024)throw new Error('Skin data exceeds 384 MB.')
     for(const f of files){if(stale())break;maps.set(base(f.name),await f.arrayBuffer())}if(stale())continue
     bytes=await src.file.arrayBuffer()
    }else{bytes=src.model;for(const t of src.textures||[])maps.set(base(t.name),t.data);if(src.path)window.__apexCarPath=src.path;if(src.skin)window.__apexCarSkin=src.skin}
    if(stale())continue
    const key=src.file?row.key:src.skin
    await actions.mount(bytes,maps,src.file?.name||src.name,key,stale)
    if(stale())continue
    const styles=src.styles||new Map();const skinList=src.skins||[...styles.keys()]
    select.replaceChildren(new Option('Embedded paint',''),...skinList.map(s=>{
      const label=s.replaceAll('_',' ')
      const kind=/int(erior)?|cockpit|cabin|inside|dash/i.test(s)?' (Interior)':' (Exterior)'
      return new Option(label+kind,s)
    }));select.hidden=!skinList.length;select.value=key||''
    const colourPanel=root.querySelector('.apx-colours')
    if(colourPanel){
      const cats={exterior:/skin|paint|livery|body|carpaint|diffuse/i,interior:/int|seat|cloth|leather|dash|cabin|cockpit/i,alloys:/rim|wheel|alloy|disc|caliper/i,trim:/trim|plastic|carbon|chrome|metal|badge/i}
      for(const [cat,re] of Object.entries(cats)){
        const sel=colourPanel.querySelector(`[data-cat="${cat}"]`)
        if(!sel)continue
        const opts=skinList.filter(s=>re.test(s)||(cat==='exterior'&&!/int|cockpit|cabin/i.test(s)))
        sel.replaceChildren(new Option('Default',''),...opts.map(s=>new Option(s.replaceAll('_',' '),s)))
        sel.onchange=async()=>{
          const chosen=sel.value
          if(!chosen)return
          // Start from the full current skin textures so the car doesn't go white
          const full=new Map(maps)
          const skinData=src.styles?.get(chosen)||src.textures||[]
          for(const t of skinData){
            const n=base(t.name||t)
            if(re.test(n))full.set(n,t.data||t)
          }
          await actions.mount(bytes,full,src.file?.name||src.name,chosen,stale)
        }
      }
    }
    const applySkin=async s=>{if(row.skin){const next=await row.skin(s);if(next&&!stale()){const m=new Map();for(const t of next.textures||[])m.set(base(t.name),t.data);await actions.mount(next.model,m,next.name,s,stale)}}else if(row.local){row.key=s;requestRow(index)}}
    select.onchange=()=>{if(select.value){const ext=root.querySelector('[data-tint=exterior]');if(ext)ext.value='#ffffff'};applySkin(select.value)}
    if(actions.specs&&row.specs)row.specs().then(info=>{if(!stale())actions.specs(info)}).catch(()=>{})
    if(justPhoto)actions.message('No local preview photo. Showing 3D instead.')
   }catch(err){if(stale())continue;const reason=err.message||'Could not open car.';note.textContent=reason;note.title=note.textContent;root.dataset.loaded='unavailable';actions.message(note.textContent,true);hidePhoto()}
  }}finally{processing=false;if(alive)actions.busy(false)}
 }
 function activate(group){if(actions.blocked())return;rows=group;search.value='';index=Math.min(positions[Number(rows===installed)],Math.max(0,rows.length-1));renderList();if(rows.length){requestRow(index);return}serial++;request=null;current=null;hidePhoto();actions.clear();label();select.hidden=true;note.textContent=career?'No owned cars. Browse Installed to display local cars.':'Choose a car folder or open a KN5.'}
 async function scan(files){if(loadingList||!alive)return;loadingList=true;renderList();try{
  let found
  if(files)found=folderRows(files)
  else if(options.installed)found=await options.installed()
  else if(window.showDirectoryPicker){try{found=await handleRows(await window.showDirectoryPicker({id:'apexCars',mode:'read'}))}catch(e){if(e.name==='AbortError')return;$('[data-bulk]').click();return}}
  else{$('[data-bulk]').click();return}
  if(!alive)return
  if(!found.length){actions.message(career?'No cars found. Check your AC installation path and rescan.':'Choose the cars directory inside assettocorsa\\content.',true);return}
  const prior=installed[positions[1]]?.uid;installed=found;positions[1]=Math.max(0,installed.findIndex(v=>v.uid===prior));activate(installed)
 }catch(e){actions.message('The car library could not be read. Check folder access.',true)}finally{loadingList=false;if(alive)renderList()}}
 search.oninput=renderList;search.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click();if(e.key==='Escape'){e.preventDefault();show(false)}}
 $('[data-bulk]').onchange=e=>{if(e.target.files.length)scan(Array.from(e.target.files));e.target.value=''}
 panel.onclick=e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.lib;if(k==='close')show(false);else if(k==='installed'){if(installed.length)activate(installed);else scan()}else if(k==='personal')activate(personal);else if(k==='rescan')scan();else if(b.dataset.pick!=null){requestRow(+b.dataset.pick);show(false)}}
 function add(list){if(!alive||actions.blocked())return;const files=Array.from(list);if(!files.length)return
  if(files.some(f=>/^(?:cars(?:[-_]off)?\/[^/]+\/|assettocorsa\/content\/cars\/)[^/]*.*\.kn5$/i.test(f.webkitRelativePath||''))){show(true);scan(files);return}
  const models=files.filter(f=>/\.kn5$/i.test(f.name)&&!/^collider\.kn5$/i.test(f.name)&&!/(?:^|[\\/])(?:extension|animations|skins)[\\/]/i.test(f.webkitRelativePath||''))
  if(!models.length){actions.message('Choose an extracted main KN5 or a car folder, not a collider or archive.',true);return}
  const folder=!!models[0].webkitRelativePath,styles=new Map();let cover
  for(const f of files){if(/^preview\.(jpe?g|png|webp)$/i.test(f.name)){cover??=f;continue}if(!/\.(dds|png)$/i.test(f.name))continue;const path=f.webkitRelativePath||'';const key=path?path.match(/\/skins\/([^/]+)\/[^/]+$/i)?.[1]:'Selected skin';if(!key)continue;if(!styles.has(key))styles.set(key,[]);styles.get(key).push(f)}
  if(folder)models.sort((a,b)=>b.size-a.size)
  if(career&&rows.length){if(!folder&&models.length!==1){actions.message('Choose one main KN5 for the selected car.',true);return}const row=rows[index];row.local={file:models[0],styles};row.key=styles.keys().next().value||'';if(cover)row.photo=()=>cover;requestRow(index);return}
  if(career){actions.message('Choose an installed car or a career slot first.');return}
  const first=personal.length;for(const file of folder?[models[0]]:models){const useStyles=folder||models.length===1?styles:new Map();personal.push({uid:String(personal.length),name:shortName(file.name),local:{file,styles:useStyles},key:useStyles.keys().next().value||'',photo:cover?()=>cover:null})}rows=personal;requestRow(first)
 }
 const move=delta=>{if(rows.length>1)requestRow(index+delta)}
 label();if(rows.length)requestRow(index);else note.textContent=career?'Choose Library → Installed to browse local cars.':'Library → Installed: select assettocorsa\\content\\cars.'
 return {move,add,toggle:()=>show(panel.hidden),get visible(){return !panel.hidden},close:()=>show(false),photo:()=>{if(current)requestRow(index,photo.hidden)},stop(){alive=false;serial++;request=null;select.onchange=null;hidePhoto();personal.length=0;installed.length=0}}
}
