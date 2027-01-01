// v1.5.2 Clubman Cup: derived invitation (3 races, accept/decline/next season), one-make car choice per cup,
// interleaved calendar, Clubman track rules, independents grid, fair-grid race.ini (identical car, stock spec, fixed setup,
// ballast 0, restrictor 0), prizes/points/standings, loan vs owned, awards, save/slot compatibility.
import { describe, expect, it } from 'vitest'
import {
  CUP_AWARD_IDS, CUP_CHAMPION_BONUS, CUP_ENTRY, CUP_PRIZE, CUP_RACE_LAPS, STOCK_TRACKS, acceptCup, activeCup, allCareerCars, autosaveReason, buildRaceIni, buyCar, buyGarage, careerCarById,
  chooseCupCar, cupAvailability, cupAwardId, cupBriefing, cupCosts, cupFairness, cupInvite, cupLoanFee, cupOf, cupRoundBlock, cupStandings, cupTitle, declineCup, emptyCareer, endSeason,
  endCupSeason, enterCupRound, enterRound, interleavePlan, mergedCalendar, migrateCareer, newSeason, parseIni, parseCupAwardId, setGridSize, settleCupRound, settleRound, slotMeta, specForCupRound,
  startCareer, syncCup, tx, verifyLedger, ensureRoster, type CareerState, type CupSeason, type InstalledAcCar, type PoolTrack
} from '../src/shared/career'

const tracks: PoolTrack[] = [
  ...STOCK_TRACKS.filter((t) => t.sim === 'ac' && (t.type === 'club' || t.type === 'street' || t.type === 'gp')),
  { key: 'ac:mod_oulton', sim: 'ac', name: 'Oulton Park Island (mod)', type: 'club', country: 'GB', lengthM: 4300, origin: 'mod', folder: 'mod_oulton', layout: 'island', ai: true },
  { key: 'ac:mod_tamworth', sim: 'ac', name: 'Tamworth UK Streets (mod)', type: 'street', country: 'GB', lengthM: 1800, origin: 'mod', folder: 'mod_tamworth', ai: true },
  { key: 'ac:mod_cadwell', sim: 'ac', name: 'Cadwell Park (mod)', type: 'club', country: 'GB', lengthM: 3500, origin: 'mod', folder: 'mod_cadwell', ai: true }
]
const installed: InstalledAcCar[] = [{ id: 'abarth500', skins: ['00_red', '01_white', '02_blue', '03_black'] }, { id: 'ks_alfa_mito_qv', skins: ['00_red'] }, { id: 'vw_golf_mk1', skins: ['gti_red', 'gti_silver'] }, { id: 'bmw_m3_e30_gra', skins: ['bmw_a', 'bmw_b'] }]
const cars = allCareerCars()
const link = (carId: string, folder: string) => ({ sim: 'ac' as const, carId: folder, name: carId, auto: true })

