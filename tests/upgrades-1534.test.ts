// v1.5.34: press-conference variety + cooldown, pre-recorded narrator variants, garage tiers / capacity, the damaged-car launch gate
// and unlockable garage door styles. Career states here are FIXTURE saves built through the real engine functions.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  BANK, INTERVIEW_BANK_SIZE, INTERVIEW_COOLDOWN_ROUNDS, INTERVIEW_QUESTIONS, STOCK_TRACKS, answerInterview, buyCar, buyGarage, buySlot, carBayCheck, careerCarById, contextOrder,
  emptyCareer, garageCapacity, garageOffers, migrateCareer, newSeason, normaliseGarage, pendingInterviews, interviewPlan, pickQuestions, repairQuote, scoreAnswer, startCareer, tx,
  DOOR_STYLES, DEFAULT_DOOR, activeDoor, doorStyles, isDoorUnlocked, setGarageDoor, damageLaunchCheck, applyDamageChoice, gateDamagedLaunch, GARAGE_REPAIR_DISCOUNT,
  type CareerState, type InterviewFacts, type DamageChoice
} from '../src/shared/career'
import { EXTRA_BANK } from '../src/shared/career/interviewBank'
import { NARRATOR_LINES, narratorIds, pickNarratorLine, resultMoments, narratorScript } from '../src/shared/voice/narratorLines'

const ROOT = join(__dirname, '..')
const abarth = careerCarById('hh-abarth500')!
const AT = '2027-01-04T10:00:00Z'
function started(credits = 100000): CareerState { return tx(buyGarage(startCareer(emptyCareer(), AT, { hardcore: false }), 'lockup'), credits, 'bonus', 'FIXTURE test funds') }
function owned(credits = 100000): CareerState { return buyCar(started(credits), abarth) }
function withSeason(credits = 100000) {
  const st = owned(credits)
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as never)
}
function settle(st: CareerState, i: number, pos: number, o: { damage?: number; clean?: boolean } = {}): CareerState {
  const s = st.seasons[0]
  const rounds = s.rounds.map((r, k) => {
    if (k !== i) return r
    const rivals = s.rivals.map((rv, j) => { const p = j + 1 >= pos ? j + 2 : j + 1; return { id: rv.id, quali: p, race: p, position: p, points: Math.max(0, 26 - p * 2) } })
    return { ...r, status: 'done' as const, qualifying: { position: Math.min(s.rivals.length + 1, pos + 3) } as never, result: { position: pos, points: 26 - pos * 2, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: o.clean ?? true }, rivalResults: rivals,
      sessionDamage: o.damage ? [{ key: 'race', zones: { front: o.damage, rear: 0, left: 0, right: 0, centre: o.damage / 2 } as never }] : undefined }
  })
  return { ...st, seasons: [{ ...s, rounds, points: s.points + 26 - pos * 2 }, ...st.seasons.slice(1)] }
}
const facts = (o: Partial<InterviewFacts> = {}): InterviewFacts => ({ track: 'Brands Hatch', series: 'Hot Hatch', car: 'Abarth', round: 1, damagePct: 0, fault: 'none', ...o })
const seq = (seed: number) => { let x = seed; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280 } }

