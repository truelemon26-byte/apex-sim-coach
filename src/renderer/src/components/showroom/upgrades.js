// The catalogue is shared by the preview and the Career Sim adapter. No UI-supplied prices.
export const catalog = [
  ['original','theme','Factory graphite',0,'#242e39','#ff482f'],
  ['marine','theme','Midnight blue',850,'#10284f','#20d6f3','th-midnight'],
  ['rosso','theme','Paddock red',1050,'#771926','#ff8b52','th-paddock'],
  ['racing','theme','British racing green',1200,'#10412f','#e9c37a'],
  ['champ','theme','Champion gold',1750,'#302820','#e5bb53','th-gold'],
  ['ice','theme','Alpine white',1400,'#d9e1e8','#358fdb'],
  ['bespoke','theme','Custom paint studio',2650,'#493685','#ff6948'],
  ['day','light','Daylight white',0,'#f6faff'],
  ['amber','light','Amber hour',550,'#ffae57'],
  ['blue','light','Glacier blue',700,'#6ac6ff'],
  ['crimson','light','Pit lane red',800,'#ff3833'],
  ['uv','light','Ultraviolet',900,'#bb6eff'],
  ['rgb','light','RGB lighting rig',2200,'#00e7ff'],
  ['basalt','floor','Honed basalt',0,'#69727c'],
  ['slate','floor','Obsidian satin',750,'#283038'],
  ['pearl','floor','Porcelain white',950,'#edf0ee'],
  ['copper','floor','Burnished copper',1000,'#ae7756'],
  ['grid','floor','Chequer tiles',1600,'#e9ebee','#30353b','dc-chequer-floor'],
  ['resin','floor','Custom epoxy lab',2350,'#7381ac'],
  ['cabinet','furniture','Illuminated trophy cabinet',2600,'#e9b650',null,'dc-trophy-shelf'],
  ['lounge','furniture','Driver lounge',1900,'#ac856d'],
  ['bench','furniture','Motorsport tool bench',1450,'#d94a39',null,'dc-tool-wall'],
  ['racks','furniture','Wheel display',1200,'#a2a8b1']
].map(([id,slot,name,price,color,accent,grant])=>Object.freeze({id,slot,name,price,color,accent,grant}))
const defaults={theme:'original',floor:'basalt',light:'day',furniture:[],wall:'#493685',trim:'#ff6948',beam:'#00e7ff',rim:'#ea42ff',resin:'#7381ac',intensity:100,finish:40}
const colors=['wall','trim','beam','rim','resin']
export const lookup=id=>catalog.find(item=>item.id===id)
export function normalize(raw={},grants=[]){
 const data=raw||{}, a=data.look||{}, owned=catalog.filter(o=>!o.price||(Array.isArray(data.owned)&&data.owned.includes(o.id))||(o.grant&&grants.includes(o.grant))).map(o=>o.id)
 const look={...defaults};for(const key of ['theme','light','floor'])if(owned.includes(a[key])&&lookup(a[key])?.slot===key)look[key]=a[key]
 look.furniture=owned.filter(id=>lookup(id).slot==='furniture'&&Array.isArray(a.furniture)&&a.furniture.includes(id))
 for(const k of colors)if(typeof a[k]==='string'&&/^#[0-9a-f]{6}$/i.test(a[k]))look[k]=a[k]
 for(const k of ['intensity','finish'])if(Number.isFinite(a[k]))look[k]=Math.round(Math.max(k==='intensity'?15:0,Math.min(k==='intensity'?180:100,a[k])))
 return {owned,look}
}
export function equipped(look,id){const o=lookup(id);return o?.slot==='furniture'?look.furniture.includes(id):!!o&&look[o.slot]===id}
export function changeLook(look,id,tuning={}){
 const item=lookup(id);if(!item)throw new Error('Unknown upgrade')
 const next={...look};if(item.slot==='furniture')next.furniture=equipped(look,id)?look.furniture.filter(f=>f!==id):[...look.furniture,id];else next[item.slot]=id
 const allow={bespoke:['wall','trim'],rgb:['beam','rim','intensity'],resin:['resin','finish']}[id]||[]
 for(const k of allow)if(tuning[k]!==undefined)next[k]=tuning[k]
 return next
}
export function transact(wallet,id,tuning={},confirmed=false){
 const item=lookup(id);if(!item)throw new Error('Unknown upgrade')
 const cost=wallet.owned.includes(id)?0:item.price
 if(cost&&!confirmed)throw new Error('Confirm the purchase first.')
 if(!Number.isSafeInteger(wallet.balance)||wallet.balance<cost)throw new Error('Not enough credits.')
 const next=normalize({owned:[...wallet.owned,id],look:changeLook(wallet.look,id,tuning)})
 return {...next,balance:wallet.balance-cost,cost,label:item.name}
}
export function demoProfile(){
 const key='apex.trackside.preview.v2';let saved=null,local=false
 try{saved=JSON.parse(localStorage.getItem(key));local=true}catch{}
 let state={...normalize(saved),balance:Number.isSafeInteger(saved?.balance)&&saved.balance>=0?saved.balance:30000}
 return {get label(){return local?'Demo credits · this browser':'Demo credits · this session'},read:()=>state,commit(id,tuning,confirmed){
  state=transact(state,id,tuning,confirmed);if(local)try{localStorage.setItem(key,JSON.stringify(state))}catch{local=false}return state
 }}
}
