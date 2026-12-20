import {tx,type CareerState} from '@shared/career'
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
 }}
 const toBuf=(u:Uint8Array)=>u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength) as ArrayBuffer
 const row=(uid:string,name:string,installed:boolean,id:string)=>({uid,id,name,load:async()=>{
  const r=await api.career.showroomCar(uid,installed);if(!r)return null
  return {name:r.name,model:toBuf(r.model),textures:r.textures.map(t=>({name:t.name,data:toBuf(t.data)})),skin:r.skin}
 },photo:async()=>{
  const p=await api.career.showroomPhoto(uid,installed);return p?new Blob([new Uint8Array(p.data)],{type:p.type}):null
 }})
 return {profile,selected:selected??start.st.activeCar,cars:start.st.cars.map(c=>row(c.uid,catalog.get(c.carId)??c.carId,false,c.carId)),
  installed:async()=>(await api.career.listShowroomCars()).map(c=>row(c.uid,c.name+(c.disabled?' · Disabled':''),true,c.id))}
}