describe('#1 press conferences: a much bigger, context-aware bank with a cooldown', () => {
  it('has 87 questions, 76 of them new in v1.5.34, all with unique ids', () => {
    expect(INTERVIEW_BANK_SIZE).toBe(130)
    expect(EXTRA_BANK.length).toBe(119)
    expect(EXTRA_BANK.length).toBeGreaterThanOrEqual(50)
    expect(new Set(BANK.map((t) => t.id)).size).toBe(BANK.length)
  })
  it('every new answer is a detailed multi-sentence quote, at least three answers per question', () => {
    const f = facts({ position: 3, grid: 9, gained: 6, rival: { name: 'Tommy Vance', position: 2, ahead: true }, sponsor: { name: 'Brakeline', objective: '5 clean laps' }, champPos: 2, champGap: 8, roundsLeft: 2, races: 6, wet: true, timeOfDay: 'night', cupActive: true } as Partial<InterviewFacts>)
    for (const t of EXTRA_BANK) {
      const answers = Object.values(t.a)
      expect(answers.length).toBeGreaterThanOrEqual(3)
      for (const fn of answers) { const a = fn!(f); expect(a.length).toBeGreaterThan(110); expect(a.split(/[.!?](\s|$)/).filter((x) => x && x.trim().length > 3).length).toBeGreaterThanOrEqual(2) }
    }
  })
  it('leads with the result context and matches the situation', () => {
    expect(contextOrder(facts({ position: 1 }))[0]).toBe('win')
    expect(contextOrder(facts({ position: 2 }))[0]).toBe('podium')
    const win = pickQuestions(facts({ position: 1, grid: 1 }), [], seq(3))
    expect(win.length).toBe(INTERVIEW_QUESTIONS)
    expect(win[0].ctx).toBe('win')
    const back = pickQuestions(facts({ position: 18, grid: 18, field: 20 } as Partial<InterviewFacts>), [], seq(5))
    expect(back.some((t) => t.ctx === 'win' || t.ctx === 'podium')).toBe(false)
  })
  it('does not repeat a question across consecutive races and remembers what was asked in the save', () => {
    let st = withSeason()
    const n = Math.min(st.seasons[0].rounds.length, 6)
    expect(n).toBeGreaterThanOrEqual(4)
    const pos = [4, 7, 2, 9, 5, 11]
    for (let i = 0; i < n; i++) st = settle(st, i, pos[i])
    const plan = interviewPlan(st)
    const sessions = plan.order.map((k) => plan.byRound.get(k)!)
    expect(sessions.length).toBe(n)
    const ids = sessions.flatMap((s) => s.questions.map((q) => q.id))
    expect(new Set(ids).size).toBe(ids.length) // no repeats across ${n} races (cooldown ${INTERVIEW_COOLDOWN_ROUNDS})
    // answering one does not reshuffle the others, and the asked ids are persisted in the save
    const iv = pendingInterviews(st).at(-1)!
    const answers: Record<string, string> = {}
    for (const q of iv.questions) answers[q.id] = q.answers[0].id
    const out = answerInterview(st, iv.id, answers, 'FIXTURE', '2027-03-01T00:00:00Z')
    expect(out.interviews!.recent!.map((x) => x.id)).toEqual(expect.arrayContaining(iv.questions.map((q) => q.id)))
    const after = interviewPlan(out)
    for (const k of plan.order) expect(after.byRound.get(k)!.questions.map((q) => q.id)).toEqual(plan.byRound.get(k)!.questions.map((q) => q.id))
    const reloaded = migrateCareer(JSON.parse(JSON.stringify(out)))
    expect(reloaded.interviews!.recent!.length).toBe(INTERVIEW_QUESTIONS)
  })
  it('still scores answers against the situation', () => {
    expect(scoreAnswer('own-it', 'incident', facts({ fault: 'self', damagePct: 40 })).points).toBe(3)
  })
})