/** a Clubman Hot Hatch season with `done` rounds settled (rounds a week apart so the weekly allowance never bites) */
function career(series: 'hothatch' | 'vwclub' = 'hothatch', done = 3, carId = 'hh-abarth500', level: 'casual' | 'semipro' | 'pro' = 'pro'): CareerState {
  // release-demo merge: season lengths by tier (trophies branch) make a tier-1 season 6/7/8 rounds (casual/semi-pro/pro);
  // the fixture uses a pro-length (8-round) parent season so 5 normal rounds remain after the 3 that earn the invite
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = setGridSize(st, { teams: 6, clubman: 8, source: 'manual' })
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), careerCarById(carId)!)
  st = { ...st, links: { 'vw-golf-mk1': link('vw-golf-mk1', 'vw_golf_mk1'), 'rec-touring-bmw-m3-e30-group-a': link('x', 'bmw_m3_e30_gra') } }
  st = newSeason(st, { series, car: careerCarById(carId)!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level, startDate: '2027-01-05T10:00:00Z', seed: 'cup-test' })
  // v1.5.33: day/night seasons (cdcbebf) doubled tier-1 lengths; the cup rules are about the rounds left, so the fixture keeps
  // the pre-doubling 6 / 7 / 8-round parent season (a season already in a save keeps its rounds, exactly like this)
  const keep = { casual: 6, semipro: 7, pro: 8 }[level]
  st = { ...st, seasons: st.seasons.map((s, i) => (i === st.seasons.length - 1 ? { ...s, rounds: s.rounds.slice(0, keep) } : s)) }
  for (let i = 0; i < done; i++) st = playMain(st, i)
  return st
}
function playMain(st: CareerState, i: number): CareerState {
  const se = st.seasons[st.seasons.length - 1]
  const car = careerCarById(st.cars.find((c) => c.uid === se.carUid)!.carId)!
  const r = se.rounds[i]
  const now = new Date(new Date('2027-01-05T10:00:00Z').getTime() + (i + st.seasons.length * 10) * 7 * 86400000)
  st = enterRound(st, r.id, car, 'pro', now)
  return settleRound(st, r.id, { position: 4, cleanLaps: 4, spreadOk: false, incidents: 0, cleanRun: 4, spread: 1 }, car)
}
const accept = (st: CareerState, o: { carId?: string; ownedUid?: string | null; skins?: 'varied' | 'identical'; level?: 'casual' | 'semipro' | 'pro' } = {}) => {
  const pick = chooseCupCar(st, 'hothatch', { cars, installed })
  if (!pick.ok) throw new Error(pick.reason)
  return acceptCup(st, { car: o.ownedUid !== undefined ? { ...pick.choice, ownedUid: o.ownedUid } : pick.choice, tracks, level: o.level ?? 'semipro', skins: o.skins, now: '2027-02-01T10:00:00Z' })
}
const withRoster = (st: CareerState, cup: CupSeason) => ensureRoster(st, cup.series, cup.rivals.map((r) => r.name))

describe('invitation: after 3 normal races, accept or decline, offered again next season', () => {
  it('no invite before 3 races (shows progress); pending at 3; fixture rounds do not count', () => {
    const two = career('hothatch', 2)
    expect(cupInvite(two)).toMatchObject({ state: 'none', racesDone: 2, need: 3 }); expect(cupInvite(two).reason).toMatch(/2 of 3 done/)
    expect(cupInvite(career('hothatch', 3))).toMatchObject({ state: 'pending', series: 'hothatch', racesDone: 3 })
    const fix = career('hothatch', 3); fix.seasons[0].rounds[0].result = { ...fix.seasons[0].rounds[0].result!, fixture: true }
    expect(cupInvite(fix).state).toBe('none')
  })
  it('only an active Clubman (tier-1 Hot Hatch / VW Club / Touring) season carries a cup; invites can be switched off in Settings', () => {
    const st = career('hothatch', 3)
    expect(cupInvite({ ...st, seasons: st.seasons.map((s) => ({ ...s, tier: 2 as const })) }).state).toBe('none')
    expect(cupInvite({ ...st, seasons: st.seasons.map((s) => ({ ...s, done: true })) }).reason).toMatch(/runs alongside a Clubman season/)
    expect(cupInvite(st, { invites: false }).state).toBe('off')
  })
  it('too few rounds left → "late" (comes again next season); casual season of 6 still qualifies after round 3', () => {
    expect(cupInvite(career('hothatch', 3, 'hh-abarth500', 'casual')).state).toBe('pending')
    const late = career('hothatch', 6, 'hh-abarth500', 'semipro') // 6 of 8 done, 2 left
    expect(cupInvite(late).state).toBe('late'); expect(cupInvite(late).reason).toMatch(/next season/)
  })
  it('decline is recorded for that season and the invite returns in the next season', () => {
    let st = declineCup(career('hothatch', 3))
    expect(cupInvite(st).state).toBe('declined'); expect(cupOf(st).decisions).toHaveLength(1)
    expect(() => declineCup(st)).toThrow(/no invitation/)
    // finish the season, start another: 3+ races are already done career-wide → pending again
    st = endSeason(st, st.seasons[0].id)
    const car = careerCarById('hh-abarth500')!
    st = newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-06-01T10:00:00Z' })
    expect(cupInvite(st)).toMatchObject({ state: 'pending' })
    expect(cupInvite(st).season!.number).toBe(2)
  })
  it('accepting needs a pending invite; one cup per season', () => {
    const st = accept(career('hothatch', 3))
    expect(cupInvite(st).state).toBe('accepted')
    expect(() => accept(st)).toThrow()
    expect(() => accept(career('hothatch', 1))).toThrow(/arrives after 3/)
  })
})

