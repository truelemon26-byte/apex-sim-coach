// Career mode store: loads/saves career.json, wraps every engine action (errors become toasts), runs
// race-weekend sessions from live laps, and pays challenge/programme-test bonuses.
import { spokenLine } from '@shared/voice/dialogue'
import { settleNemesisBet } from '@shared/career/nemesisBet'
import { sayName } from '@shared/voice/engineerSpeech'
import { elevenSettings } from '@shared/voice/eleven'
import { create } from 'zustand'
import * as careerEngine from '@shared/career'
import { gateDamagedLaunch } from '@shared/career'
import { askDamage } from './damagePrompt'
import {
  CareerError, balanceOptionsFrom, EVENT_TIERS, allCareerCars, autoLinks, careerCarById, classify, claimTraining, emptyCareer, enterRound, findRound, fmtCr, lapAccepted, mapRound, swapRoundTrack, replaceTrackInCalendar, unblockTrack, blockTrack,
  applyUnlocks, outcomeFromRace, referenceFor, referenceFromSession, settleRound, stageTarget, summarise, tx, unlockById,
  acModelFor, buildPool, challengeResult, ensureRoster, expireChallenges, generateChallenges, installedState, lapsFromAc, lapsToKeep, rankByBest, roundPositionFromAc, settleChallenge, withSimulatedAi,
  freeRoamOnlyReason, specForChallenge, specForRound, suggestedAiLevel, updateRivalry, classPool, careerAiLevel, autosaveReason, adaptAiAfterRound,
  planFreeRoam, recordFreeRoam, settleFreeRoamSession, planTestDriveFreeRoam, freeRoamMaps, hasDamage, type FreeRoamCspTelemetry, stepOdo, newOdo, fmtMiles, emptyFreeRoam, freeRoamOf, type FreeRoamOptions, type OdoState,
  startTryout, cancelTryout, addTryoutLap, completeTryout, tryoutLapAccepted, tryoutLapsDone, specForTryout, TRYOUT,
  sessionMinutes, DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, eventFormatFor, raceLapsForRound, raceSessionLabel, stageLabel,
  manualEndIsDnf, blindCompleted,
  type UnlockDef, type CareerCar, type CareerLap, type CareerState, type SessionKind, type GridPlan, type ParsedResult, type Season, type Round,
  syncCalendar, simulateCalendar, advanceCalendarTo, expireStaleInterviews, syncAuction, type SimMode, type SimReport,
  advanceStory
} from '@shared/career'
import { acEnv, installedAcCars, pinSkinFor, poolWithSkins, skinsFor, twoRealEnabled, twoRealStatus } from './acCareer'
import { ALL_CHALLENGES, type ChallengeState } from '@shared/challenges'
import { cardForSession } from '@shared/legends'
import type { Lap, Progress, Session, SimId } from '@shared/types'
import { api } from './api'
import { useApp } from './store'
import { announceFreeRoamEvent, announceFreeRoamMilestone } from './careerNarration'
import { speak, speakSequence } from './voice'
import { playSfxEvent } from './voiceover'
import type { BenchResult } from '@shared/bench'

interface LapEvent { lap: Lap; sessionId: string; sim: SimId; track: string; trackKey?: string; car: string; demo?: boolean }
export interface Celebration { kind: 'purchase' | 'podium' | 'result' | 'garage' | 'licence' | 'season' | 'car' | 'sponsor' | 'livery'; title: string; sub?: string; amount?: number; fixture?: boolean; carId?: string; position?: number; /** v1.5.43: the settled round of a podium celebration, for the per-tier ×2, ×3 … trophy count */ roundId?: string; licenceId?: string; who?: string; colour?: string }

interface CareerUI {
  st: CareerState
  loaded: boolean
  toast: { text: string; tone: 'ok' | 'err' | 'info' } | null
  celebration: Celebration | null
  /** unlock reveals waiting to play; preview = screenshot-only FIXTURE preview, nothing earned */
  unlockQueue: { def: UnlockDef; preview?: boolean }[]
  lastTable: { roundId: string; kind: string; rows: { id: string; name: string; colour: string; time: number; me?: boolean; position: number; gap: number }[] } | null
  load: () => Promise<void>
  save: (st: CareerState) => Promise<void>
  act: (f: (st: CareerState) => CareerState, o?: { ok?: string; celebrate?: Celebration; say?: string }) => boolean
  cars: () => CareerCar[]
  enter: (roundId: string) => Promise<boolean>
  startSession: (roundId: string, kind: SessionKind, stageIndex?: number, fixture?: boolean) => void
  endSession: (o?: { acPosition?: number | null; ac?: ParsedResult; damage?: careerEngine.Zones | null; fieldDamage?: careerEngine.FieldHit[] | null; completed?: string | null; telemetry?: AcTelemetryInfo; jumpStart?: string | null; stewardLog?: string | null }) => Promise<void>
  onLap: (e: LapEvent) => Promise<void>
  ingest: (l: CareerLap, meta: { track: string; trackKey?: string; demo?: boolean; kind?: string }) => Promise<void>
  claim: (progress: Progress, ch: ChallengeState) => void
  relink: () => void
  dismiss: () => void
  setToast: (text: string, tone?: 'ok' | 'err' | 'info') => void
  /** v1.4.2 Launch in Assetto Corsa */
  acLaunch: { tagId: string; label: string; method?: 'cm' | 'direct'; roundId?: string; kind?: SessionKind; challengeId?: string; tryout?: boolean; bench?: boolean; freeroam?: { mapKey: string; carUid: string; timeMin: number; weather: string | null; traffic: FreeRoamOptions['traffic']; testDriveCar?: { id: string; name: string; price: number } | null; driveToTrackRound?: { id: string; trackName: string } | null }; at: string } | null
  /** v1.5.3 Free Roam: metres counted so far in the drive that is running now */
  freeRoamLive: number
  launchFreeRoam: (o: FreeRoamOptions & { driveToTrackRound?: { id: string; trackName: string } | null; rivalTargetSec?: number | null; rivalDistanceM?: number | null }) => Promise<{ ok: boolean; error?: string }>
  launchTestDrive: (car: CareerCar, mapKey?: string) => Promise<{ ok: boolean; error?: string }>
  /** v1.5.3 mark a layout as a free-roam map / a race route (null = back to automatic) */
  markLayout: (key: string, mark: 'free-roam' | 'race' | null) => void
  gridPlans: Record<string, GridPlan>
  swapTrack: (roundId: string, nextKey: string) => Promise<void>
  replaceCalendarTrack: (oldKey: string, nextKey: string) => Promise<void>
  unblockTrack: (key: string) => void
  blockTrack: (key: string) => void
  launchRound: (roundId: string, kind: SessionKind, stageIndex?: number) => Promise<void>
  launchChallenge: (id: string) => Promise<void>
  claimFreeRoamOrphan: () => Promise<void>
    onAcResult: (r: { tag: { kind: string; id: string; label: string; fixture?: boolean }; method: 'cm' | 'direct'; result: unknown; file: string | null; crash?: string | null; bench?: BenchResult | null; freeRoamMetres?: number; damage?: careerEngine.Zones | null; fieldDamage?: careerEngine.FieldHit[] | null; autoEnded?: string | null; finishLatch?: unknown; telemetry?: AcTelemetryInfo; jumpStart?: string | null; stewardLog?: string | null }) => Promise<void>
  /** v1.4.4 Hardcore: shared memory says the session restarted */
  onRestart: (r: { reasons: string[]; sim: string; track?: string; car?: string }) => Promise<void>
  appeal: () => void
  acceptDnf: () => void
  refreshChallenges: () => Promise<void>
  /** v1.4.4: rescan AC cars/tracks, diff with what the career saw, roll new tracks into the next season's pool,
   * swap only uninstalled/unsuitable future rounds, re-pick unsuitable rival challenge tracks */
  scanContent: (o?: { rescan?: boolean; reason?: string }) => Promise<careerEngine.ContentNotice | null>
  dismissContent: () => void
  /** v1.5.1 sponsor try-out + benchmark */
  launchTryout: (o?: { reassess?: boolean; bench?: boolean }) => Promise<void>
  cancelTryout: () => void
  finishTryout: () => Promise<void>
  bench: BenchResult | null
  loadBench: () => Promise<void>
  /** v1.5.1 save slots: replace the whole career state after a slot load / new career */
  replace: (st: CareerState) => Promise<void>
  /** v1.5.11 career calendar: advance in-game time (+1 day / +1 week / next major event / next race / to a date). Null when time couldn't move (toast says why). */
  simulateTime: (mode: SimMode, o?: { pauseOnMajor?: boolean }) => SimReport | null
}

