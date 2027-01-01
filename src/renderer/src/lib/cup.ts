// v1.5.2 Clubman Cup store: accept / decline the invitation, enter + launch a cup round in Assetto Corsa (through
// Content Manager / race.ini like every career session) and settle it from AC's own result file.
import { create } from 'zustand'
import {
  cupLapsFor, acceptCup, activeCup, allCareerCars, buildPool, careerCarById, chooseCupCar, cupInvite, cupLoanFee, declineCup, enterCupRound, ensureRoster, findCupRound, fmtCr, installedState,
  roundPositionFromAc, settleCupRound, specForCupRound, syncCup, CupError, sessionPayout, paySession, recordCarDamage, hasDamage, blindCompleted, parseLatch, type CareerCar, type CupCarResult, type CupOptions, type ParsedResult, type Zones
} from '@shared/career'
import { api } from './api'
import { useApp } from './store'
import { guardDamagedLaunch, useCareer } from './career'
import { acEnv, installedAcCars, pinSkinFor, poolWithSkins } from './acCareer'
import { speak } from './voice'

export const cupOptionsNow = (): CupOptions => useApp.getState().settings?.clubmanCup ?? {}
const driverName = () => useApp.getState().profile.name || 'Driver'
const catalog = () => allCareerCars(useCareer.getState().st.modList)

/** Which car the invited cup would use right now (installed content + Liam's garage). */
export function cupCarNow(series: Parameters<typeof chooseCupCar>[1]): CupCarResult {
  const st = useCareer.getState().st
  return chooseCupCar(st, series, { cars: catalog(), installed: installedAcCars() })
}

interface CupUI {
  launch: { tagId: string; roundId: string; at: string } | null
  accept: () => Promise<void>
  decline: () => void
  enterAndLaunch: (roundId: string) => Promise<void>
  onAcResult: (r: { tag: { kind: string; id: string; label: string; fixture?: boolean }; method: 'cm' | 'direct'; result: unknown; file: string | null; damage?: Zones | null; autoEnded?: string | null; finishLatch?: unknown; telemetry?: { frames: number; sharedMemory: boolean } }) => Promise<void>
  /** close the cup when its normal season has ended */
  sync: () => void
}

const err = (e: unknown) => (e instanceof CupError || e instanceof Error ? e.message : String(e))