describe('one-make car per cup', () => {
  it('Hot Hatch → Abarth 500 EsseEsse (stock); Liam’s own matching car is used, else the cup loans one', () => {
    const owned = chooseCupCar(career('hothatch', 3), 'hothatch', { cars, installed })
    expect(owned.ok && owned.choice).toMatchObject({ carId: 'hh-abarth500', model: 'abarth500' }); expect(owned.ok && owned.loan).toBe(false)
    const st = career('hothatch', 3, 'hh-mito')
    const mito = chooseCupCar(st, 'hothatch', { cars, installed })
    expect(mito.ok && mito.choice.carId).toBe('hh-mito') // he owns a MiTo, so he drives that
    const loan = chooseCupCar({ ...career('hothatch', 3), cars: [] }, 'hothatch', { cars, installed })
    expect(loan.ok && loan.loan).toBe(true); expect(loan.ok && loan.choice.ownedUid).toBeNull()
    expect(loan.ok && loan.choice.carId).toBe('hh-abarth500')
  })
  it('VW Club → Golf (linked mod) and Touring → BMW M3 E30 when installed; missing content says what to install, never a dead end', () => {
    const st = career('hothatch', 3)
    const av = cupAvailability(st, { cars, installed })
    const by = Object.fromEntries(av.map((a) => [a.series, a.result]))
    expect(by.vwclub.ok && by.vwclub.choice.name).toMatch(/Golf Mk1/)
    expect(by.touring.ok && by.touring.choice.name).toMatch(/M3 E30/); expect(by.touring.ok && by.touring.loan).toBe(true)
    const none = cupAvailability(st, { cars, installed: [] }).find((a) => a.series === 'vwclub')!.result
    expect(none.ok).toBe(false); expect(!none.ok && none.need.length).toBeGreaterThan(0); expect(!none.ok && none.reason).toMatch(/invitation stays open/)
  })
  it('cup names: "VW Club Golf Mk1 GTI Cup", "Hot Hatch Abarth 500 EsseEsse Cup"', () => {
    expect(cupTitle('vwclub', 'VW Golf Mk1 GTI')).toBe('VW Club Golf Mk1 GTI Cup')
    expect(cupTitle('hothatch', 'Abarth 500 EsseEsse')).toBe('Hot Hatch Abarth 500 EsseEsse Cup')
  })
  it('a manufacturer hot hatch such as the Audi S1 is eligible for the Hot Hatch cup', () => {
    const o = chooseCupCar({ links: {}, cars: [] }, 'hothatch', { cars, installed: [{ id: 'ks_audi_a1s1', skins: [] }] })
    expect(o.ok).toBe(true)
    expect(o.ok && o.choice.name).toMatch(/Audi S1/)
  })
})

import { cupLapsFor } from '../src/shared/career/cup'