const SESSION_WORD: Record<string, string> = { practice: 'Practice', qualifying: 'Qualifying', race: 'Race', stage: 'Rally stage' }
/** v1.5.34 the pre-session damage gate for launches outside this store (Clubman Cup in Liam's own car). True = go ahead. */
export async function guardDamagedLaunch(carUid: string | null | undefined, session: string): Promise<boolean> {
  const C = useCareer.getState()
  const st = C.st
  if (!carUid) return true
  const gate = await gateDamagedLaunch(st, carUid, carFor(st, carUid), askDamage, session)
  if (gate.state !== st) await C.save(gate.state)
  if (gate.message) C.setToast(gate.message, gate.proceed ? 'ok' : 'err')
  return gate.proceed
}
const carFor = (st: CareerState, uid: string) => { const o = st.cars.find((c) => c.uid === uid); return o ? allCareerCars(st.modList).find((c) => c.id === o.carId) ?? careerCarById(o.carId) : undefined }
const driverName = () => useApp.getState().profile.name || 'Driver'
/** v1.5.7: how the engineer addresses the player (Driver Profile name + pronunciation database / override). */
const engName = () => sayName(useApp.getState().profile.name, elevenSettings(useApp.getState().settings).pronunciations)
/** v1.5.3 Free Roam odometer for the drive in progress (AC's own speed on AC's own clock). */
let odo: OdoState = newOdo()
/** v1.5.4 damage seen on AC frames during the live career session (used when the session wasn't launched from Apex) */
const liveDamage = new careerEngine.DamageTracker()
/** v1.5.5 what the main process saw of AC's shared memory during a launched session */
export interface AcTelemetryInfo { frames: number; damageFrames: number; resets: number; sharedMemory: boolean }
/** Classification table from AC's own result (names matched to the season's rivals for colours). */
function acTable(season: Season, r: ParsedResult, race: boolean) {
  const rows = race && r.order.length ? r.order.map((o) => ({ name: o.name, position: o.position, index: r.drivers.find((d) => d.name === o.name)?.index ?? -1 })) : rankByBest(r).map((x) => ({ name: x.name, position: x.position, index: x.index }))
  const timeOf = (d: ParsedResult['drivers'][number] | undefined) => (race && d?.totalSec && d.totalSec > 0 ? d.totalSec : d?.bestSec ?? 0)
  const lead = timeOf(r.drivers.find((d) => d.index === rows[0]?.index))
  return rows.map((x) => {
    const d = r.drivers.find((y) => y.index === x.index)
    const rv = season.rivals.find((y) => y.name === x.name)
    const time = timeOf(d)
    return { id: x.index === 0 ? 'me' : rv?.id ?? `ac${x.index}`, name: x.name, colour: x.index === 0 ? '#ffffff' : rv?.colour ?? '#9aa3b5', time, me: x.index === 0, position: x.position, gap: time && lead ? +(time - lead).toFixed(3) : 0 }
  })
}
// v1.5.3: a Clubman sprint on a street / rally road is 1 lap of the full layout (eventFormat.ts)
const targetLaps = (season: Season, round: Round, kind: SessionKind) => { const ev = EVENT_TIERS[season.tier - 1]; return kind === 'practice' ? ev.practiceLaps : kind === 'qualifying' ? ev.qualiLaps : kind === 'race' ? raceLapsForRound(season, round, ev.raceLaps) : 1 }

