// Browser library: retain File references, not model buffers. Only the selected slot is decoded.
const clean=id=>id.replace(/^ks_/i,'').replace(/^\.+/,'').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase())
const isMain=name=>/\.kn5$/i.test(name)&&!/collider/i.test(name)
const isPreview=name=>/^preview\.(jpg|jpeg|png|webp)$/i.test(name)
const rank=(file,id)=>file.name.toLowerCase()===id.toLowerCase()+'.kn5'?0:/(?:^|[._ -])(?:lod[ _-]?(?:[b-z]|0*[1-9]\d*)|low(?:_?res|_?detail)?|lr)(?=[._ -])/i.test(file.name)?2:1
export function localCar(id,models,styles,photos){
 models.sort((a,b)=>rank(a,id)-rank(b,id)||b.size-a.size)
 const row={uid:'cars:'+id,id,name:clean(id),key:styles.keys().next().value||'',local:models.length?{file:models[0],styles}:null}
 row.photo=async()=>photos.get(row.key)||photos.values().next().value||null
 return row
}
export function folderRows(files){
 const grouped=new Map()
 for(const f of files){const parts=(f.webkitRelativePath||'').split('/');let [dir,id,...rest]=parts
  if(/^assettocorsa$/i.test(dir)&&id?.toLowerCase()==='content'&&/^cars(?:[-_]off)?$/i.test(rest[0])){dir=rest.shift();id=rest.shift()}
  if(!(rest.length===1&&isMain(f.name))&&!(rest.length===3&&rest[0].toLowerCase()==='skins'&&/\.(dds|png|jpe?g|webp)$/i.test(f.name))&&!(rest.length===2&&rest[0].toLowerCase()==='ui'&&isPreview(f.name)))continue
  const uid=dir+':'+id;let data=grouped.get(uid);if(!data){data={id,models:[],styles:new Map(),photos:new Map()};grouped.set(uid,data)}
  if(rest.length===1)data.models.push(f)
  else if(isPreview(f.name)&&f.size<=12*1024*1024)data.photos.set(rest[1],f)
  else if(rest.length===3&&/\.(dds|png)$/i.test(f.name)&&!/^livery\.png$/i.test(f.name)){const name=rest[1];if(!data.styles.has(name))data.styles.set(name,[]);data.styles.get(name).push(f)}
 }
 return Array.from(grouped.values()).filter(a=>a.models.length||a.photos.size).map(a=>localCar(a.id,a.models,a.styles,a.photos)).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}))
}
export async function handleRows(parent){
 const rows=[]
 for await(const [id,dir] of parent.entries()){
  if(dir.kind!=='directory')continue
  const row={uid:'cars:'+id,id,name:clean(id)}
  async function read(){if(row.ready)return;const models=[],styles=new Map(),photos=new Map()
   for await(const [n,h] of dir.entries()){
    if(h.kind==='file'&&isMain(n))models.push(await h.getFile())
    if(h.kind!=='directory'||n.toLowerCase()!=='skins')continue
    for await(const [key,sub] of h.entries()){
     if(sub.kind!=='directory')continue
     for await(const [name,file] of sub.entries()){
      if(file.kind!=='file')continue
      if(isPreview(name)){const f=await file.getFile();if(f.size<=12*1024*1024)photos.set(key,f)}
      else if(/\.(dds|png)$/i.test(name)&&!/^livery\.png$/i.test(name)){if(!styles.has(key))styles.set(key,[]);styles.get(key).push(await file.getFile())}
     }
    }
   }
   Object.assign(row,localCar(id,models,styles,photos),{ready:true})
  }
  row.load=async()=>{await read();return row.local};row.photo=async()=>{await read();return row.ready?row.photo():null}
  rows.push({dir,row})
 }
 let i=0;const results=[]
 async function verify(){while(i<rows.length){const {dir,row}=rows[i++];try{for await(const [name,h] of dir.entries())if(h.kind==='file'&&isMain(name)){results.push(row);break}}catch{}}}
 await Promise.all(Array.from({length:6},verify));return results.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}))
}