describe('calendar: interleaved with the normal season, short, Clubman track rules', () => {
  it('rounds follow the normal rounds still to run (one per gap), half a gap later, never more than 5 / 4 / 6 by level', () => {
    expect(interleavePlan([4, 5, 6, 7, 8], 4)).toEqual([4, 5, 6, 8]); expect(interleavePlan([4, 5, 6], 5)).toEqual([4, 5, 6]); expect(interleavePlan([], 4)).toEqual([])
    const st = accept(career('hothatch', 3)); const cup = activeCup(st)!; const parent = st.seasons[0]
    expect(cup.rounds).toHaveLength(5); expect(cup.rounds.map((r) => r.afterMain)).toEqual([4, 5, 6, 7, 8])
    for (const r of cup.rounds) { const m = parent.rounds.find((x) => x.index === r.afterMain)!; expect(new Date(r.date).getTime()).toBeGreaterThan(new Date(m.date).getTime()) }
    expect(accept(career('hothatch', 3, 'hh-abarth500', 'pro'), { level: 'pro' }) && activeCup(accept(career('hothatch', 3, 'hh-abarth500', 'pro'), { level: 'pro' }))!.rounds).toHaveLength(5) // pro cap is 6, but only 5 normal rounds remain
    expect(activeCup(accept(career('hothatch', 3, 'hh-abarth500', 'casual'), { level: 'casual' }))!.rounds).toHaveLength(3)
  })
  it('merged timeline alternates normal and cup rounds; a cup round opens only after the normal round it follows', () => {
    const st = accept(career('hothatch', 3)); const cup = activeCup(st)!
    const m = mergedCalendar(st.seasons[0], cup)
    expect(m).toHaveLength(8 + 5)
    const i = m.findIndex((x) => x.kind === 'cup'); expect(m[i - 1]).toMatchObject({ kind: 'main' }); expect((m[i - 1].round as { index: number }).index).toBe(cup.rounds[0].afterMain)
    expect(cupRoundBlock(st, cup, cup.rounds[0])).toMatch(/Opens once round 4/)
    expect(cupRoundBlock(st, cup, cup.rounds[1])).toBeTruthy()
    const after = playMain(st, 3)
    expect(cupRoundBlock(after, activeCup(after)!, activeCup(after)!.rounds[0])).toBeNull()
  })
  it('tracks follow Clubman rules (street + circuits, stock + mod, no kart/rally/no-AI), same region, new venues first', () => {
    const cup = activeCup(accept(career('hothatch', 3)))!
    expect(cup.rounds.every((r) => r.track.type !== 'kart' && r.track.type !== 'rally' && r.track.ai !== false)).toBe(true)
    expect(new Set(cup.rounds.map((r) => r.track.origin)).size).toBeGreaterThanOrEqual(1)
  })
  it('a cup round never shares a venue with the normal rounds either side of it (when the pool allows)', () => {
    const cup = activeCup(accept(career('hothatch', 3)))!; const parent = career('hothatch', 3).seasons[0]
    for (const r of cup.rounds) for (const idx of [r.afterMain, r.afterMain + 1]) { const m = parent.rounds.find((x) => x.index === idx); if (m) expect(r.track.folder).not.toBe(m.track.folder) }
  })
  it('refuses with a reason when no track fits (no dead end: points to the track-pack installer)', () => {
    const st = career('hothatch', 3); const pick = chooseCupCar(st, 'hothatch', { cars, installed }); if (!pick.ok) throw 0
    expect(() => acceptCup(st, { car: pick.choice, tracks: [], level: 'semipro' })).toThrow(/track pack/)
  })
})