export const useCareer = create<CareerUI>((set, get) => ({
  st: emptyCareer(),
  loaded: false,
  toast: null,
  celebration: null,
  unlockQueue: [],
  lastTable: null,
  acLaunch: null,
  freeRoamLive: 0,
  gridPlans: {},
  bench: null,
  setToast: (text, tone = 'info') => set({ toast: { text, tone } }),
  simulateTime: (mode, o) => {
    const out: { report: SimReport | null } = { report: null }
    if (!get().act((s) => { const r = simulateCalendar(s, mode, o); out.report = r.report; return r.state })) return null
    const rep = out.report
    if (rep) {
      set({ toast: { text: rep.message, tone: rep.reason === 'race' || rep.reason === 'email' || rep.reason === 'news' ? 'ok' : 'info' } })
      if (rep.reason === 'race' && rep.stoppedOn) speak(`Race day. ${rep.stoppedOn.title.replace(/·/g, ',')}.`, { priority: 'coach' })
      if (rep.reason === 'email') playSfxEvent('inbox.mail') // v1.5.36 paddock inbox ping
      if (rep.reason === 'email' && rep.stoppedOn) speak(`New email: ${rep.stoppedOn.title.replace(/·/g, ',')}.`, { priority: 'coach' })
    }
    return rep
  },
  dismiss: () => set({ celebration: null }),
  load: async () => {
    const raw = (await api.career.get()) as CareerState
    // v1.5.11: old saves get a career calendar (in-game date + the running season's emails / news) on load
    // v1.5.36: the storyline catches up quietly (earlier beats recorded, only the latest shown)
    const synced = syncAuction(settleNemesisBet(advanceStory(expireStaleInterviews(syncCalendar(raw)))))
    // unlocks already earned by an older save are recorded quietly (listed in the cabinet, not replayed)
    const { state: st, fresh } = applyUnlocks(synced)
    set({ st, loaded: true })
    if (synced !== raw && !fresh.length && st.started) await api.career.set(st)
    if (fresh.length) { await api.career.set(st); set({ toast: { text: `${fresh.length} trophies and unlockables recorded from your career so far. See the trophy cabinet.`, tone: 'ok' } }) }
  },
  save: async (st0) => {
    const prev = get().st
    const { state: st, fresh } = applyUnlocks(syncAuction(settleNemesisBet(advanceStory(expireStaleInterviews(syncCalendar(st0))))))
    set({ st })
    if (fresh.length) {
      const show = fresh.slice(0, 4)
      set((s) => ({ unlockQueue: [...s.unlockQueue, ...show.map((def) => ({ def }))] }))
      if (fresh.length > show.length) set({ toast: { text: `…and ${fresh.length - show.length} more unlocks in the trophy cabinet.`, tone: 'ok' } })
      speak(fresh.length === 1 ? `Unlocked: ${fresh[0].name.replace(/"/g, '')}.` : `${fresh.length} new unlocks, including ${fresh[0].name.replace(/"/g, '')}.`, { priority: 'coach' })
    }
    if (!st.active?.fixture) {
      await trackSave(api.career.set(st))
      // Persist to the active manual slot AND a rotating autosave so a settled race cannot be lost
      // by loading the slot instead of the autosave, or by a silent autosave failure.
      const why = autosaveReason(prev, st)
      if (why && get().loaded && useApp.getState().settings?.careerAutosave !== false) {
        try { await api.career.slots?.autosave(why) } catch (e) { console.warn('[apex] autosave failed', e) }
        try {
          const list = await api.career.slots?.list?.() as { ok?: boolean; value?: { activeKey?: string | null } } | undefined
          const key = list?.value?.activeKey ?? (list as { activeKey?: string | null })?.activeKey
          if (key && !String(key).startsWith('autosave')) await api.career.slots?.save(key)
        } catch (e) { console.warn('[apex] slot persist failed', e) }
      }
    }
  },
  replace: async (st0) => {
    // v1.5.38 audit: a loaded slot / new career catches its storyline up at once (it used to wait for the next save)
    const { state: st } = applyUnlocks(settleNemesisBet(advanceStory(expireStaleInterviews(syncCalendar(st0)))))
    set({ st, loaded: true, acLaunch: null, lastTable: null, celebration: null, unlockQueue: [] })
    await api.career.set(st)
  },
  cars: () => allCareerCars(get().st.modList),
  act: (f, o = {}) => {
    try {
      const next = f(get().st)
      get().save(next)
      if (o.celebrate) set({ celebration: o.celebrate })
      if (o.ok) set({ toast: { text: o.ok, tone: 'ok' } })
      if (o.say) speak(o.say, { priority: 'coach' })
      return true
    } catch (e) {
      set({ toast: { text: e instanceof CareerError ? e.message : `Something went wrong: ${(e as Error).message}`, tone: 'err' } })
      return false
    }
  },
  enter: async (roundId) => {
    const st = get().st
    const f = findRound(st, roundId)
    if (!f) return false
    const car = carFor(st, f.season.carUid)!
    const level = useApp.getState().profile.level
    // v1.5.11: entering a round early travels the career calendar to its race day (emails / news on the way arrive)
    const travel: { report: SimReport | null } = { report: null }
    if (!get().act((s) => { const a = advanceCalendarTo(s, f.round.date); travel.report = a.report; return enterRound(a.state, roundId, car, level) }, { ok: 'Entered — costs paid. Check the briefing.' })) return false
    if (travel.report?.days) set({ toast: { text: `Entered — costs paid. Travelled to race day: ${travel.report.days} day${travel.report.days > 1 ? 's' : ''}${travel.report.arrived.length ? `, ${travel.report.arrived.length} new inbox / feed item${travel.report.arrived.length > 1 ? 's' : ''}` : ''}.`, tone: 'ok' } })
    // pace reference: own baseline on this track+car, else a record-based estimate, else set by practice
    const app = useApp.getState()
    const round = findRound(get().st, roundId)!.round
    const candidates = app.sessions.filter((s) => !s.demo && s.lapCount > 0).slice(0, 80)
    const full: Session[] = []
    for (const s of candidates) { const x = app.sessionCache[s.id] ?? (await app.loadSession(s.id)); if (x) full.push(x) }
    const card = cardForSession({ sim: round.track.sim, track: round.track.folder, trackKey: round.track.key }, app.library.entries)
    const ref = referenceFor(round, car, full, card, get().st.links[car.id])
    if (ref) await get().save(mapRound(get().st, roundId, (r) => ({ ...r, reference: ref })))
    return true
  },
  startSession: (roundId, kind, stageIndex, fixture) => {
    const st = get().st
    const f = findRound(st, roundId)
    if (!f) return
    const active = { seasonId: f.season.id, roundId, kind, stageIndex, laps: [], startedAt: new Date().toISOString(), target: targetLaps(f.season, f.round, kind), fixture }
    get().save({ ...st, active })
    liveDamage.reset()
    const car = carFor(st, f.season.carUid)
    const label = kind === 'stage' ? stageLabel(stageIndex ?? 0) : kind === 'race' ? raceSessionLabel(eventFormatFor(f.season.series, f.round.track)) : kind[0].toUpperCase() + kind.slice(1)
    const settings = useApp.getState().settings
    const timed = kind === 'practice' ? sessionMinutes(settings?.careerPracticeMin, DEFAULT_PRACTICE_MIN) : kind === 'qualifying' ? sessionMinutes(settings?.careerQualifyingMin, DEFAULT_QUALIFYING_MIN) : null
    const length = timed != null ? `${timed} minutes` : `${active.target} lap${active.target > 1 ? 's' : ''}`
    speak(kind === 'stage' && st.staff.includes('codriver') ? `Stage ${(stageIndex ?? 0) + 1}. ${f.round.track.name}. Three, two, one, go.` : `${label} is live at ${f.round.track.name}. ${length} in the ${car?.name ?? 'car'}.`, { priority: 'coach' })
  },
  endSession: async (o = {}) => {
    const st = get().st
    const a = st.active
    if (!a) return
    const f = findRound(st, a.roundId)!
    const car = carFor(st, f.season.carUid)!
    // The End button used to ignore a clock that had already run out. The main-process
    // monitor is the source of that: if the session is already finished, this is not a DNF.
    const completed = o.completed ?? (await api.ac?.sessionState?.().then((s) => s.finishedReason).catch(() => null)) ?? null
    const counted = a.laps.filter((x) => x.timing !== 'unreliable').length
    const key = careerEngine.standingsKey(a.kind, a.stageIndex)
    const sessionWord = a.kind === 'stage' ? stageLabel(a.stageIndex ?? 0) : a.kind === 'race' ? raceSessionLabel(eventFormatFor(f.season.series, f.round.track)) : a.kind === 'practice' ? 'Practice' : 'Qualifying'
    const sessionLabel = `${careerEngine.WEEKEND_DAY_NAME[a.kind === 'qualifying' ? 'qualifying' : a.kind === 'practice' ? 'practice' : 'race']} · R${f.round.index} ${f.round.track.name} ${sessionWord}`
    // Practice, qualifying and race, finished or DNF: keep the crash. Reading the tracker here means an early return cannot drop it.
    const liveFrames = liveDamage.frames
    const dmg = careerEngine.mergeZones(o.damage ?? null, liveDamage.result())
    liveDamage.reset()
    const keepDamage = (s: CareerState) => careerEngine.recordSessionHits(s, { roundId: a.roundId, carUid: f.season.carUid, key, label: sessionLabel, player: dmg, field: o.fieldDamage, fixture: !!a.fixture })
    if (manualEndIsDnf(a.kind, { completed, laps: counted, target: a.target, hardcore: careerEngine.hardcoreRules(st), fixture: !!a.fixture, ac: !!o.ac }) && a.kind === 'race') {
      get().act((s) => careerEngine.settleDnf(keepDamage(s), a.roundId, 'quit', { detail: `Ended the race after ${a.laps.length} of ${a.target} laps (Hardcore)` }), { say: 'Race ended early. Under Hardcore rules that is a DNF.' })
      return
    }
    const res = summarise(a.kind, a.laps)
    const early = manualEndIsDnf(a.kind, { completed, laps: counted, target: a.target, hardcore: careerEngine.hardcoreRules(st), fixture: !!a.fixture, ac: !!o.ac }) && (a.kind === 'practice' || a.kind === 'qualifying')
    if (early) {
      const detail = 'Left before the session clock finished. The laps do not count.'
      const blank = { ...res, best: null, avg: null, position: undefined, dnf: { reason: 'quit' as const, detail } }
      const ref = f.round.reference?.lap ?? res.best ?? 90
      const sheet = careerEngine.standingsFromPaceTargets(f.season, f.round, ref, { ...res, laps: [], best: null }, { key, kind: a.kind, label: sessionLabel, playerName: driverName() })
      sheet.note = `DNF: ${detail} AI practice and qualifying times are simulated from the pace field.`
      let next: CareerState = keepDamage({ ...st, active: null })
      next = mapRound(next, a.roundId, (r) => ({
        ...careerEngine.withStandings(r, sheet),
        ...(a.kind === 'practice' ? { practice: blank } : {}),
        ...(a.kind === 'qualifying' ? { qualifying: blank, qualiForfeit: { at: new Date().toISOString(), reason: detail } } : {})
      }))
      set({ lastTable: { roundId: a.roundId, kind: `${a.kind} (DNF)`, rows: sheet.rows.map((row) => ({ id: row.rivalId ?? (row.me ? 'me' : row.name), name: row.name, colour: row.me ? '#fff' : '#8cf', time: row.best ?? Infinity, me: row.me, position: row.position, gap: row.gap ?? 0 })) }, toast: { text: `${a.kind === 'practice' ? 'Practice' : 'Qualifying'} ended early. That is a DNF${a.kind === 'qualifying' ? ' — you start the race from the back' : ''}. AI times were simulated.`, tone: 'err' } })
      speak(a.kind === 'qualifying' ? 'Qualifying ended early. DNF. You start from the back. The field times are simulated.' : 'Practice ended early. DNF. Those laps do not count. The field times are simulated.', { priority: 'coach', mood: 'urgent' })
      await get().save(next)
      return
    }
    let next: CareerState = keepDamage({ ...st, active: null })
    // v1.5.4: damage, standings and session pay for every completed session (damage.ts, standings.ts, payout.ts)
    // v1.5.5: main-process tracker (tray or not) and the renderer's own tracker, larger value per zone
    // v1.5.5: a launched session where no AC telemetry arrived can't record damage; say so instead of silently showing "no damage"
    if (o.telemetry && !a.fixture && o.telemetry.damageFrames === 0 && liveFrames === 0) {
      const why = !o.telemetry.sharedMemory ? 'Assetto Corsa shared memory could not be opened on this PC' : 'no Assetto Corsa telemetry frames reached Apex during the session'
      next = careerEngine.news(next, 'info', `Damage for ${sessionLabel} could not be recorded: ${why}. Laps and results still count from AC's result file.`)
      set({ toast: { text: `Car damage not recorded for this session: ${why}.`, tone: 'err' } })
    }
    // v1.5.43 engine wear from the laps driven (thermal load) and practice calibration of newly fitted parts (FIXTURE: unchanged)
    next = careerEngine.recordEngineRun(next, f.season.carUid, a.kind, a.laps, { fixture: !!a.fixture })
    const prevBest = [f.round.practice, f.round.qualifying, f.round.race, ...(f.round.stages ?? [])].filter((x) => x?.best).map((x) => x!.best!)
    const refBefore = f.round.reference?.lap ?? null
    let acView = o.ac
    const recordSession = (n: CareerState, position: number | null): CareerState => {
      const rd = findRound(n, a.roundId)
      if (!rd) return n
      const ref = rd.round.reference?.lap ?? referenceFromSession(res, 'practice')?.lap ?? null
      let s2 = n
      const acForSheet = acView?.ok && (a.kind === 'practice' || a.kind === 'qualifying') && ref ? withSimulatedAi(acView, rd.season, rd.round, ref, a.kind) : acView
      const stnd = acForSheet?.ok ? careerEngine.standingsFromAc(acForSheet, { key, kind: a.kind, label: sessionLabel, rivals: rd.season.rivals }) : ref ? careerEngine.standingsFromPaceTargets(rd.season, rd.round, ref, res, { key, kind: a.kind, label: sessionLabel, stageIndex: a.stageIndex, raceLaps: a.target, playerName: driverName() }) : null
      if (stnd) s2 = mapRound(s2, a.roundId, (r) => careerEngine.withStandings(r, stnd))
      const pos = position ?? (a.kind === 'stage' ? stnd?.rows.find((x) => x.me)?.position ?? null : null)
      const payout = careerEngine.sessionPayout({ kind: a.kind, laps: res.laps, ref: refBefore, position: pos, previousBest: prevBest.length ? Math.min(...prevBest) : null, damaged: !!dmg && careerEngine.hasDamage(dmg), finished: true })
      return careerEngine.paySession(s2, { key: `${a.roundId}:${key}`, roundId: a.roundId, kind: a.kind, label: sessionLabel, payout, fixture: !!a.fixture })
    }
    if (a.kind === 'practice') {
      next = mapRound(next, a.roundId, (r) => ({ ...r, practice: res, reference: r.reference ?? referenceFromSession(res, 'practice') ?? undefined }))
      if (!a.fixture && res.laps.length) next = claimTraining(next, [{ id: `practice-${a.roundId}`, xp: 30 + 5 * res.cleanRun, attr: 'fitness' }]).state
      if (res.laps.length) next = recordSession(next, null)
      const rdp = findRound(next, a.roundId)!
      const pb = careerEngine.practiceBreakdown(res, { ref: f.round.reference ?? null, standings: rdp.round.standings?.find((x) => x.key === key) ?? null, damage: dmg })
      const practiced = spokenLine('practice.end', { name: engName(), laps: res.laps.length, note: pb.speech })
      if (practiced) speakSequence(practiced.parts, 'coach')
      else speak(pb.speech, { priority: 'coach' })
    } else if (a.kind === 'qualifying') {
      next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: res, reference: r.reference ?? referenceFromSession(res, 'qualifying') ?? undefined }))
      const rd = findRound(next, a.roundId)!
      if (rd.round.qualiForfeit) {
        next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: { ...res, position: undefined } }))
        next = recordSession(next, null)
        const forfeited = spokenLine('quali.forfeit', { name: engName() })
        if (forfeited) speakSequence(forfeited.parts, 'coach')
        else speak('Qualifying time forfeited after the restart. You start from the back.', { priority: 'coach', mood: 'urgent' })
      } else {
      const refLap = rd.round.reference?.lap ?? res.best
      if (o.ac?.ok && refLap) {
        const filled = withSimulatedAi(o.ac, rd.season, rd.round, refLap, 'qualifying')
        const pos = rankByBest(filled).find((x) => x.index === 0)?.position ?? o.acPosition ?? null
        if (pos) {
          next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: { ...res, position: pos } }))
          next = recordSession(next, pos)
          set({ lastTable: { roundId: a.roundId, kind: 'qualifying (Assetto Corsa)', rows: acTable(rd.season, filled, false) } })
          const qualiAc = spokenLine('quali.end', { name: engName(), pos, where: 'ac' })
          if (qualiAc) speakSequence(qualiAc.parts, 'coach')
        }
      } else if (o.acPosition && o.ac) {
        next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: { ...res, position: o.acPosition! } }))
        next = recordSession(next, o.acPosition)
        set({ lastTable: { roundId: a.roundId, kind: 'qualifying (Assetto Corsa)', rows: acTable(rd.season, o.ac, false) } })
        const qualiAc = spokenLine('quali.end', { name: engName(), pos: o.acPosition, where: 'ac' })
        if (qualiAc) speakSequence(qualiAc.parts, 'coach')
      } else if (rd.round.reference && res.best) {
        const c = classify(rd.season, rd.round, rd.round.reference.lap, res, 'qualifying')
        next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: { ...res, position: c.position } }))
        next = recordSession(next, c.position)
        set({ lastTable: { roundId: a.roundId, kind: 'qualifying', rows: c.table } })
        const qualiTg = spokenLine('quali.end', { name: engName(), pos: c.position, where: 'targets' })
        if (qualiTg) speakSequence(qualiTg.parts, 'coach')
      }
      }
    } else {
      const rd0 = findRound(next, a.roundId)!
      let race = res
      let kind: 'race' | 'rally' = 'race'
      if (a.kind === 'stage') {
        const stages = [...(rd0.round.stages ?? [])]
        stages[a.stageIndex ?? 0] = res
        next = mapRound(next, a.roundId, (r) => ({ ...r, stages }))
        if (res.laps.length) next = recordSession(next, null)
        const total = EVENT_TIERS[rd0.season.tier - 1].stages
        if (stages.filter(Boolean).length < total) { await get().save(next); return }
        race = summarise('stage', stages.flatMap((s) => s.laps))
        kind = 'rally'
      } else next = mapRound(next, a.roundId, (r) => ({ ...r, race: o.jumpStart ? { ...res, jumpStart: o.jumpStart } : res }))
      let settledOk = false
      const rd = findRound(next, a.roundId)!
      const countedTimes = race.laps.filter((l) => l.valid && l.timing !== 'unreliable' && l.time > 0).map((l) => l.time)
      const ref = rd.round.reference?.lap ?? referenceFromSession(race, 'qualifying')?.lap ?? (o.completed && countedTimes.length ? Math.min(...countedTimes) : null)
      if (!ref) { set({ toast: { text: 'No valid laps — the round can’t be scored. Drive it again.', tone: 'err' } }); await get().save(next); return }
      const out = outcomeFromRace(rd.season, rd.round, ref, race, kind, kind === 'rally' ? stageTarget(ref, rd.round.stage ?? 'street') : undefined)
      // v1.4.2: a race launched in AC is classified by AC's own result (race_out.json); rally stages and
      // telemetry-only sessions keep the pace-target classification
      const acPos = kind === 'race' && o.acPosition ? o.acPosition : null
      if (kind === 'race' && acView?.ok && ref) {
        const mine = race.laps.filter((l) => l.time > 0)
        const player = acView.drivers.find((d) => d.index === 0)
        if (player && !(player.totalSec && player.totalSec > 0) && mine.length) {
          const valid = mine.filter((l) => l.valid)
          acView = { ...acView, drivers: acView.drivers.map((d) => d.index === 0 ? { ...d, lapsDone: mine.length, totalSec: mine.reduce((s, l) => s + l.time, 0), bestSec: valid.length ? Math.min(...valid.map((l) => l.time)) : d.bestSec } : d) }
        }
        const playerLaps = Math.max(1, mine.length, acView.playerLaps.length, acView.drivers.find((d) => d.index === 0)?.lapsDone ?? 0)
        acView = careerEngine.estimateEmptyRaceTimes(acView, rd.season, rd.round, ref, playerLaps)
      }
      if (acPos && acView) {
        out.outcome = { ...out.outcome, position: acPos, basis: 'ac-result' }
        out.table = acTable(rd.season, acView, true)
        const tablePos = out.table.find((x) => x.me)?.position
        if (tablePos !== acPos) out.table = careerEngine.placePlayer(out.table, acPos)
        out.order = out.table.filter((x) => !x.me && rd.season.rivals.some((rv) => rv.id === x.id)).map((x) => ({ id: x.id, position: x.position }))
      } else if (acPos && !acView && o.completed) {
        // v1.5.33: no result file, but the live telemetry saw the finish and the position: the player keeps it,
        // the simulated field is arranged around them
        out.outcome = { ...out.outcome, position: acPos }
        out.table = careerEngine.placePlayer(out.table, acPos)
        out.order = out.table.filter((x) => !x.me && rd.season.rivals.some((rv) => rv.id === x.id)).map((x) => ({ id: x.id, position: x.position }))
      }
      try {
        next = settleRound(next, a.roundId, { ...out.outcome, fixture: a.fixture || out.outcome.fixture }, car, out.order)
        next = adaptAiAfterRound(next, a.roundId)
        next = updateRivalry(next, rd.season.series, out.outcome.position, out.table.filter((x) => !x.me).map((x) => ({ name: x.name, position: x.position })), !!(a.fixture || out.outcome.fixture))
        next = mapRound(next, a.roundId, (r) => ({ ...r, rivalResults: out.table.filter((x) => !x.me).map((x) => ({ id: x.id, quali: 0, race: x.time, position: x.position, points: careerEngine.pointsForPlace(x.position) })), ...(o.jumpStart && r.result ? { result: { ...r.result, jumpStart: o.jumpStart } } : {}) }))
        if (kind === 'race' && acView?.ok) {
          const events = careerEngine.parseStewardLog(o.stewardLog ?? '')
          const cuts = (acView.allLaps ?? []).map((l) => ({ car: l.car, lap: l.lap, cuts: l.cuts }))
          const offences = careerEngine.judgeRace(events, cuts)
          const idFor = (car: number) => {
            if (car === 0) return 'me'
            const name = acView?.drivers.find((d) => d.index === car)?.name
            return rd.season.rivals.find((rv) => rv.name === name)?.id ?? null
          }
          if (offences.length) {
            const parties = (acView?.drivers ?? []).map((d) => ({ car: d.index, name: d.index === 0 ? (engName() || d.name || 'You') : d.name, number: d.index === 0 ? (next.avatar?.number ?? null) : null }))
            next = careerEngine.applyStewards(next, a.roundId, offences, idFor, undefined, { playerName: engName() || 'You', playerNumber: next.avatar?.number ?? null, parties, session: acView?.session?.name || 'Race' })
          }
        }
        settledOk = true
      } catch (e) { set({ toast: { text: (e as Error).message, tone: 'err' } }) }
      // the race / sprint is a session of its own (stages were paid one by one above)
      if (settledOk && kind === 'race') next = recordSession(next, out.outcome.position)
      const pos = out.outcome.position
      set({ lastTable: { roundId: a.roundId, kind, rows: out.table }, celebration: { kind: pos <= 3 ? 'podium' : 'result', position: pos, roundId: a.roundId, title: pos <= 3 ? `P${pos} — podium!` : `P${pos}`, sub: `${rd.round.track.name} · ${acPos ? 'Assetto Corsa result' : 'vs pace targets'}${o.jumpStart ? ` · ${o.jumpStart}` : ''}${a.fixture ? ` · would pay ${fmtCr(findRound(next, a.roundId)!.round.result?.prize ?? 0)}` : ''}`, amount: a.fixture ? undefined : findRound(next, a.roundId)!.round.result?.prize, fixture: a.fixture } })
      if (o.jumpStart) speak('Jump start. Held in the pits.', { priority: 'coach' })
      const raced = spokenLine('race.end', { name: engName(), pos, where: acPos ? 'ac' : 'targets' })
      if (raced) speakSequence(raced.parts, 'coach')
    }
    await get().save(next)
  },
  onLap: async (e) => {
    const l = e.lap
    // v1.5.1: while the sponsor try-out is live, laps go to it (and only real AC laps in the try-out car at Magione count)
    const tr = get().st.tryout?.live
    if (tr) {
      const lap: CareerLap = { n: l.number, time: l.time, valid: l.valid, timing: l.timing ?? 'estimated', sessionId: e.sessionId, car: e.car, sim: e.sim }
      const ok = tryoutLapAccepted({ sim: e.sim, car: e.car, track: e.track, trackKey: e.trackKey, demo: e.demo, timing: lap.timing, kind: l.kind ?? 'timed' })
      if (!ok.ok) { set({ toast: { text: `Try-out lap ${l.number} not counted: ${ok.reason}`, tone: 'err' } }); return }
      await get().save(addTryoutLap(get().st, lap))
      const n = tryoutLapsDone(get().st)
      speak(n >= TRYOUT.laps ? 'Five laps done. Bring it in, let\'s see what the sponsors think.' : `Lap ${n} of ${TRYOUT.laps}.`, { priority: 'coach' })
      if (n >= TRYOUT.laps) await get().finishTryout()
      return
    }
    await get().ingest({ n: l.number, time: l.time, valid: l.valid, timing: l.timing ?? 'estimated', sessionId: e.sessionId, car: e.car, sim: e.sim }, { track: e.track, trackKey: e.trackKey, demo: e.demo, kind: l.kind ?? 'timed' })
  },
  ingest: async (lap, meta) => {
    const st = get().st
    const a = st.active
    if (!a) return
    const f = findRound(st, a.roundId)
    if (!f) return
    const car = carFor(st, f.season.carUid)!
    const ok = a.fixture ? { ok: true } : lapAccepted(f.round, car, st.links[car.id], { sim: lap.sim, car: lap.car, track: meta.track, trackKey: meta.trackKey, demo: meta.demo, timing: lap.timing, kind: meta.kind })
    if (!ok.ok) { set({ toast: { text: `Lap ${lap.n} not counted: ${'reason' in ok ? ok.reason : ''}`, tone: 'err' } }); return }
    const laps = [...a.laps, lap]
    await get().save({ ...st, active: { ...a, laps } })
    if (laps.filter((x) => x.timing !== 'unreliable').length >= a.target) await get().endSession()
  },
  claim: (progress, ch) => {
    const st = get().st
    if (!st.started) return
    const sources = [
      ...progress.completedLessons.map((id) => ({ id: `lesson-${id}`, xp: 40, attr: 'racecraft' as const })),
      ...[...new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId))].map((id) => ({ id: `drill-${id}`, xp: 60, attr: 'consistency' as const })),
      ...Object.keys(ch.passes).map((id) => { const c = ALL_CHALLENGES.find((x) => x.id === id); return { id: `ch-${id}`, xp: 100, attr: (c?.weather === 'wet' || c?.weather === 'changing' ? 'wet' : c?.endurance ? 'fitness' : 'pace') as 'wet' | 'fitness' | 'pace' } })
    ]
    let { state: next, gained } = claimTraining(st, sources)
    // challenge / programme-test credit bonuses: passes made since the career started, paid once
    for (const [id, p] of Object.entries(ch.passes)) {
      if (!st.startedAt || p.at < st.startedAt || next.ledger.some((e) => e.ref === `ch:${id}`)) continue
      const c = ALL_CHALLENGES.find((x) => x.id === id)
      if (!c) continue
      const amt = c.kind === 'gate' ? 600 : ({ rookie: 200, bronze: 300, silver: 450, gold: 650, pro: 900 } as Record<string, number>)[c.tier] ?? 200
      next = tx(next, amt, 'challenge', `${c.kind === 'gate' ? 'Programme test' : 'Challenge'} passed: ${c.title}`, `ch:${id}`)
      gained += 0
    }
    if (next !== st) get().save(next)
  },
  swapTrack: async (roundId: string, nextKey: string) => {
    const st = get().st
    const entries = useApp.getState().library.entries
    const pool = buildPool(entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks)
    const next = pool.find((t) => t.key === nextKey)
    if (!next) { set({ toast: { text: 'That track is not in your installed library.', tone: 'err' } }); return }
    get().act((s) => swapRoundTrack(s, roundId, next, 'Broken track replaced mid-season'), { ok: `Venue changed to ${next.name}. Practice and qualifying times from the old track were cleared.` })
  },
  replaceCalendarTrack: async (oldKey: string, nextKey: string) => {
    const st = get().st
    const entries = useApp.getState().library.entries
    const pool = buildPool(entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks)
    const fromCalendar = st.seasons.flatMap((s) => s.rounds.map((r) => r.track)).find((t) => t.key === nextKey)
    const next = pool.find((t) => t.key === nextKey) ?? (fromCalendar?.key === nextKey ? fromCalendar : undefined)
    if (!next) { set({ toast: { text: 'That track is not in your installed library.', tone: 'err' } }); return }
    const before = st.seasons.reduce((n, s) => n + s.rounds.filter((r) => r.status !== 'done' && r.track.key === oldKey).length, 0)
    get().act((s) => replaceTrackInCalendar(s, oldKey, next), {
      ok: before
        ? `${next.name} slotted into ${before} unfinished round${before === 1 ? '' : 's'}. Content Manager will launch that track.`
        : `${next.name} is on future calendars instead. It was not on an unfinished round.`
    })
  },
  unblockTrack: (key: string) => {
    get().act((s) => unblockTrack(s, key), { ok: 'Track is back on future calendars.' })
  },
  blockTrack: (key: string) => {
    const used = get().st.seasons.some((s) => s.rounds.some((r) => r.status !== 'done' && r.track.key === key))
    if (used) { set({ toast: { text: 'That track is still on an unfinished round. Pick a replacement so the season has a venue.', tone: 'err' } }); return }
    get().act((s) => blockTrack(s, key), { ok: 'Removed from future calendars.' })
  },
  launchRound: async (roundId, kind, stageIndex) => {
    let st = get().st
    const f = findRound(st, roundId)
    if (!f) return
    const own = st.cars.find((c) => c.uid === f.season.carUid)
    const car = carFor(st, f.season.carUid)
    if (!own || !car) return
    if (st.pendingCrash) { set({ toast: { text: 'Settle the crash prompt first: appeal it or accept the DNF.', tone: 'err' } }); return }
    // v1.5.34: a damaged car stops here (before AC launches) until the player picks Repair & Launch, Launch Damaged or Cancel
    const gate = await gateDamagedLaunch(st, own.uid, car, askDamage, `${f.round.track.name} — ${SESSION_WORD[kind] ?? kind}`)
    if (gate.state !== st) { await get().save(gate.state); st = gate.state }
    if (gate.message) set({ toast: { text: gate.message, tone: gate.proceed ? 'ok' : 'err' } })
    if (!gate.proceed) return
    const model = acModelFor(car, st.links[car.id], f.round.stage ?? own.stage)
    if (!model) { set({ toast: { text: `${car.name} has no Assetto Corsa version linked — link the installed mod in the garage first.`, tone: 'err' } }); return }
    const env = await acEnv(true)
    if (env.method === 'unavailable') { set({ toast: { text: env.notes.join(' '), tone: 'err' } }); return }
    const withRoster = ensureRoster(st, f.season.series, f.season.rivals.map((r) => r.name))
    if (withRoster !== st) { await get().save(withRoster); st = withRoster }
    const { pool, installed } = await poolWithSkins(st, f.season.series, [model], car.grade)
    // v1.5.5: the car's colour is pinned to one AC skin folder and reused on every launch
    const pin = pinSkinFor(st, own.uid, installed.find((c) => c.id === model.toLowerCase())?.skins ?? [])
    if (pin.changed) { await get().save(pin.st); st = pin.st }
    let built
    const twoReal = { enabled: twoRealEnabled(), status: await twoRealStatus({ folder: f.round.track.folder, layout: f.round.track.layout }) }
    const careerSettings = useApp.getState().settings
    try { built = specForRound(st, f.season, f.round, kind, { driverName: driverName(), installed, weathers: env.weathers, pool, model, skin: pin.skin, stageIndex, balance: balanceOptionsFrom(careerSettings?.careerBalance), twoReal, practiceMin: sessionMinutes(careerSettings?.careerPracticeMin, DEFAULT_PRACTICE_MIN), qualifyingMin: sessionMinutes(careerSettings?.careerQualifyingMin, DEFAULT_QUALIFYING_MIN) }) }
    catch (e) { set({ toast: { text: (e as Error).message, tone: 'err' } }); return }
    // v1.5.34: remember the conditions the race really runs in (the press asks about night / wet races only when they happened)
    if (kind === 'race' && built.spec.conditions) {
      const c = built.spec.conditions
      st = mapRound(st, roundId, (r) => ({ ...r, raceConditions: { weather: c.weather.kind, timeOfDay: c.timeOfDay, at: new Date().toISOString() } }))
      await get().save(st)
    }
    if (!st.active || st.active.roundId !== roundId || st.active.kind !== kind || st.active.stageIndex !== stageIndex) get().startSession(roundId, kind, stageIndex)
    set((s) => ({ gridPlans: { ...s.gridPlans, [roundId]: built.grid } }))
    const r = await api.ac.launch(built.spec)
    const botmateNote = r.botmate?.message ? ' ' + r.botmate.message : ''
    if (!r.ok) { set({ toast: { text: `Couldn't launch AC: ${r.error}. The session stays live — laps from telemetry still count.`, tone: 'err' } }); return }
    set({ st: (await api.career.get()) as CareerState })
    set({ acLaunch: { tagId: built.spec.tag.id, label: built.spec.tag.label, method: r.method, roundId, kind, at: new Date().toISOString() }, toast: { text: `Launching ${built.spec.tag.label} in Assetto Corsa ${r.method === 'cm' ? 'through Content Manager' : 'directly (race.ini, original backed up)'}${r.twoReal && built.twoReal?.settings ? ` with ${built.twoReal.settings.TRAFFIC_DENSITY} 2REAL traffic cars` : ''}.${botmateNote}`, tone: 'ok' } })
  },
  launchFreeRoam: async (o) => {
    let st = get().st
    const fail = (error: string) => { set({ toast: { text: error, tone: 'err' } }); return { ok: false, error } }
    if (!st.started) return fail('Start your career first.')
    {
      const gate = await gateDamagedLaunch(st, o.carUid, carFor(st, o.carUid), askDamage, 'a Free Roam drive')
      if (gate.state !== st) { await get().save(gate.state); st = gate.state }
      if (gate.message) set({ toast: { text: gate.message, tone: gate.proceed ? 'ok' : 'err' } })
      if (!gate.proceed) return { ok: false, error: gate.message ?? 'Launch cancelled.' }
    }
    const env = await acEnv(true)
    if (env.method === 'unavailable') return fail(env.notes.join(' '))
    const entries = useApp.getState().library.entries
    const map = entries.find((e) => e.key === o.mapKey)
    const twoReal = { enabled: twoRealEnabled() && useApp.getState().settings?.freeRoamTraffic !== false, status: await twoRealStatus({ folder: map?.folder, layout: map?.layout }) }
    const id = `freeroam-${Date.now().toString(36)}`
    const plan = planFreeRoam(st, entries, { ...o, driverName: driverName(), weathers: env.weathers, id, twoReal })
    if (!plan.ok || !plan.spec) return fail(plan.blocker?.text ?? 'Couldn’t plan this drive.')
    // v1.5.5: same pinned skin as every other launch
    if (plan.model) { const pin = pinSkinFor(st, o.carUid, await skinsFor(plan.model)); if (pin.changed) st = pin.st; plan.spec.car = { ...plan.spec.car, skin: pin.skin } }
    // remember the choices so the screen opens as it was left
    const fr = freeRoamOf(st)
    st = { ...st, freeRoam: { ...fr, last: { carUid: o.carUid, mapKey: o.mapKey, timeMin: o.timeMin, weather: o.weather, traffic: o.traffic, timeMult: o.timeMult } } }
    await get().save(st)
    const r = await api.ac.launch({ ...plan.spec, freeRoamKey: { mapKey: o.mapKey, carUid: o.carUid, rivalTargetSec: o.rivalTargetSec ?? null, rivalDistanceM: o.rivalDistanceM ?? null } })
    if (!r.ok) return fail(`Couldn’t launch AC: ${r.error}`)
    set({ st: (await api.career.get()) as CareerState })
    odo = newOdo()
    set({ freeRoamLive: 0, acLaunch: { tagId: id, label: plan.spec.tag.label, method: r.method, freeroam: { mapKey: o.mapKey, carUid: o.carUid, timeMin: o.timeMin, weather: o.weather, traffic: o.traffic, driveToTrackRound: o.driveToTrackRound ?? null }, at: new Date().toISOString() }, toast: { text: `Launching ${plan.carName} on ${plan.map!.name} in Assetto Corsa${r.method === 'cm' ? ' through Content Manager' : ''}${r.twoReal && plan.twoReal?.settings ? ` with ${plan.twoReal.settings.TRAFFIC_DENSITY} 2REAL traffic cars` : ''}.`, tone: 'ok' } })
    return { ok: true }
  },
  launchTestDrive: async (car, mapKey) => {
    const fail = (error: string) => { set({ toast: { text: error, tone: 'err' } }); return { ok: false, error } }
    const st = get().st
    if (!st.started) return fail('Start your career first.')
    const env = await acEnv(true)
    if (env.method === 'unavailable') return fail(env.notes.join(' '))
    const entries = useApp.getState().library.entries
    const maps = freeRoamMaps(entries, freeRoamOf(st).marks)
    const chosenKey = mapKey && maps.some((m) => m.key === mapKey) ? mapKey : maps[0]?.key ?? ''
    const map = entries.find((e) => e.key === chosenKey)
    const twoReal = { enabled: twoRealEnabled() && useApp.getState().settings?.freeRoamTraffic !== false, status: await twoRealStatus({ folder: map?.folder, layout: map?.layout }) }
    const id = `freeroam-td-${Date.now().toString(36)}`
    const plan = planTestDriveFreeRoam(st, entries, car, { mapKey: chosenKey, timeMin: 11 * 60, weather: null, traffic: 'light', timeMult: 1, driverName: driverName(), weathers: env.weathers, id, twoReal })
    if (!plan.ok || !plan.spec) return fail(plan.blocker?.text ?? 'Couldn’t launch test drive.')
    const r = await api.ac.launch({ ...plan.spec, freeRoamKey: { mapKey: plan.map!.key, carUid: `td:${car.id}` } })
    if (!r.ok) return fail(`Couldn’t launch AC: ${r.error}`)
    set({ st: (await api.career.get()) as CareerState })
    odo = newOdo()
    set({ freeRoamLive: 0, acLaunch: { tagId: id, label: plan.spec.tag.label, method: r.method, freeroam: { mapKey: plan.map!.key, carUid: `td:${car.id}`, timeMin: 11 * 60, weather: null, traffic: 'light', testDriveCar: { id: car.id, name: car.name, price: car.price } }, at: new Date().toISOString() }, toast: { text: `Launching Dealership test drive: ${car.name} on ${plan.map!.name}. Drive 3+ clean miles for a 7% discount!`, tone: 'ok' } })
    return { ok: true }
  },
  markLayout: (key, mark) => {
    const st = get().st
    const fr = freeRoamOf(st)
    const marks = { ...fr.marks }
    if (mark) marks[key] = mark; else delete marks[key]
    get().save({ ...st, freeRoam: { ...fr, marks } })
  },
  launchChallenge: async (id) => {
    let st = get().st
    const ch = st.challenges.find((c) => c.id === id)
    if (!ch) return
    if (ch.status !== 'accepted') { set({ toast: { text: 'Accept the challenge first.', tone: 'err' } }); return }
    const own = st.cars.find((c) => c.uid === ch.carUid)
    if (!own) { set({ toast: { text: 'You no longer own the car this challenge needs.', tone: 'err' } }); return }
    {
      const gate = await gateDamagedLaunch(st, own.uid, carFor(st, own.uid), askDamage, 'a rival challenge')
      if (gate.state !== st) { await get().save(gate.state); st = gate.state }
      if (gate.message) set({ toast: { text: gate.message, tone: gate.proceed ? 'ok' : 'err' } })
      if (!gate.proceed) return
    }
    const env = await acEnv(true)
    if (env.method === 'unavailable') { set({ toast: { text: env.notes.join(' '), tone: 'err' } }); return }
    const { pool, installed } = await poolWithSkins(st, ch.series, [ch.carModel, ch.rivalCar.model], carFor(st, ch.carUid)?.grade)
    const pin = pinSkinFor(st, own.uid, installed.find((c) => c.id === ch.carModel.toLowerCase())?.skins ?? [])
    if (pin.changed) { await get().save(pin.st); st = pin.st }
    let spec
    try { spec = specForChallenge(st, ch, { driverName: driverName(), installed, weathers: env.weathers, pool, balance: balanceOptionsFrom(useApp.getState().settings?.careerBalance), skin: pin.skin, heat: (ch.heats?.length ?? 0) + 1 }) }
    catch (e) { set({ toast: { text: (e as Error).message, tone: 'err' } }); return }
    const r = await api.ac.launch(spec)
    if (!r.ok) { set({ toast: { text: `Couldn't launch AC: ${r.error}`, tone: 'err' } }); return }
    set({ st: (await api.career.get()) as CareerState })
    set({ acLaunch: { tagId: spec.tag.id, label: spec.tag.label, method: r.method, challengeId: id, at: new Date().toISOString() }, toast: { text: `Launching ${spec.tag.label} in Assetto Corsa${r.method === 'cm' ? ' through Content Manager' : ''}.`, tone: 'ok' } })
  },
  claimFreeRoamOrphan: async () => {
    const cp = await api.ac?.claimFreeRoamOrphan?.().catch(() => null)
    if (!cp || !cp.mapKey || !cp.carUid) return
    const L = get().acLaunch
    if (L?.tagId === cp.tagId) set({ acLaunch: null }) // its result can no longer arrive
    if (useApp.getState().settings?.freeRoamMiles === false) return
    const done = recordFreeRoam(get().st, { metres: cp.metres, mapKey: cp.mapKey, carUid: cp.carUid })
    if (done.state === get().st) return
    await get().save(done.state)
    set({ toast: { text: `Recovered ${fmtMiles(cp.metres)} from your last Free Roam drive${done.awarded.length ? `. New trophy: ${done.awarded.map((a) => a.title).join(', ')}` : ''}.`, tone: 'ok' } })
  },
  onAcResult: async (msg) => {
    const L = get().acLaunch
    if (!L || L.tagId !== msg.tag.id) return
    set({ acLaunch: null })
    const res = msg.result as ParsedResult | null
    const st = get().st
    if (msg.bench) set({ bench: msg.bench })
    if (L.freeroam) {
      set({ freeRoamLive: 0 })
      // the main process counts the same AC frames (and keeps counting while the window is in the tray); use whichever saw more
      const metres = Math.max(odo.metres, Number(msg.freeRoamMetres) || 0); odo = newOdo()
      if (useApp.getState().settings?.freeRoamMiles === false) { set({ toast: { text: 'Free Roam drive finished. Miles aren’t being counted (Settings → Career → Free Roam).', tone: 'info' } }); return }
      const entries = useApp.getState().library.entries
      const mapInfo = freeRoamMaps(entries, freeRoamOf(get().st).marks).find((m) => m.key === L.freeroam!.mapKey) ?? null
      const dmg = (msg as { damage?: import('@shared/career').Zones }).damage
      const csp = ((msg as { freeRoamTelemetry?: FreeRoamCspTelemetry | null }).freeRoamTelemetry) ?? null
      const clean = !dmg || !hasDamage(dmg)
      const done = settleFreeRoamSession(get().st, { metres, mapKey: L.freeroam.mapKey, carUid: L.freeroam.carUid, timeMin: L.freeroam.timeMin, weather: L.freeroam.weather, traffic: L.freeroam.traffic, clean, testDriveCar: L.freeroam.testDriveCar ?? null, driveToTrackRound: L.freeroam.driveToTrackRound ?? null, csp, mapInfo, entries })
      if (done.state === get().st) { set({ toast: { text: 'Free Roam drive finished with under 100 m driven, so nothing was recorded.', tone: 'info' } }); return }
      await get().save(done.state)
      const bits: string[] = [`Free Roam: ${fmtMiles(Math.max(metres, csp?.metres ?? 0))} driven`]
      if (done.totalCreditsEarned > 0) bits.push(`+${fmtCr(done.totalCreditsEarned)}`)
      if (done.jobsCompleted.length) { bits.push(`${done.jobsCompleted.length} job done`); announceFreeRoamEvent('freeroam.job') }
      else if (done.rivalsBeaten.length) { bits.push(`Beat ${done.rivalsBeaten[0]!.rivalName}`); announceFreeRoamEvent('freeroam.rival') }
      else if (done.localHeroUnlocked) { bits.push(`Local Hero invite: ${done.localHeroUnlocked.trackName}`); announceFreeRoamEvent('freeroam.localhero') }
      else if (done.zonePbs.length) { bits.push(`${done.zonePbs.length} new PB`); announceFreeRoamEvent('freeroam.record') }
      else if (done.driveToTrackEarned) { bits.push(`Drive-to-Track bonus ready`); announceFreeRoamEvent('freeroam.drivetotrack') }
      else if (done.milestonesAwarded.length || done.carMilestones.length) { announceFreeRoamMilestone() }
      if (done.testDriveEarned) bits.push(`${done.testDriveEarned.pct}% discount unlocked for ${done.testDriveEarned.carName}`)
      set({ toast: { text: bits.join(' · ') + '.', tone: 'ok' } })
      return
    }
    if (L.bench) { set({ toast: { text: msg.bench ? 'Benchmark recorded. See the results on the try-out screen.' : 'AC closed but no benchmark was recorded.', tone: msg.bench ? 'ok' : 'err' } }); return }
    if (L.tryout) {
      const live = st.tryout?.live
      if (!live || live.id !== msg.tag.id) return
      // AC's own result (official timing) replaces the live laps when it has at least as many
      if (res && res.ok) {
        const acLaps = lapsFromAc(res, `ac-${msg.tag.id}`, !!msg.tag.fixture)
        if (acLaps.length >= live.laps.length) await get().save({ ...st, tryout: { ...st.tryout!, live: { ...live, laps: acLaps } } })
      } else {
        // v1.5.33: no result file, but the main process kept the laps it saw live (finish latch)
        const tl = careerEngine.parseLatch(msg.finishLatch, msg.tag.id)
        const tLaps = tl ? careerEngine.latchCareerLaps(tl, `latch-${msg.tag.id}`, live.laps[0]?.car ?? tl.car ?? '', !!msg.tag.fixture) : []
        if (tLaps.length > live.laps.length) await get().save({ ...st, tryout: { ...st.tryout!, live: { ...live, laps: tLaps } } })
      }
      await get().finishTryout()
      return
    }
    if (L.challengeId) {
      const ch = st.challenges.find((c) => c.id === L.challengeId)
      if (!ch) return
      const out = res ? challengeResult(ch, res) : null
      if (!out) { set({ toast: { text: `No matching Assetto Corsa result for the challenge${res?.reason ? ` (${res.reason})` : ''}. It stays accepted — launch it again.`, tone: 'err' } }); return }
      if (ch.format === 'bo3') {
        const heats = [...(ch.heats ?? []), out.won]
        const w = heats.filter(Boolean).length, l = heats.length - w
        if (w < 2 && l < 2) { await get().save({ ...st, challenges: st.challenges.map((c) => (c.id === ch.id ? { ...c, heats } : c)) }); set({ toast: { text: `Heat ${heats.length}: ${out.won ? 'won' : 'lost'} (${out.detail}). Launch heat ${heats.length + 1}.`, tone: 'info' } }); return }
        const s2 = { ...st, challenges: st.challenges.map((c) => (c.id === ch.id ? { ...c, heats } : c)) }
        get().act(() => settleChallenge(s2, ch.id, { won: w >= 2, fixture: !!msg.tag.fixture, detail: `Best of 3: ${w}–${l}` }), { ok: w >= 2 ? `Challenge won vs ${ch.rivalName}!` : `${ch.rivalName} takes the challenge.` })
        return
      }
      get().act((s) => settleChallenge(s, ch.id, { won: out.won, fixture: !!msg.tag.fixture, detail: out.detail }), { ok: out.won ? `Challenge won vs ${ch.rivalName}! ${out.detail}` : `${ch.rivalName} wins this one. ${out.detail}` })
      return
    }
    const a = st.active
    if (!a || a.roundId !== L.roundId) return
    // v1.4.4 Hardcore: AC closed with no result → "crash, not a restart?" prompt; a result that stops short of
    // the race distance → quit = DNF; a result with fewer laps than Apex saw live → restarted
    // v1.5.4: Apex itself closed AC because the session was finished and the player was back in the pits (sessionEnd.ts):
    // that is a completed session, never a Hardcore quit / crash / restart
    // v1.5.33: the finish latch written by the main process the moment the session finished (laps, position, times)
    const latch = careerEngine.parseLatch(msg.finishLatch, msg.tag.id)
    const completed = msg.autoEnded ?? latch?.reason ?? blindCompleted(a.kind, res && res.ok ? res : null, msg.telemetry) ?? null
    if (completed) set({ toast: { text: `Session over (${completed}). Assetto Corsa closed and the result is being settled.`, tone: 'ok' } })
    if (careerEngine.hardcoreRules(st) && a.kind !== 'practice' && !a.fixture && !completed) {
      const chk = careerEngine.resultChecks(res, { kind: a.kind, liveLaps: a.laps.length })
      const stampCrash = (s: CareerState) => {
        const rd = findRound(s, a.roundId)
        if (!rd) return s
        const label = `R${rd.round.index} ${rd.round.track.name} ${a.kind}`
        return careerEngine.recordSessionHits(s, { roundId: a.roundId, carUid: rd.season.carUid, key: careerEngine.standingsKey(a.kind, a.stageIndex), label, player: msg.damage ?? null, field: msg.fieldDamage, fixture: !!msg.tag.fixture })
      }
      if (!res || !res.ok) {
        if (!res) { await get().save({ ...stampCrash(st), pendingCrash: { roundId: a.roundId, kind: a.kind, at: new Date().toISOString(), crashHint: msg.crash ?? null } }); speak('Assetto Corsa closed before the session finished.', { priority: 'coach', mood: 'urgent' }); return }
      } else if (chk.restarted) { await get().onRestart({ reasons: [chk.detail], sim: 'ac' }); return }
      else if (chk.quit && (a.kind === 'race' || a.kind === 'stage')) {
        const rd = findRound(st, a.roundId)!
        get().act((s) => careerEngine.settleDnf(stampCrash(s), a.roundId, 'quit', { detail: `Quit before the finish: ${chk.detail} (Hardcore)`, acOrder: acTable(rd.season, res, true).filter((x) => !x.me && rd.season.rivals.some((rv) => rv.id === x.id)).map((x) => ({ id: x.id, position: x.position })) }), { say: 'Retired. Under Hardcore rules quitting is a DNF.' })
        return
      }
    }
    const latchLaps = latch ? careerEngine.latchCareerLaps(latch, `latch-${msg.tag.id}`, a.laps[0]?.car ?? latch.car ?? '', !!a.fixture) : []
    if (!res || !res.ok) {
      set({ toast: { text: latch ? `No matching race_out.json${res?.reason ? ` (${res.reason})` : ''}. The race finished (${latch.reason}), so it is settled from the live telemetry record.` : `No matching race_out.json${res?.reason ? ` (${res.reason})` : ''} — settling from telemetry laps instead.`, tone: 'info' } })
      // the live laps never reached the window (telemetry dropped, or the tray lost them): use the latch's lap list
      if (latchLaps.length > a.laps.length) await get().save({ ...get().st, active: { ...a, laps: latchLaps } })
      const hasLaps = a.laps.length || latchLaps.length
      if (hasLaps || a.kind === 'practice' || a.kind === 'qualifying') await get().endSession({ acPosition: a.kind === 'race' ? latch?.position ?? null : null, damage: msg.damage ?? null, fieldDamage: msg.fieldDamage ?? null, completed, telemetry: msg.telemetry, jumpStart: msg.jumpStart ?? null, stewardLog: msg.stewardLog ?? null })
      return
    }
    const fromFile = lapsFromAc(res, `ac-${msg.tag.id}-${Date.now()}`, a.fixture)
    // an empty or partial lap list in race_out.json: the latch's live laps fill in (AC's order and position still win)
    const laps = lapsToKeep(fromFile.length >= latchLaps.length ? fromFile : latchLaps, a.laps)
    if (fromFile.length > 0 || latchLaps.length > a.laps.length) await get().save({ ...st, active: { ...a, laps } })
    const filePos = roundPositionFromAc(a.kind, res)
    const acPosition = filePos ?? (a.kind === 'race' ? latch?.position ?? null : null)
    await get().endSession({ acPosition, ac: res, damage: msg.damage ?? null, fieldDamage: msg.fieldDamage ?? null, completed, telemetry: msg.telemetry, jumpStart: msg.jumpStart ?? null, stewardLog: msg.stewardLog ?? null })
    await get().refreshChallenges()
  },
  refreshChallenges: async () => {
    let st = get().st
    if (!st.started) return
    const now = new Date()
    let next = expireChallenges(st, now)
    const env = await acEnv().catch(() => null)
    const app = useApp.getState()
    if (env && env.weathers.length && app.library.entries.length) {
      const tracks = buildPool(app.library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks).filter((t) => t.sim === 'ac' && installedState(t, app.library.entries) === 'installed')
      const installed = installedAcCars()
      const cur = st.seasons.find((s) => !s.done)
      next = generateChallenges(next, {
        now, tracks, installedCars: installed, weathers: env.weathers,
        acModelFor: (uid) => { const o = next.cars.find((c) => c.uid === uid); const c = carFor(next, uid); return o && c ? acModelFor(c, next.links[c.id], o.stage) ?? undefined : undefined },
        seriesFor: (uid) => carFor(next, uid)?.series,
        freeRoamOnly: (uid) => !!freeRoamOnlyReason(next, carFor(next, uid)),
        classPool: (series, uid) => classPool(series, allCareerCars(next.modList), next.links, installed, uid ? carFor(next, uid)?.grade : undefined),
        suggested: careerAiLevel(st, cur?.tier ?? 1, (st.cars.find((c) => c.uid === cur?.carUid)?.stage) ?? 'street', cur?.region)
      })
    }
    if (next !== st) { await get().save(next); const fresh = next.challenges.filter((c) => !st.challenges.some((x) => x.id === c.id)); if (fresh.length) { set({ toast: { text: `New challenge from ${fresh[0].rivalName}: “${fresh[0].message}”`, tone: 'info' } }); speak(`${fresh[0].rivalName} has sent you a challenge.`, { priority: 'coach' }) } }
    st = next
  },
  onRestart: async (r) => {
    const st = get().st
    const a = st.active
    const L = get().acLaunch
    // rival challenge (single attempt under Hardcore)
    if (!a && L?.challengeId && careerEngine.hardcoreRules(st)) {
      const ch = st.challenges.find((c) => c.id === L.challengeId)
      if (ch && ch.status === 'accepted' && (!r.track || r.track.toLowerCase().startsWith(ch.track.folder.toLowerCase()))) {
        set({ acLaunch: null })
        get().act((s) => careerEngine.settleChallenge(s, ch.id, { won: false, detail: `Restarted — a challenge is a single attempt under Hardcore (${r.reasons.join('; ')})` }), { say: 'Restart detected. Hardcore: the challenge attempt is over.' })
      }
      return
    }
    if (!a || a.fixture) return
    const f = findRound(st, a.roundId)
    if (!f) return
    // only the session this round launched (same track) counts
    if (r.track && f.round.track.folder && !r.track.toLowerCase().startsWith(f.round.track.folder.toLowerCase())) return
    const rule = careerEngine.restartRule(st, a.kind)
    const why = r.reasons.join('; ')
    if (rule.action === 'allowed') return
    if (rule.action === 'dnf') {
      get().act((s) => careerEngine.settleDnf(s, a.roundId, 'restart', { detail: `Restarted the ${a.kind === 'stage' ? 'stage' : 'race'} (${why})` }), { say: 'Restart detected. Hardcore rules: that is a DNF.' })
      set({ toast: { text: `${rule.message} Detected: ${why}.`, tone: 'err' } })
    } else if (rule.action === 'quali-forfeit') {
      get().act((s) => careerEngine.forfeitQualifying(s, a.roundId), { say: 'Qualifying restarted. Time forfeited, you start from the back.' })
      set({ toast: { text: `${rule.message} Detected: ${why}.`, tone: 'err' } })
    } else {
      // Hardcore off: allowed, badged, laps of the abandoned attempt dropped
      get().act((s) => { const n = careerEngine.recordRestart(s, a.roundId, a.kind); return { ...n, active: n.active ? { ...n.active, laps: [] } : n.active } })
      set({ toast: { text: rule.message, tone: 'info' } })
    }
  },
  appeal: () => { const p = get().st.pendingCrash; if (p) get().act((s) => careerEngine.appealCrash(s, p.roundId), { ok: 'Appeal accepted: re-run the session, no DNF.' }) },
  acceptDnf: () => { if (get().st.pendingCrash) get().act((s) => careerEngine.acceptCrashDnf(s), { ok: 'Recorded as a DNF.' }) },
  scanContent: async (o = {}) => {
    const app = useApp.getState()
    if (o.rescan !== false) { await Promise.all([app.refreshLibrary(true).catch(() => {}), app.refreshCars(true).catch(() => {})]) }
    const lib = useApp.getState().library.entries
    const carLib = useApp.getState().carLibrary.cars
    if (!get().loaded) return null
    get().relink()
    const st = get().st
    const scannedSims = new Set(lib.filter((e) => e.source === 'scanned' || e.source === 'mod').map((e) => e.sim as string))
    if (!scannedSims.has('ac')) return null // AC wasn't found/scanned: don't treat everything as uninstalled
    const pool = careerEngine.buildPool(lib, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks)
    const acTracks = pool.filter((t) => t.sim === 'ac' && installedState(t, lib) === 'installed')
    const installedTrackKeys = new Set(acTracks.map((t) => t.key))
    const cars = carLib.filter((c) => c.sim === 'ac' && c.source === 'scanned').map((c) => ({ id: c.id, name: c.name }))
    const cur = st.seasons.find((x) => !x.done)
    const curCar = cur ? carFor(st, cur.carUid) : undefined
    const curOwn = cur ? st.cars.find((c) => c.uid === cur.carUid) : undefined
    const model = curCar && curOwn ? acModelFor(curCar, st.links[curCar.id], curOwn.stage) : null
    const carIds = new Set(carLib.filter((c) => c.sim === 'ac').map((c) => c.id.toLowerCase()))
    const seasonCarMissing = cur && curCar && model && carLib.some((c) => c.sim === 'ac' && c.source === 'scanned') && !carIds.has(model.toLowerCase()) ? `${curCar.name} (${model})` : null
    const res = careerEngine.applyContentScan(st, { cars, tracks: acTracks, installedTrackKeys, pool, scannedSims, seasonCarMissing })
    const rp = careerEngine.repickUnsuitableChallenges(res.state, acTracks)
    let next = rp.state
    for (const ch of rp.changed) next = careerEngine.news(next, 'info', ch.to ? `Rival challenge moved from ${ch.from} to ${ch.to}: ${ch.reason}` : `Rival challenge at ${ch.from} voided: ${ch.reason}`)
    for (const sw of res.notice?.swaps ?? []) next = careerEngine.news(next, 'season', sw.to ? `Season ${sw.seasonNo} round ${sw.round} moved from ${sw.from} to ${sw.to}: ${sw.reason}` : `Season ${sw.seasonNo} round ${sw.round} at ${sw.from} has no installed replacement: ${sw.reason}`)
    if (JSON.stringify(next) !== JSON.stringify(st)) await get().save(next)
    if (res.notice) set({ toast: { text: `New content detected${o.reason ? ` (${o.reason})` : ''}: ${[res.notice.newCars.length && `${res.notice.newCars.length} car${res.notice.newCars.length > 1 ? 's' : ''}`, res.notice.newTracks.length && `${res.notice.newTracks.length} track${res.notice.newTracks.length > 1 ? 's' : ''}`, res.notice.swaps.length && `${res.notice.swaps.length} round${res.notice.swaps.length > 1 ? 's' : ''} moved`].filter(Boolean).join(', ') || 'changes'}.`, tone: 'info' } })
    return res.notice
  },
  launchTryout: async (o = {}) => {
    let st = get().st
    if (!st.started) return
    if (st.pendingCrash) { set({ toast: { text: 'Settle the crash prompt first.', tone: 'err' } }); return }
    const env = await acEnv(true)
    if (env.method === 'unavailable') { set({ toast: { text: env.notes.join(' '), tone: 'err' } }); return }
    const installed = installedAcCars()
    const car = installed.find((c) => c.id.toLowerCase() === TRYOUT.model)
    if (useApp.getState().carLibrary.cars.some((c) => c.sim === 'ac') && !car) { set({ toast: { text: `${TRYOUT.carName} (${TRYOUT.model}) isn't in your AC cars folder. It ships with the base game: verify AC's files in Steam, then rescan.`, tone: 'err' } }); return }
    const skins = api.career?.skins ? (await api.career.skins(TRYOUT.model).catch(() => [])).map((x) => x.id) : []
    const id = `${o.bench ? 'bench' : 'tryout'}-${Date.now().toString(36)}`
    let spec
    try { spec = specForTryout({ id, driverName: driverName(), weathers: env.weathers, skin: skins[0] ?? null, bench: o.bench }) }
    catch (e) { set({ toast: { text: (e as Error).message, tone: 'err' } }); return }
    if (!o.bench) { st = startTryout(st, { id, reassess: o.reassess }); await get().save(st) }
    const r = await api.ac.launch(spec)
    if (!r.ok) { if (!o.bench) await get().save(cancelTryout(get().st)); set({ toast: { text: `Couldn't launch AC: ${r.error}`, tone: 'err' } }); return }
    set({ acLaunch: { tagId: id, label: spec.tag.label, method: r.method, tryout: !o.bench, bench: !!o.bench, at: new Date().toISOString() }, toast: { text: `Launching the ${o.bench ? 'benchmark run' : 'try-out'} in Assetto Corsa${r.method === 'cm' ? ' through Content Manager' : ''}: ${TRYOUT.carName} at ${TRYOUT.track.name}${o.bench ? '' : `, ${TRYOUT.laps} laps`}.`, tone: 'ok' } })
    speak(o.bench ? `Benchmark run. ${TRYOUT.laps} laps at ${TRYOUT.track.name}. Assetto Corsa ends the session when they’re done.` : `Try-out time. ${TRYOUT.laps} laps of ${TRYOUT.track.name} in the Giulietta. The race ends when those laps are done. Clean and consistent beats one hero lap.`, { priority: 'coach' })
  },
  cancelTryout: () => { const st = get().st; if (st.tryout?.live) { get().save(cancelTryout(st)); set({ acLaunch: null }) } },
  finishTryout: async () => {
    const st = get().st
    if (!st.tryout?.live) return
    const r = completeTryout(st, st.tryout.live.laps)
    await get().save(r.state)
    if (get().acLaunch?.tryout) set({ acLaunch: null })
    set({ toast: { text: r.message, tone: r.ok ? 'ok' : 'err' } })
    const res = r.state.tryout?.result
    if (r.ok && res && res.sponsorId && !res.fixture) { const sp = careerEngine.SPONSORS.find((x) => x.id === res.sponsorId); set({ celebration: { kind: 'sponsor', title: `${sp?.name ?? 'Sponsor'} signed`, sub: `Try-out: AI level ${res.level}`, amount: res.bonus || undefined, colour: sp?.colour } }) }
    speak(r.ok ? `Try-out complete. AI level ${res?.level}.` : r.message, { priority: 'coach' })
  },
  loadBench: async () => { const b = await api.bench?.latest?.().catch(() => null); if (b?.latest) set({ bench: b.latest as BenchResult }) },
  dismissContent: () => { const st = get().st; if (st.contentNotice) get().save({ ...st, contentNotice: { ...st.contentNotice, seen: true } }) },
  relink: () => {
    const st = get().st
    const links = autoLinks(allCareerCars(st.modList), useApp.getState().carLibrary.cars, st.links)
    if (JSON.stringify(links) !== JSON.stringify(st.links)) {
      const added = Object.keys(links).filter((k) => !st.links[k])
      get().save({ ...st, links })
      if (added.length) set({ toast: { text: `Auto-linked ${added.length} installed mod car${added.length > 1 ? 's' : ''} to career cars.`, tone: 'ok' } })
    }
  }
}))