export const useCup = create<CupUI>((set, get) => ({
  launch: null,
  accept: async () => {
    const C = useCareer.getState(), st = C.st
    const inv = cupInvite(st, cupOptionsNow())
    if (inv.state !== 'pending' || !inv.series) { C.setToast(inv.reason, 'err'); return }
    const pick = cupCarNow(inv.series)
    if (!pick.ok) { C.setToast(pick.reason, 'err'); return }
    const app = useApp.getState()
    const tracks = buildPool(app.library.entries, st.trackTypes, st.lengthOverrides ?? {}).filter((t) => t.sim === 'ac' && installedState(t, app.library.entries) === 'installed')
    C.act((s) => acceptCup(s, { car: pick.choice, tracks, level: app.profile.level, skins: cupOptionsNow().skins ?? 'varied' }), { ok: 'Invitation accepted. See the Clubman Cup tab for the briefing.', say: 'Invitation accepted. See you on the grid.' })
  },
  decline: () => { useCareer.getState().act((s) => declineCup(s), { ok: 'Declined. The invitation comes round again next season.' }) },
  sync: () => {
    const C = useCareer.getState()
    const next = syncCup(C.st)
    if (next !== C.st) C.save(next)
  },
  enterAndLaunch: async (roundId) => {
    const C = useCareer.getState()
    let st = C.st
    const found = findCupRound(st, roundId)
    if (!found) return
    const car: CareerCar | undefined = catalog().find((c) => c.id === found.cup.car.carId) ?? careerCarById(found.cup.car.carId)
    if (!car) { C.setToast('That cup car is no longer in the career catalogue.', 'err'); return }
    if (found.round.status === 'upcoming') {
      try { const next = enterCupRound(st, roundId, car, new Date()); await C.save(next); st = next } catch (e) { C.setToast(err(e), 'err'); return }
    }
    // v1.5.34: Liam's own car in the cup gets the same pre-session damage check (a loaned cup car arrives clean)
    if (found.cup.car.ownedUid && !(await guardDamagedLaunch(found.cup.car.ownedUid, `${found.round.track?.name ?? 'the'} ${found.cup.superLevel ? 'Super Car Cup' : 'Clubman Cup'} round`))) return
    st = useCareer.getState().st
    const f = findCupRound(st, roundId)!
    const env = await acEnv(true)
    if (env.method === 'unavailable') { C.setToast(`${env.notes.join(' ')} The round is entered; launch it again once Assetto Corsa is available. No second fee.`, 'err'); return }
    const withRoster = ensureRoster(st, f.cup.series, f.cup.rivals.map((r) => r.name))
    if (withRoster !== st) { await C.save(withRoster); st = withRoster }
    const { installed } = await poolWithSkins(st, f.cup.series, [f.cup.car.model])
    const own = f.cup.car.ownedUid ? st.cars.find((c) => c.uid === f.cup.car.ownedUid) : undefined
    // v1.5.5: an owned cup car keeps its pinned AC skin on every round
    const pin = pinSkinFor(st, own?.uid, installed.find((c) => c.id === f.cup.car.model.toLowerCase())?.skins ?? [])
    if (pin.changed) { await C.save(pin.st); st = pin.st }
    let built
    try { built = specForCupRound(st, f.cup, f.round, { driverName: driverName(), installed, weathers: env.weathers, pool: [f.cup.car.model], model: f.cup.car.model, skin: pin.skin ?? own?.activeSkin ?? null }) }
    catch (e) { C.setToast(err(e), 'err'); return }
    if (!built.fairness.ok) { C.setToast(`Launch stopped: the one-make check failed (${built.fairness.problems.join(' ')}).`, 'err'); return }
    const r = await api.ac.launch(built.spec)
    if (!r.ok) { C.setToast(`Couldn't launch AC: ${r.error}. The round stays entered; launch it again. No second fee.`, 'err'); return }
    set({ launch: { tagId: built.spec.tag.id, roundId, at: new Date().toISOString() } })
    C.setToast(`Launching ${built.spec.tag.label} in Assetto Corsa ${r.method === 'cm' ? 'through Content Manager' : 'directly (race.ini, original backed up)'}.`, 'ok')
  },
  onAcResult: async (msg) => {
    const L = get().launch
    if (!L || msg.tag.kind !== 'cup' || L.tagId !== msg.tag.id) return
    set({ launch: null })
    const C = useCareer.getState(), st = C.st
    const found = findCupRound(st, L.roundId)
    if (!found || found.round.status !== 'entered') return
    const res = msg.result as ParsedResult | null
    // v1.5.33: the finish latch (laps, position) when AC wrote no usable result for a race that did finish
    const latch = parseLatch(msg.finishLatch, msg.tag.id)
    if ((!res || !res.ok) && latch?.position) {
      const car0 = catalog().find((c) => c.id === found.cup.car.carId) ?? careerCarById(found.cup.car.carId)!
      const ok0 = C.act((s) => settleCupRound(s, L.roundId, { position: latch.position!, finished: true, cleanLaps: latch.laps.filter((l) => l.valid).length, incidents: latch.laps.filter((l) => !l.valid).length, order: [], fixture: !!msg.tag.fixture }, car0))
      if (ok0) {
        C.setToast(`No usable Assetto Corsa result, but the race finished (${latch.reason}): settled at P${latch.position} from the live telemetry record.`, 'info')
        speak(latch.position <= 3 ? `Cup podium. P${latch.position}.` : `P${latch.position} in the Cup.`, { priority: 'coach' })
      }
      return
    }
    if (!res || !res.ok) { C.setToast(`No matching Assetto Corsa result${res?.reason ? ` (${res.reason})` : ''}. The round stays entered: launch it again, no second fee.`, 'err'); return }
    const car = catalog().find((c) => c.id === found.cup.car.carId) ?? careerCarById(found.cup.car.carId)!
    const pos = roundPositionFromAc('race', res) ?? latch?.position ?? null
    // autoEnded means the session monitor already saw the launched distance. A short race_out is not a DNF.
    const finished = !!msg.autoEnded || !!latch || !!blindCompleted('race', res, msg.telemetry) || (pos != null && res.playerLaps.length >= cupLapsFor(found.round.track))
    const order = res.order.filter((o) => o.position > 0).map((o) => ({ id: found.cup.rivals.find((rv) => rv.name === o.name)?.id ?? '', position: o.position })).filter((x) => x.id)
    const clean = res.playerLaps.filter((l) => l.valid).length
    const ok = C.act((s) => settleCupRound(s, L.roundId, { position: pos ?? found.cup.rivals.length + 1, finished, cleanLaps: clean, incidents: res.playerLaps.filter((l) => !l.valid).length, order, fixture: !!msg.tag.fixture }, car))
    if (!ok) return
    // v1.5.4: session pay (min 250, on top of the cup prize and bonuses) and damage on an owned cup car (a loaned car's damage is covered by the hire fee)
    {
      const s0 = useCareer.getState().st
      const label = `Cup R${found.round.index} ${found.round.track.name}`
      let s1 = s0
      const damaged = !!msg.damage && hasDamage(msg.damage)
      if (finished) s1 = paySession(s1, { key: `cup:${L.roundId}`, kind: 'cup', label, payout: sessionPayout({ kind: 'cup', laps: res.playerLaps.map((l) => ({ time: l.timeSec, valid: l.valid, timing: 'official' as const })), position: pos, damaged, finished }), fixture: !!msg.tag.fixture })
      if (damaged && !msg.tag.fixture && found.cup.car.ownedUid && !found.cup.loan) s1 = recordCarDamage(s1, found.cup.car.ownedUid, msg.damage, label)
      if (s1 !== s0) await C.save(s1)
    }
    const r = findCupRound(useCareer.getState().st, L.roundId)?.round.result
    if (r) {
      useCareer.setState({ celebration: { kind: r.position <= 3 && finished ? 'podium' : 'result', position: r.position, roundId: L.roundId, title: finished ? (r.position <= 3 ? `P${r.position} — Cup podium!` : `P${r.position}`) : 'Did not finish', sub: `${found.round.track.name} · ${found.cup.superLevel ? 'Super Car Cup' : 'Clubman Cup'} · Assetto Corsa result${msg.tag.fixture ? ` · would pay ${fmtCr(r.prize)}` : ''}`, amount: msg.tag.fixture ? undefined : r.prize, fixture: !!msg.tag.fixture } })
      speak(finished ? (r.position <= 3 ? `Cup podium. P${r.position}.` : `P${r.position} in the Cup.`) : 'No finish in the Cup this time.', { priority: 'coach' })
    }
  }
}))

export function installCup() {
  const off = api.ac?.onResult?.((r) => { useCup.getState().onAcResult(r) })
  if (api.screenshotMode) { (window as unknown as Record<string, unknown>).__apexCup = useCup }
  return () => { off?.() }
}
export { cupLoanFee, activeCup }