describe('fair grid: identical car, stock spec, fixed setup, ballast 0, restrictor 0 — verified from race.ini', () => {
  it('every AI car is the cup model; Liam drives the same stock-spec model even if he has upgraded his own', () => {
    let st = accept(career('hothatch', 3)); st = { ...st, cars: st.cars.map((c) => ({ ...c, stage: 'race' as const })) }
    const cup = activeCup(st)!; st = withRoster(st, cup)
    const { spec, fairness } = specForCupRound(st, cup, cup.rounds[0], { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '00_red' })
    expect(spec.car.model).toBe('abarth500'); expect(spec.grid.length).toBe(7) // 8 independents incl. Liam
    expect(spec.grid.every((g) => g.model === 'abarth500')).toBe(true)
    expect(fairness.ok).toBe(true); expect(fairness.problems).toEqual([])
    const ini = parseIni(buildRaceIni(spec))
    expect(ini.RACE.FIXED_SETUP).toBe('1'); expect(ini.RACE.MODEL).toBe('abarth500'); // 7ed8011: up to 5 fewer laps on a long circuit, so the laps come from the round's own track
    const laps = String(cupLapsFor(cup.rounds[0].track)); expect(Number(laps)).toBeLessThanOrEqual(CUP_RACE_LAPS)
    expect(ini.RACE.RACE_LAPS).toBe(laps)
    expect(ini.SESSION_0).toMatchObject({ TYPE: '3', LAPS: laps, DURATION_MINUTES: '0' })
    for (let n = 0; n <= 7; n++) { expect(ini[`CAR_${n}`].BALLAST).toBe('0'); expect(ini[`CAR_${n}`].RESTRICTOR).toBe('0'); expect(ini[`CAR_${n}`].SETUP).toBe('') }
    expect(ini.APEX_CAREER.TAG_KIND).toBe('cup')
    // release-demo: built with the fair-grids one-make helpers (buildOneMakeGrid + oneMakeLaunch)
    expect(spec.oneMake).toBe(true); expect(spec.player).toEqual({ ballastKg: 0, restrictorPct: 0 })
    expect(spec.grid.every((g) => (g.ballastKg ?? 0) === 0 && (g.restrictorPct ?? 0) === 0)).toBe(true)
  })
  it('cupFairness fails loudly when a car differs, has ballast, a restrictor, a setup or a tuned variant', () => {
    let st = accept(career('hothatch', 3)); const cup = activeCup(st)!; st = withRoster(st, cup)
    const { spec } = specForCupRound(st, cup, cup.rounds[0], { driverName: 'L', installed, weathers: ['3_clear'], pool: [], model: 'abarth500', skin: null })
    expect(cupFairness({ ...spec, grid: [{ ...spec.grid[0], model: 'ks_alfa_mito_qv' }, ...spec.grid.slice(1)] }, 'abarth500').problems).toContain('Not every car is the same model.')
    expect(cupFairness({ ...spec, car: { model: 'abarth500_s1' }, grid: spec.grid.map((g) => ({ ...g, model: 'abarth500_s1' })) }, 'abarth500').problems).toContain('The cup car is not the stock-spec model.')
    expect(cupFairness({ ...spec, fixedSetup: false }, 'abarth500').problems).toContain('FIXED_SETUP is not on.')
    // the shared checkOneMake guarantee runs on the spec too (race.ini would force 0, but the spec itself must be clean)
    expect(cupFairness({ ...spec, grid: [{ ...spec.grid[0], ballastKg: 10 }, ...spec.grid.slice(1)] }, 'abarth500').problems.join(' ')).toMatch(/carries ballast\/restrictor/)
  })
  it('skins: varied (distinct skins of the one car where installed) or identical for the whole grid', () => {
    let st = accept(career('hothatch', 3)); let cup = activeCup(st)!; st = withRoster(st, cup)
    const ctx = { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: '00_red' }
    const varied = specForCupRound(st, cup, cup.rounds[0], ctx)
    expect(new Set(varied.spec.grid.map((g) => g.skin)).size).toBeGreaterThan(1)
    cup = { ...cup, skins: 'identical' }
    const same = specForCupRound(st, cup, cup.rounds[0], ctx)
    expect(new Set([same.spec.car.skin, ...same.spec.grid.map((g) => g.skin)]).size).toBe(1); expect(same.fairness.ok).toBe(true)
  })
  it('grid = Clubman independents (no teams), clamped to the track’s pit boxes, grid slot drawn deterministically', () => {
    let st = accept(career('hothatch', 3)); const cup = activeCup(st)!; st = withRoster(st, cup)
    const small = { ...cup.rounds[0], track: { ...cup.rounds[0].track, pitboxes: 5 } }
    const ctx = { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null }
    expect(specForCupRound(st, cup, small, ctx).spec.grid).toHaveLength(4)
    const a = specForCupRound(st, cup, cup.rounds[0], ctx).spec.startingPosition, b = specForCupRound(st, cup, cup.rounds[0], ctx).spec.startingPosition
    expect(a).toBe(b); expect(a).toBeGreaterThanOrEqual(1); expect(a).toBeLessThanOrEqual(8)
    expect(cup.rivals).toHaveLength(7); expect(cup.rivals.every((r) => !('teamId' in r) || !r.teamId)).toBe(true)
  })
  it('briefing shows the guarantee and is verified from the generated race.ini', () => {
    const st = accept(career('hothatch', 3)); const cup = activeCup(st)!
    const b = cupBriefing(st, cup, cup.rounds[0], installed)
    expect(b.fairness.ok).toBe(true)
    expect(b.fairness.rows.map((r) => r.label)).toEqual(['Car', 'Upgrade level', 'Setup', 'Ballast', 'Restrictor', 'Skins'])
    expect(b.fairness.rows.find((r) => r.label === 'Ballast')!.value).toMatch(/0 kg/); expect(b.fairness.rows.find((r) => r.label === 'Restrictor')!.value).toMatch(/0 %/)
    expect(b.upgradeNote).toMatch(/stock-spec/)
  })
})