// v1.5.2: saves in flight, so the tray hand-off can wait for them before the renderer is destroyed
const pendingSaves = new Set<Promise<unknown>>()
function trackSave<T>(p: Promise<T>): Promise<T> { pendingSaves.add(p); const done = () => { pendingSaves.delete(p) }; p.then(done, done); return p }
export async function flushCareerSaves() { while (pendingSaves.size) await Promise.allSettled([...pendingSaves]) }

export function installCareer() {
  const off = api.telemetry.onLap((e) => { useCareer.getState().onLap(e as LapEvent) })
  const offAc = api.ac?.onResult?.((r) => { useCareer.getState().onAcResult(r) })
  const offRestart = api.telemetry.onRestart?.((r) => { useCareer.getState().onRestart(r as { reasons: string[]; sim: string }).catch(() => {}) })
  // v1.4.4: main rescans at start-up and when content/cars or content/tracks change → diff and notify
  const offContent = api.content?.onChanged?.((p) => { if (!api.screenshotMode) useCareer.getState().scanContent({ rescan: false, reason: (p as { reason?: string })?.reason }).catch(() => {}) })
  useCareer.getState().load().then(async () => {
    useCareer.getState().relink()
    useCareer.getState().loadBench().catch(() => {})
    const p = useCareer.getState().st.driverPhoto
    if (p) await api.career?.allowDriverPhoto?.(p)
    if (!api.screenshotMode) setTimeout(() => { useCareer.getState().refreshChallenges().catch(() => {}) }, 4000)
    // v1.5.33: miles from a Free Roam drive cut short by a tray quit or a crash (checkpointed every 30 s by the main process)
    if (!api.screenshotMode) await useCareer.getState().claimFreeRoamOrphan().catch(() => {})
  })
  // v1.5.3 Free Roam miles: only while a Free Roam drive launched from Apex is running, only AC frames
  let liveAt = 0
  const offFrames = useApp.subscribe((s, prev) => {
    if (s.frame === prev.frame || !s.frame) return
    const L = useCareer.getState().acLaunch
    if (!L?.freeroam || s.frame.sim !== 'ac' || s.settings?.freeRoamMiles === false) return
    odo = stepOdo(odo, s.frame)
    const now = Date.now()
    if (now - liveAt > 1000) { liveAt = now; useCareer.setState({ freeRoamLive: Math.round(odo.metres) }) }
  })
  // v1.5.4: damage on the live career session's AC frames (manual sessions; launched sessions also get it from the main process)
  const offDamage = useApp.subscribe((s, prev) => {
    if (s.frame === prev.frame || !s.frame || s.frame.sim !== 'ac' || !s.frame.carDamage) return
    const a = useCareer.getState().st.active
    if (!a) return
    liveDamage.push(s.frame.carDamage)
  })
  let last = ''
  const unsub = useApp.subscribe((s) => { const k = `${s.carLibrary.cars.length}`; if (k !== last && useCareer.getState().loaded) { last = k; useCareer.getState().relink() } })
  if (api.screenshotMode) {
    const w = window as unknown as Record<string, unknown>
    w.__apexCareer = useCareer; w.__apexCareerEngine = careerEngine; w.__apexApp = useApp
    import('./slots').then((m) => { w.__apexSlots = m.useSlots }).catch(() => {})
    // screenshot-only: play an unlock animation as a labelled FIXTURE preview without granting anything
    w.__apexUnlockPreview = (id: string) => { const def = unlockById(id); if (def) useCareer.setState((s) => ({ unlockQueue: [...s.unlockQueue, { def, preview: true }] })) }
  }
  return () => { off?.(); offAc?.(); offContent?.(); offRestart?.(); offFrames(); offDamage(); unsub() }
}
export { fmtCr }