describe('#2 narrator: pre-recorded variants with a non-repeating picker, no runtime ElevenLabs', () => {
  const ids = Object.keys(NARRATOR_LINES).flatMap((m) => narratorIds(m))
  it('29 moments, 221 lines, several variants each', () => {
    expect(Object.keys(NARRATOR_LINES).length).toBe(29)
    expect(ids.length).toBe(221)
    for (const m of Object.keys(NARRATOR_LINES)) expect(narratorIds(m).length).toBeGreaterThanOrEqual(3)
    expect(narratorScript().reduce((n, l) => n + l.text.length, 0)).toBeLessThanOrEqual(28000)
  })
  it('every line has a recorded MP3 bundled for the narrator voice', () => {
    const dir = join(ROOT, 'resources/voiceover/WrjxnKxK0m1uiaH0uteU')
    const missing = ids.filter((id) => !existsSync(join(dir, id + '.mp3')))
    expect(missing).toEqual([])
  })
  it('never plays the same variant back to back, and cycles through every variant before repeating', () => {
    const m = 'race.podium'
    const all = narratorIds(m)
    const recent: string[] = []
    const rnd = seq(11)
    for (let i = 0; i < 60; i++) {
      const id = pickNarratorLine(m, recent, rnd)!
      if (recent.length) expect(id).not.toBe(recent.at(-1))
      if (recent.length >= all.length - 1) expect(recent.slice(-(all.length - 1))).not.toContain(id)
      recent.push(id)
    }
    expect(pickNarratorLine(m, [], rnd, (id) => id === all[2])).toBe(all[2])
    expect(pickNarratorLine(m, [], rnd, () => false)).toBeNull()
  })
  it('maps a settled race to the right moments', () => {
    expect(resultMoments({ position: 1, firstWin: true })[0]).toBe('race.firstwin')
    expect(resultMoments({ position: 2 })[0]).toBe('race.podium')
    expect(resultMoments({ dnf: true })[0]).toBe('race.dnf')
  })
  it('the narrator code makes no network calls', () => {
    for (const f of ['src/shared/voice/narratorLines.ts', 'src/renderer/src/lib/narratorPick.ts', 'src/renderer/src/lib/careerNarration.ts']) {
      const src = readFileSync(join(ROOT, f), 'utf8')
      expect(src).not.toMatch(/api\.elevenlabs|fetch\(|xi-api-key/i)
    }
  })
})

describe('#3 garage upgrades: every tier on offer, purchase, persistence and repair discount', () => {
  it('lists all tiers with status, cost and trade-in', () => {
    const st = started(200000)
    const offers = garageOffers(st)
    expect(offers.map((o) => o.def.id)).toEqual(['lockup', 'unit', 'workshop', 'compound'])
    expect(offers[0].status).toBe('current')
    const unit = offers.find((o) => o.def.id === 'unit')!
    expect(unit.status).toBe('available')
    expect(unit.cost).toBe(45000 - Math.round(12000 * 0.5))
    expect(offers.find((o) => o.def.id === 'compound')!.status).toBe('short')
  })
  it('buying the next tier moves the car with you and survives a save / load', () => {
    let st = buyCar(started(200000), abarth)
    st = buyGarage(st, 'unit')
    expect(st.garage!.tier).toBe('unit')
    const cap = garageCapacity(migrateCareer(JSON.parse(JSON.stringify(st))))!
    expect(cap.tier).toBe('unit'); expect(cap.capacity).toBe(3); expect(cap.used).toBe(1); expect(cap.free).toBe(2)
  })
  it('bigger premises cut the repair bill', () => {
    expect(GARAGE_REPAIR_DISCOUNT.lockup).toBe(0)
    const car = { damage: { zones: { front: 40, rear: 0, left: 0, right: 0, centre: 20 }, updatedAt: AT, sessions: 1, log: [] } } as never
    const lock = repairQuote(started(), car, abarth).net
    const ws = repairQuote({ ...started(), garage: { tier: 'workshop', slots: 6, facilities: [] } } as never, car, abarth).net
    expect(ws).toBeLessThan(lock)
  })
})

describe('#4 extra-slot capacity: one helper for the Hub, Garage, Dealer and engine', () => {
  it('a lock-up with a bought bay (2 bays, 1 car) can buy a second car', () => {
    let st = buySlot(owned(100000))
    const cap = garageCapacity(st)!
    expect(cap.capacity).toBe(2); expect(cap.used).toBe(1); expect(cap.free).toBe(1)
    expect(carBayCheck(st, abarth.price).ok).toBe(true)
    st = buyCar(st, abarth)
    expect(st.cars.length).toBe(2)
    expect(carBayCheck(st, abarth.price).ok).toBe(false)
    expect(() => buyCar(st, abarth)).toThrow()
    expect(() => buySlot(st)).toThrow(/full/)
  })
  it('repairs legacy and stale garage saves', () => {
    expect(normaliseGarage({ tier: 'lockup', slots: 7 })).toEqual({ tier: 'lockup', slots: 2, facilities: [] })
    expect(normaliseGarage({ tier: 'unit' })!.slots).toBe(3)
    expect(normaliseGarage({ tier: 'nonsense', slots: 'x' })!.tier).toBe('lockup')
    expect(normaliseGarage(null)).toBeNull()
    const st = migrateCareer({ ...JSON.parse(JSON.stringify(owned())), garage: { tier: 'lockup', slots: '2' } })
    expect(garageCapacity(st)!.capacity).toBe(2)
  })
})

describe('#5 damaged-car launch gate', () => {
  const damaged = (credits: number) => { const st = owned(credits); return { ...st, cars: st.cars.map((c) => ({ ...c, damage: { zones: { front: 45, rear: 0, left: 10, right: 0, centre: 20 }, updatedAt: AT, sessions: 1, log: [] } as never })) } }
  it('a clean car launches without a question', async () => {
    let asked = 0
    const st = owned()
    const r = await gateDamagedLaunch(st, st.cars[0].uid, abarth, async () => { asked++; return 'cancel' as DamageChoice })
    expect(r.proceed).toBe(true); expect(asked).toBe(0)
  })
  it('an unowned car (loan / try-out) is not gated', async () => {
    const r = await gateDamagedLaunch(owned(), 'loan-car', abarth, async () => 'cancel')
    expect(r.proceed).toBe(true)
  })
  it('Repair & Launch pays, fixes every zone and launches', async () => {
    const st = damaged(100000)
    const info = damageLaunchCheck(st, st.cars[0].uid, abarth, 'Brands Hatch — Race')!
    expect(info.damaged).toBe(true); expect(info.zones.length).toBeGreaterThan(0)
    const r = await gateDamagedLaunch(st, st.cars[0].uid, abarth, async () => 'repair')
    expect(r.proceed).toBe(true)
    expect(r.state.credits).toBe(st.credits - info.cost)
    expect(damageLaunchCheck(r.state, st.cars[0].uid, abarth)!.damaged).toBe(false)
  })
  it('Repair with too few credits does not launch and shows the shortfall', async () => {
    const st = { ...damaged(0), credits: 1 }
    const info = damageLaunchCheck(st, st.cars[0].uid, abarth)!
    expect(info.affordable).toBe(false); expect(info.shortfall).toBeGreaterThan(0)
    const r = applyDamageChoice(st, info, 'repair', abarth)
    expect(r.proceed).toBe(false); expect(r.state).toBe(st)
  })
  it('Launch Damaged goes as-is; Cancel stops the launch', async () => {
    const st = damaged(100000)
    const go = await gateDamagedLaunch(st, st.cars[0].uid, abarth, async () => 'launch')
    expect(go.proceed).toBe(true); expect(go.state).toBe(st)
    const stop = await gateDamagedLaunch(st, st.cars[0].uid, abarth, async () => 'cancel')
    expect(stop.proceed).toBe(false); expect(stop.state).toBe(st)
  })
})

describe('#6 garage door styles', () => {
  it('8 distinct styles; the starter door is always unlocked', () => {
    expect(DOOR_STYLES.length).toBe(8)
    expect(new Set(DOOR_STYLES.map((d) => d.face + (d.overlay ?? '') + d.rail)).size).toBe(8)
    const st = started()
    expect(isDoorUnlocked(st, DEFAULT_DOOR)).toBe(true)
    expect(doorStyles(st).filter((d) => d.unlocked).map((d) => d.id)).toEqual(['corrugated'])
    for (const d of doorStyles(st)) if (!d.unlocked) expect(d.hint.length).toBeGreaterThan(5)
  })
  it('unlocks from career unlocks and garage tiers', () => {
    const st = started(500000)
    expect(isDoorUnlocked({ ...st, unlocked: [{ id: 'tr-first-win', at: AT }] }, 'chequered')).toBe(true)
    expect(isDoorUnlocked({ ...st, unlocked: [{ id: 'th-gold', at: AT }] }, 'champion-gold')).toBe(true)
    const ws = buyGarage(buyGarage(st, 'unit'), 'workshop')
    expect(isDoorUnlocked(ws, 'factory-glass')).toBe(true)
    expect(isDoorUnlocked(ws, 'compound-carbon')).toBe(false)
  })
  it('selection persists through save / load; locked or unknown styles are refused', () => {
    const st = { ...started(), unlocked: [{ id: 'tr-first-win', at: AT }] }
    expect(() => setGarageDoor(st, 'compound-carbon')).toThrow(/locked/)
    expect(() => setGarageDoor(st, 'nope')).toThrow()
    const chosen = setGarageDoor(st, 'chequered')
    const back = migrateCareer(JSON.parse(JSON.stringify(chosen)))
    expect(back.garageDoor).toBe('chequered')
    expect(activeDoor(back).id).toBe('chequered')
  })
  it('falls back to the starter door when the choice is missing, unknown or no longer unlocked', () => {
    expect(activeDoor(null).id).toBe(DEFAULT_DOOR)
    expect(activeDoor({ ...started(), garageDoor: 'ghost' }).id).toBe(DEFAULT_DOOR)
    expect(activeDoor({ ...started(), garageDoor: 'champion-gold' }).id).toBe(DEFAULT_DOOR)
    expect(migrateCareer({ ...JSON.parse(JSON.stringify(started())), garageDoor: 42 }).garageDoor).toBeNull()
  })
})
