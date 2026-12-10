// Helmet liveries (v1.4.6): six purchasable, tier-locked helmet designs. Unlock rules read real career events only
// (careerFacts excludes FIXTURE rounds), purchases go through tx() so the ledger always replays to the balance.
import { HELMET_LIVERIES, fmtCr, helmetById, licenceById, type HelmetLiveryDef } from './catalog'
import { CareerError, news, tx, type CareerState } from './engine'
import { careerFacts } from './unlocks'

export type HelmetStatus = 'locked' | 'available' | 'owned' | 'equipped'
export interface HelmetUnlockCheck { ok: boolean; need: string; have: string }

const fail = (msg: string): never => { throw new CareerError(msg) }

/** Whether the player has reached this livery's career tier, plus a plain-English "have / need" line. */
export function helmetUnlock(st: CareerState, def: HelmetLiveryDef): HelmetUnlockCheck {
  const f = careerFacts(st)
  const r = def.rule
  if (r.kind === 'start') return { ok: true, need: def.unlockText, have: 'Issued' }
  if (r.kind === 'licence') {
    const grade = Math.max(0, ...st.licences.map((id) => licenceById(id)?.grade ?? 0))
    return { ok: grade >= r.grade, need: def.unlockText, have: grade >= r.grade ? 'Licence held' : 'Licence not yet held' }
  }
  const n = r.topTier ? f.topTierTitles : f.titles
  return { ok: n >= 1, need: def.unlockText, have: n >= 1 ? `${n} title${n === 1 ? '' : 's'} won` : 'No title yet' }
}

export function helmetStatus(st: CareerState, id: string): HelmetStatus {
  const def = helmetById(id)
  if (!def) return 'locked'
  if (st.helmets.equipped === id) return 'equipped'
  if (st.helmets.owned.includes(id)) return 'owned'
  return helmetUnlock(st, def).ok ? 'available' : 'locked'
}

export const equippedHelmet = (st: CareerState) => helmetById(st.helmets?.equipped)

export function buyHelmet(st: CareerState, id: string): CareerState {
  const def = helmetById(id)
  if (!def) return fail('That helmet livery does not exist.')
  if (st.helmets.owned.includes(id)) return fail(`${def.name} is already in your helmet bag.`)
  const u = helmetUnlock(st, def)
  if (!u.ok) return fail(`${def.name} is locked: ${u.need}.`)
  if (st.credits < def.price) return fail(`Not enough credits: ${def.name} costs ${fmtCr(def.price)}, you have ${fmtCr(st.credits)}.`)
  let s = def.price > 0 ? tx(st, -def.price, 'helmet', `Helmet livery: ${def.name} (${def.tier})`, id) : st
  s = { ...s, helmets: { owned: [...s.helmets.owned, id], equipped: id } }
  return news(s, 'purchase', `New helmet: ${def.name} (${def.tier} livery). Fitted to your driver.`)
}

export function equipHelmet(st: CareerState, id: string): CareerState {
  const def = helmetById(id)
  if (!def) return fail('That helmet livery does not exist.')
  if (!st.helmets.owned.includes(id)) return fail('Buy it first.')
  return { ...st, helmets: { ...st.helmets, equipped: id } }
}


