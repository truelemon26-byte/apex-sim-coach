import {tx,type CareerState,buyCar,carBayCheck,fmtCr,careerCarById,acModelFor,buyShowroomPart,showroomBuyBlock,showroomPartsOf} from '@shared/career'
import {useCareer} from '../../lib/career'
import {api} from '../../lib/api'
import {normalize,transact,type StudioState,type Upgrade} from './upgrades.js'
import type {ShowOptions,ShopProfile} from './viewer.js'

type Extended = CareerState & {apexStudio?:StudioState}
function wallet(st:Extended){
  const saved=st.apexStudio
  const inherited=st.unlocked?.map(item=>item.id)??[]
  const state=normalize(saved,inherited)
  if(!saved){
    const theme=({ 'th-midnight':'marine','th-paddock':'rosso','th-gold':'champ' } as Record<string,string>)[st.cosmetics?.theme??'']
    if(theme&&state.owned.includes(theme))state.look.theme=theme
    for(const [award,id] of [['dc-trophy-shelf','cabinet'],['dc-tool-wall','bench'],['dc-chequer-floor','grid']]){
      if(!st.cosmetics?.decor?.includes(award)||!state.owned.includes(id))continue
      if(id==='grid')state.look.floor='grid';else state.look.furniture.push(id)
    }
  }
  return {...state,balance:st.credits}
}
export function careerOptions(selected?:string|null):ShowOptions{
 const start=useCareer.getState(), initial=start.st.startedAt
 const catalog=new Map(start.cars().map(c=>[c.id,c.name]))
 const profile:ShopProfile={label:'Apex Credits',read:()=>wallet(useCareer.getState().st),commit(id,tuning,confirmed){
  let result:Upgrade|undefined
  const ok=useCareer.getState().act(st=>{
   if(st.startedAt!==initial||!st.garage||st.active?.fixture)throw new Error('Open a saved career with a garage to change upgrades.')
   const next=transact(wallet(st),id,tuning,confirmed)
   const paid=next.cost?tx(st,-next.cost,'garage','Showroom: '+next.label,'showroom:'+id):st
   const updated:Extended={...paid,apexStudio:{owned:next.owned,look:next.look}}
   result=next;return updated
  })
  if(!ok||!result)throw new Error('Not saved. Check your career balance and garage.')
  return result
 },
 readParts(){
  const st=useCareer.getState().st
  const parts=showroomPartsOf(st)
  const car={id:(window as unknown as {__apexShowroomCarId?:string}).__apexShowroomCarId,uid:(window as unknown as {__apexShowroomCarUid?:string}).__apexShowroomCarUid}
  const reason=showroomBuyBlock(st,car)
  return {balance:st.credits,alloys:parts.alloys,decals:parts.decals,open:!reason,reason:reason??''}
 },
 async buyPart(kind:'alloy'|'decal',id:string,price:number,label:string){
  let problem=''
  const car={id:(window as unknown as {__apexShowroomCarId?:string}).__apexShowroomCarId,uid:(window as unknown as {__apexShowroomCarUid?:string}).__apexShowroomCarUid}
  const ok=useCareer.getState().act(st=>{
   try{return buyShowroomPart(st,kind,id,car,label,price)}
   catch(e){problem=e instanceof Error?e.message:'Could not complete the purchase.';throw e}
  })
  if(!ok){const err=new Error(problem||'Could not complete the purchase.') as Error & {quiet?:boolean};err.quiet=true;throw err}
 }}
 const toBuf=(u:Uint8Array)=>u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength) as ArrayBuffer
 const row=(uid:string,name:string,installed:boolean,id:string)=>({uid,id,name,installed,load:async()=>{
  const r=await api.career.showroomCar(uid,installed);if(!r)return null
  const skins=await api.career.listShowroomSkins(uid,installed)
  return {name:r.name,model:toBuf(r.model),textures:r.textures.map(t=>({name:t.name,data:toBuf(t.data)})),skin:r.skin,path:r.path,skins}
 },photo:async()=>{
  const p=await api.career.showroomPhoto(uid,installed);return p?new Blob([new Uint8Array(p.data)],{type:p.type}):null
 },skin:async(name:string)=>{
  const r=await api.career.showroomSkin(uid,installed,name);if(!r)return null
  return {name:r.name,model:toBuf(r.model),textures:r.textures.map(t=>({name:t.name,data:toBuf(t.data)})),skin:r.skin,path:r.path}
 },specs:async()=>{
  const bio=await api.career.carBio(id)
  return {name,id,brand:bio.brand,year:bio.year,class:bio.class,country:bio.country,bhp:bio.specs?.bhp,weight:bio.specs?.weight,torque:bio.specs?.torque,tags:bio.tags}
 }})
 const cars=start.st.cars.map(c=>row(c.uid,catalog.get(c.carId)??c.carId,false,c.carId))
 let focus=selected??start.st.activeCar
 if(selected&&!cars.some(c=>c.id===selected)){
  const car=start.cars().find(c=>c.id===selected)??careerCarById(selected)
  const link=start.st.links?.[selected]
  const acId=(link?.sim==='ac'&&link.carId)||(car?acModelFor(car,link,'street'):null)||car?.acFolderGuess||selected
  cars.unshift(row(acId,catalog.get(selected)??selected,true,selected))
  focus=acId
 }
 return {profile,selected:focus,cars,
  installed:async()=>(await api.career.listShowroomCars()).map(c=>row(c.uid,c.name+(c.disabled?' · Disabled':''),true,c.id)),
  purchase:selected?(()=>{
   const car=start.cars().find(c=>c.id===selected)??careerCarById(selected);if(!car)return null
   const st=useCareer.getState().st
   const owned=st.cars.some(c=>c.carId===selected)
   const bay=carBayCheck(st,car.price)
   return {id:car.id,name:car.name,price:car.price,owned,label:owned?'Owned':!bay.ok?(bay.reason?.includes('free bay')?'No free bay':'Buy'):`Buy · ${fmtCr(car.price)}`,disabled:owned||!bay.ok,buy:()=>{
    if(owned||!bay.ok)return false
    return useCareer.getState().act(s=>buyCar(s,car),{celebrate:{kind:'car',title:car.name,sub:'Delivered to your garage',carId:car.id},say:`The ${car.name} is in the garage. Nice choice.`})
   }}
  })():null}
}
