import {catalog, lookup, changeLook, equipped, demoProfile} from './upgrades.js'
const credits=n=>Math.round(n).toLocaleString('en-US')+' Cr'
const tuning={bespoke:[['wall','Wall paint'],['trim','Trim colour']],rgb:[['beam','Key light'],['rim','Rim light'],['intensity','Intensity',15,180]],resin:[['resin','Floor colour'],['finish','Gloss',0,100]]}
const tabs={theme:'Schemes',light:'Lighting',floor:'Floor',furniture:'Furniture'}
const details={bespoke:'Choose your own wall and accent colours.',rgb:'Independent light colours and adjustable output.',resin:'Pick an epoxy shade and gloss level.',cabinet:'Backlit display with silver and gold cups.',lounge:'Seating and a low table for the lounge area.',racks:'Display wheels and tyres on a showroom stand.',bench:'A motorsport work station with tool storage.'}
export function openShop(root,env,profile=demoProfile(),focus,notify){
 const trigger=root.querySelector('[data-cmd=shop]');const panel=document.createElement('aside');panel.className='apx-shop';panel.hidden=true;panel.setAttribute('aria-label','Showroom upgrades');root.appendChild(panel)
 panel.innerHTML=`<div class="as-heading"><div><small>APEX &nbsp; / &nbsp; STUDIO</small><h2>Customise</h2></div><button data-act="close" aria-label="Close upgrades">✕</button></div><div class="as-funds"><span></span><b></b></div><div class="as-tabs">${Object.entries(tabs).map(([k,v])=>`<button data-tab="${k}">${v}</button>`).join('')}</div><div class="as-items"></div><div class="as-action"></div>`
 const get=q=>panel.querySelector(q);let state=profile.read(),category='theme',picked='',edits={},confirming=false,locked=false
 const active=()=>state.look[category]||state.look.furniture[0]||'cabinet'
 function reset(){confirming=false;edits={};picked='';env.apply(state.look)}
 function show(val){if(locked)return;state=profile.read();reset();panel.hidden=!val;trigger.setAttribute('aria-expanded',String(val));root.classList.toggle('apx-editing',val);if(val){render();get('[data-act=close]').focus()}else{focus('Hero');trigger.focus()}}
 function preview(){if(!picked){env.apply(state.look);return}env.apply(changeLook(state.look,picked,edits))}
 function render(){get('.as-funds span').textContent=profile.label;get('.as-funds b').textContent=credits(state.balance)
  for(const tab of panel.querySelectorAll('[data-tab]'))tab.setAttribute('aria-pressed',String(tab.dataset.tab===category))
  get('.as-items').innerHTML=catalog.filter(i=>i.slot===category).map(i=>{
   const applied=equipped(state.look,i.id),own=state.owned.includes(i.id)
   const fill=i.accent?`linear-gradient(125deg,${i.color} 60%,${i.accent} 61%)`:i.color
   return `<button data-item="${i.id}" aria-pressed="${picked===i.id}"><i style="background:${fill}"></i><span>${i.name}</span><b class="${applied?'as-on':''}">${applied?'✓ Fitted':own?'Owned':credits(i.price)}</b></button>`
  }).join('');actions()
 }
 function actions(){const area=get('.as-action');if(!picked){area.innerHTML='<span class="as-hint">Select a finish or furnishing for a free preview. Purchases are permanent and can be fitted again at no cost.</span>';return}
  const item=lookup(picked),cost=state.owned.includes(picked)?0:item.price,on=equipped(state.look,picked),poor=cost>state.balance
  const controls=(tuning[picked]||[]).map(([key,title,min,max])=>{const v=edits[key]??state.look[key];return `<label><span>${title}</span><input aria-label="${title}" type="${min!==undefined?'range':'color'}" ${min!==undefined?`min="${min}" max="${max}"`:''} value="${v}" data-tune="${key}"/><output>${min!==undefined?v+'%':v}</output></label>`}).join('')
  area.innerHTML=confirming?`<div class="as-summary">Buy <b>${item.name}</b> for ${credits(cost)}?<br>Balance after purchase: <b>${credits(state.balance-cost)}</b></div><div class="as-row"><button data-act="back">Cancel</button><button data-act="commit" class="apx-hot">Confirm purchase</button></div>`:
   `<div class="as-summary"><small>PREVIEW</small> ${details[picked]||item.name}</div>${controls}<div class="as-row"><button data-act="reset">Revert</button><button data-act="${cost?'buy':'commit'}" class="apx-hot" ${poor?'disabled':''}>${poor?credits(cost-state.balance)+' short':cost?'Buy · '+credits(cost):category==='furniture'&&on?'Remove':on?'Save finish':'Fit upgrade'}</button></div>`
 }
 panel.addEventListener('input',e=>{let key=e.target.dataset.tune;if(!key||locked)return;let slider=e.target.type==='range';edits[key]=slider?Number(e.target.value):e.target.value;e.target.nextElementSibling.textContent=slider?e.target.value+'%':e.target.value;preview()})
 panel.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||locked)return;const {act,tab,item}=b.dataset
  if(tab){reset();category=tab;focus('Hero');render();return}
  if(item){reset();picked=item;preview();focus(category==='furniture'?item:'Hero');render();return}
  if(act==='close')show(false)
  if(act==='reset'){reset();focus('Hero');render()}
  if(act==='back'){confirming=false;actions()}
  if(act==='buy'){confirming=true;actions()}
  if(act==='commit'&&picked){locked=true;b.disabled=true;try{
   const name=lookup(picked).name;state=await profile.commit(picked,edits,confirming);const cost=state.cost;const fitted=equipped(state.look,picked);reset();render();notify(`${name} ${cost?'purchased · '+credits(cost):fitted?'fitted':'removed'}`)
  }catch(err){state=profile.read();reset();render();notify(err.message||'Purchase failed.',true)}finally{locked=false}}
 })
 env.apply(state.look);env.ready.then(()=>{if(root.isConnected)preview()})
 return {toggle:()=>show(panel.hidden),get visible(){return !panel.hidden},close:()=>show(false)}
}