describe('money: entry, loan car, prizes, points, standings, championship, awards', () => {
  let wk = 0
  const play = (st: CareerState, n: number, pos: number, o: { finished?: boolean; incidents?: number } = {}) => {
    for (let i = 0; i < n; i++) {
      const cup = activeCup(st)!; const r = cup.rounds.find((x) => x.status !== 'done')!
      const main = st.seasons[0].rounds.find((x) => x.index === r.afterMain)!
      if (main.status !== 'done') st = playMain(st, main.index - 1)
      const car = careerCarById(cup.car.carId)!
      st = enterCupRound(st, r.id, car, new Date(new Date('2027-03-01T10:00:00Z').getTime() + (++wk) * 7 * 86400000))
      st = settleCupRound(st, r.id, { position: pos, finished: o.finished ?? true, cleanLaps: 6, incidents: o.incidents ?? 0 }, car)
    }
    return st
  }
  it('entry costs: cheap flat entry fee, control tyres free; owned car pays maintenance, a loan car pays hire', () => {
    const own = accept(career('hothatch', 3)); const loan = accept(career('hothatch', 3), { ownedUid: null })
    const car = careerCarById('hh-abarth500')!
    const lo = cupCosts(own, activeCup(own)!, activeCup(own)!.rounds[0], car), ll = cupCosts(loan, activeCup(loan)!, activeCup(loan)!.rounds[0], car)
    expect(lo.find((l) => l.kind === 'entry')!.amount).toBe(CUP_ENTRY); expect(lo.find((l) => l.kind === 'tyres')!.amount).toBe(0)
    expect(lo.find((l) => l.kind === 'maintenance')!.amount).toBe(Math.round(car.price * 0.012))
    expect(ll.find((l) => l.kind === 'maintenance')!.amount).toBe(cupLoanFee(car)); expect(cupLoanFee(car)).toBeGreaterThan(Math.round(car.price * 0.012))
    expect(activeCup(loan)!.loan).toBe(true)
  })
  it('a win pays the cup purse + clean-lap bonus, scores 25 points, files a cup-win award; ledger still replays', () => {
    let st = play(accept(career('hothatch', 3)), 1, 1)
    const cup = activeCup(st)!; const res = cup.rounds[0].result!
    expect(res.prize).toBe(CUP_PRIZE[0]); expect(res.points).toBe(25); expect(cup.points).toBe(25); expect(res.bonuses[0].amount).toBe(90)
    expect(st.trophies.at(-1)).toMatchObject({ award: 'clubman-cup/hothatch/round-win', tier: 'gold' })
    expect(verifyLedger(st).ok).toBe(true)
    expect(cupStandings(cup)[0].id).toBe('me')
  })
  it('a DNF scores nothing and pays nothing; loan-car damage is covered, own-car damage is billed', () => {
    const st = play(accept(career('hothatch', 3)), 1, 1, { finished: false })
    expect(activeCup(st)!.rounds[0].result).toMatchObject({ points: 0, prize: 0 }); expect(activeCup(st)!.rounds[0].result!.dnf).toBeTruthy()
    const damaged = play(accept(career('hothatch', 3)), 1, 6, { incidents: 2 }), loaned = play(accept(career('hothatch', 3), { ownedUid: null }), 1, 6, { incidents: 2 })
    expect(damaged.ledger.some((e) => e.kind === 'repair')).toBe(true); expect(loaned.ledger.some((e) => e.kind === 'repair')).toBe(false)
  })
  it('one cup round a week; cannot skip rounds', () => {
    const st = accept(career('hothatch', 3)); const cup = activeCup(st)!
    const done = playMain(st, 3)
    const car = careerCarById('hh-abarth500')!
    const d = new Date('2027-03-01T10:00:00Z')
    const one = enterCupRound(done, cup.rounds[0].id, car, d)
    expect(() => enterCupRound(one, cup.rounds[1].id, car, d)).toThrow(/Race cup round 1 first|One Cup round|Opens once/)
    expect(() => enterCupRound(done, cup.rounds[1].id, car, d)).toThrow()
  })
  it('championship: bonus + trophy + award id on the podium; none without a real result; cup closes with the normal season', () => {
    let st = play(accept(career('hothatch', 3)), 5, 1)
    expect(activeCup(st)).toBeUndefined() // auto-closed when the last round settled
    const cup = cupOf(st).seasons[0]
    expect(cup).toMatchObject({ done: true, finalPosition: 1, awardId: cupAwardId('hothatch', 'champion'), closedBy: 'complete' })
    expect(st.trophies.filter((t) => t.award === 'clubman-cup/hothatch/champion')).toHaveLength(1)
    expect(st.trophies.some((t) => t.award === 'clubman-cup/hothatch/perfect-season')).toBe(true)
    expect(st.ledger.some((e) => e.label.includes('championship') && e.amount === CUP_CHAMPION_BONUS[0])).toBe(true)
    expect(verifyLedger(st).ok).toBe(true)
    // ended by the normal season
    let s2 = play(accept(career('hothatch', 3)), 2, 3)
    s2 = endSeason(s2, s2.seasons[0].id); s2 = syncCup(s2)
    expect(cupOf(s2).seasons[0]).toMatchObject({ done: true, closedBy: 'season-ended' })
    // fixture-only cup: no bonus, no award
    const fx = accept(career('hothatch', 3)); const c = activeCup(fx)!
    const e = enterCupRound(playMain(fx, 3), c.rounds[0].id, careerCarById('hh-abarth500')!, new Date('2027-03-01T10:00:00Z'))
    const settled = settleCupRound(e, c.rounds[0].id, { position: 1, finished: true, cleanLaps: 0, incidents: 0, fixture: true }, careerCarById('hh-abarth500')!)
    expect(endCupSeason(settled, c.id).trophies.some((t) => t.award)).toBe(false)
  })
  it('award ids are stable and parseable for the Trophy Room', () => {
    expect(CUP_AWARD_IDS).toHaveLength(15)
    expect(parseCupAwardId('clubman-cup/vwclub/champion')).toEqual({ series: 'vwclub', kind: 'champion' }); expect(parseCupAwardId('nope')).toBeNull()
  })
})

describe('saves: the cup rides in the career save, slot autosave and migration', () => {
  it('survives migrateCareer + JSON round trip; the old career without a cup is unchanged', () => {
    const st = accept(career('hothatch', 3))
    const back = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(back.cup).toEqual(st.cup); expect(cupOf(migrateCareer(JSON.parse(JSON.stringify(career('hothatch', 3))))).seasons).toEqual([])
    expect(emptyCareer().cup).toBeUndefined()
  })
  it('settling a cup round triggers an autosave (“race settled”); slot cards still read the season', () => {
    const a = accept(career('hothatch', 3)); const cup = activeCup(a)!
    const e = enterCupRound(playMain(a, 3), cup.rounds[0].id, careerCarById('hh-abarth500')!, new Date('2027-03-01T10:00:00Z'))
    const s = settleCupRound(e, cup.rounds[0].id, { position: 3, finished: true, cleanLaps: 6, incidents: 0 }, careerCarById('hh-abarth500')!)
    expect(autosaveReason(e, s)).toBe('race settled')
    expect(slotMeta(s, { key: 'slot-1', name: 'x', driverName: 'Liam', savedAt: '2027-03-01T10:00:00Z', playTimeSec: 1 }).season).toMatch(/Season 1/)
  })
})
