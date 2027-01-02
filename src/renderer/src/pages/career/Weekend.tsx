import { AnimatePresence, motion } from 'framer-motion'
import { BriefingExtras } from '../../components/career/BriefingExtras'
import { BriefingBoard } from '../../components/career/BriefingBoard'
import { AiDifficultyChart } from '../../components/career/AiDifficultyChart'
import { Skull } from 'lucide-react'
import { HARDCORE_BANNER, hardcoreRules, roundBadges, CIRCUIT_ONLY_LABEL, restrictionFor, CSP_DAMAGE_NOTE, buildPool, SERIES_GROUP, isCompleteCircuit, isRallySeries, driveToTrackBonusForRound } from '@shared/career'
import { isRetiredTrack } from '@shared/tracklib/retired'
import { Car, Flag, Gamepad2, Headphones, Play, Rocket, Square, Timer, Users, Volume2 } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { BAND_LABEL, ENGINEER, EVENT_TIERS, NO_TWO_REAL, SERIES, TWO_REAL, twoRealPlanFor, acModelFor, briefing, briefingBoard, buildGrid, classify, debrief, ensureRoster, findRound, fmtCr, careerAiLevel, fitToPitboxes, balanceForSeries, juniorRoundModel, stageNoteFor, stageSpecFor, sessionMinutes, fieldSetupFor, DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, EVENT_FORMAT_LABEL, eventFormatFor, raceSessionLabel, stageLabel, type GridPlan, type SessionKind } from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { DriverPhoto } from '../../components/career/photos'
import { HowLaunching } from '../../components/career/launch'
import { poolWithSkins, twoRealEnabled, twoRealStatus } from '../../lib/acCareer'
import { FixtureBadge } from '../../components/career/parts'
import { StepGuide } from '../../components/career/guide'
import { CarPhoto, TrackPhoto } from '../../components/career/media'
import { GridBalancePanel } from '../../components/career/GridBalancePanel'
import { RaceIntro } from '../../components/career/fx'
import { PracticeBreakdownPanel, StandingsPanel } from '../../components/career/sessionPanels'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { speak, speakSequence } from '../../lib/voice'
import { spokenLine } from '@shared/voice/dialogue'
import { stageSetup, useCtx } from './ctx'
import { roundConditions } from '@shared/career'
import { ConditionsCard } from '../../components/career/conditions'
import { BotMatePanel } from '../../components/career/BotMatePanel'
import { EnduranceReportsPanel } from '../../components/career/EnduranceReportsPanel'
import { WeekendUpgradeStrip } from '../../components/career/UpgradeSystem'
import { PHILOSOPHY_SHORT } from '@shared/career'
import { acEnv } from '../../lib/acCareer'

const fmtLap = (t: number | null | undefined) => (t == null ? '—' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`)

export function Weekend() {
  const { st, cars, startSession, endSession, lastTable, enter, launchRound, acLaunch, gridPlans } = useCareer()
  const { sel, go } = useCtx()
  const carLib = useApp((s) => s.carLibrary)
  const profile = useApp((s) => s.profile)
  const library = useApp((s) => s.library)
  const settings = useApp((s) => s.settings)
  const season = st.seasons.find((s) => !s.done) ?? st.seasons[st.seasons.length - 1]
  const round = (sel && findRound(st, sel)?.round) || season?.rounds.find((r) => r.status === 'entered') || season?.rounds.find((r) => r.status !== 'done') || season?.rounds[season.rounds.length - 1]
  const f = round ? findRound(st, round.id) : null
  const catalog = cars()
  const own = f ? st.cars.find((c) => c.uid === f.season.carUid) : undefined
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  const [intro, setIntro] = useState<null | { then?: () => void; title: string; sub: string }>(null)
  useEffect(() => {
    // first visit to an entered round plays the weekend intro once
    if (!round || round.status !== 'entered' || round.practice || round.stages?.length) return
    const k = `apex-intro-${round.id}`
    if (sessionStorage.getItem(k)) return
    sessionStorage.setItem(k, '1')
    setIntro({ title: round.track.name, sub: `Round ${round.index} · race weekend` })
  }, [round?.id, round?.status])
  // briefing grid preview: same class only, rated rivals (what Launch in AC will send)
  const [gridPrev, setGridPrev] = useState<GridPlan | null>(null)
  useEffect(() => {
    if (!f || !own || !def) return
    let live = true
    const model = acModelFor(def, st.links[def.id], f.round.stage ?? own.stage)
    if (!model) { setGridPrev(null); return }
    const rs = ensureRoster(st, f.season.series, f.season.rivals.map((r) => r.name))
    poolWithSkins(rs, f.season.series, [model], def?.grade).then(({ pool, installed }) => {
      if (!live) return
      const sorted = [...f.season.rivals].sort((a, b) => (a.teamId === f.season.playerTeam ? -1 : 0) - (b.teamId === f.season.playerTeam ? -1 : 0) || (Number(a.teamId?.slice(2)) || 0) - (Number(b.teamId?.slice(2)) || 0))
      const paired = sorted.map((r) => ({ p: rs.rivalRoster.find((p) => p.series === f.season.series && p.name === r.name)!, teamId: r.teamId })).filter((x) => !!x.p)
      const rivals = paired.map((x) => x.p)
      const junior = f.season.series === 'f2' || f.season.series === 'f3' || f.season.series === 'transit'
      const gridModel = junior ? juniorRoundModel(f.season.series, Math.max(0, (f.round.index ?? 1) - 1), model, installed.map((c) => c.id)) : model
      const mate = f.season.playerTeam ? f.season.rivals.find((r) => r.teamId === f.season.playerTeam) : undefined
      const teammateStance = mate ? (f.season.points >= mate.points ? 'lead' as const : 'chase' as const) : undefined
      const suggested = careerAiLevel(st, f.season.tier, f.round.stage ?? own.stage, f.season.region)
      setGridPrev(buildGrid({ series: f.season.series, playerModel: gridModel, playerSkin: own.activeSkin, pool: junior ? [gridModel] : pool, installed, rivals, size: Math.min(rivals.length, fitToPitboxes(f.season.rivals.length + 1, f.round.track.pitboxes, !!f.season.teams) - 1), suggested: f.season.series === 'f3' ? Math.max(70, suggested - 2) : suggested, eventId: `${f.season.id}-${f.round.id}`, trackType: f.round.track.type, balance: balanceForSeries(f.season.series, settings?.careerBalance), teamIds: f.season.teams ? paired.map((x) => x.teamId) : undefined, playerTeam: f.season.playerTeam, teammateStance, oneMake: junior || undefined, stageNote: stageNoteFor(st, f.season, f.round.stage ?? own.stage, gridModel), stageModel: stageSpecFor(st, f.round.stage ?? own.stage, gridModel).stageModel, ...fieldSetupFor(st, f.season, stageSpecFor(st, f.round.stage ?? own.stage, gridModel).stageRestrictorPct) }))
    }).catch(() => {})
    return () => { live = false }
  }, [round?.id, own?.uid, own?.activeSkin, settings?.careerBalance?.enabled, settings?.careerBalance?.tolerancePct, settings?.careerBalance?.ballast, settings?.careerBalance?.restrictor, settings?.careerBalance?.equalisePlayer])
  // v1.5.2 2REAL traffic: install status + whether this layout has a traffic route (re-read when the round or the Settings toggle changes)
  const [twoStatus, setTwoStatus] = useState(NO_TWO_REAL)
  const twoOn = useApp((x) => x.settings?.twoRealEnabled !== false)
  useEffect(() => {
    if (!round) return
    let live = true
    twoRealStatus({ folder: round.track.folder, layout: round.track.layout }).then((x) => { if (live) setTwoStatus(x) }).catch(() => {})
    return () => { live = false }
  }, [round?.id, round?.track.folder, round?.track.layout])
  // v1.5.11: installed weather presets, so the briefing names the exact preset the launch will send with the Pure weather type
  const [weathers, setWeathers] = useState<string[]>([])
  useEffect(() => { let live = true; acEnv(false).then((e) => { if (live) setWeathers(e.weathers) }).catch(() => {}); return () => { live = false } }, [])
  const setup = useMemo(() => (def && own && round ? stageSetup(def, round.stage ?? own.stage, round, library.entries, profile.level === 'casual') : null), [def?.id, own?.stage, round?.id])
  if (!f || !round || !def || !own) return (
    <StepGuide testid="weekend-empty" icon={<Flag size={16} />} title="No race weekend yet"
      intro="A race weekend opens when you start a season and enter a round. This is how a weekend runs:"
      steps={[
        <>In <b>Season planner &amp; logistics</b>, pick a car from your garage and start a season. Its rounds use tracks that match the car’s class and are installed in Assetto Corsa.</>,
        <>Enter the next round and pay the entry fee and travel. The weekend then appears here with the track, the briefing and a preview of the class-matched grid.</>,
        <>Press <b>Launch in AC</b> for practice, qualifying and the race. Apex sets up the car, track, AI field, laps, weather and time, then starts the session through Content Manager, or AC directly if CM isn’t installed.</>,
        <>When you leave the session, Apex reads AC’s own <span className="mono">race_out.json</span> and settles the result: classification, prize money, points, rivals and trophies.</>
      ]}
      actions={<><button className="btn primary" onClick={() => go('season')}><Flag size={14} /> Open the calendar</button><button className="btn" onClick={() => go(st.cars.length ? 'garage' : 'dealer')}>{st.cars.length ? 'Your garage' : 'Dealership'}</button><button className="btn ghost" onClick={() => go('about')}>How launching works</button></>} />
  )
  const rally = isRallySeries(f.season.series)
  const ev = EVENT_TIERS[f.season.tier - 1]
  const stage = round.stage ?? own.stage
  // v1.5.3: rally cars run timed stages; Clubman cars on street / rally roads run a full-length sprint vs the AI
  const format = eventFormatFor(f.season.series, round.track)
  const practiceMin = sessionMinutes(settings?.careerPracticeMin, DEFAULT_PRACTICE_MIN)
  const qualifyingMin = sessionMinutes(settings?.careerQualifyingMin, DEFAULT_QUALIFYING_MIN)
  const briefIn = { season: f.season, round, car: def, stage, level: profile.level, ref: round.reference ?? null, skin: own.activeSkin, link: st.links[def.id], setup: setup?.items.map((i) => ({ title: i.title, direction: i.direction })), hasEngineer: st.staff.includes('engineer'), hasCodriver: st.staff.includes('codriver'), practiceMin, qualifyingMin }
  const b = briefing(briefIn)
  const board = briefingBoard(briefIn)
  const active = st.active?.roundId === round.id ? st.active : null
  const sessions: { kind: SessionKind; label: string; done: boolean; index?: number }[] = rally
    ? Array.from({ length: ev.stages }, (_, i) => ({ kind: 'stage' as const, label: `SS${i + 1}`, done: !!round.stages?.[i], index: i }))
    : [{ kind: 'practice', label: 'Friday · Practice', done: !!round.practice }, { kind: 'qualifying', label: 'Saturday · Qualifying', done: !!round.qualifying }, { kind: 'race', label: `Sunday · ${raceSessionLabel(format)}`, done: !!round.race }]
  const table = lastTable?.roundId === round.id ? lastTable.rows : round.qualifying && round.reference && !round.result ? classify(f.season, round, round.reference.lap, round.qualifying, 'qualifying').table : null
  const db = round.result ? debrief({ season: f.season, round, car: def, state: st, ref: round.reference?.lap ?? null }) : null
  const sName = st.seriesNames[f.season.series] ?? SERIES.find((s) => s.id === f.season.series)!.name
  const fixture = !!(round.result?.fixture || active?.fixture || round.race?.fixture)
  return (
    <div>
      {(() => {
        const dtt = driveToTrackBonusForRound(st, round.id)
        return (
          <Card hover={false} style={{ padding: 12, marginBottom: 12 }} data-testid="weekend-drive-to-track">
            <div className="row spread" style={{ gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
              {dtt ? (
                <>
                  <span><b>Drive-to-Track bonus active</b> <span className="dim">· Completed clean cruise on {dtt.mapTitle} (+{dtt.cleanBonusCr} Cr clean bonus &amp; +{dtt.creditBonusPct}% setup confidence)</span></span>
                  <span className="chip green">Ready</span>
                </>
              ) : (
                <>
                  <span className="dim">Optional pre-weekend <b>Drive to the Track</b>: take a clean 2+ mile Free Roam cruise before this round for a setup confidence &amp; clean-drive bonus.</span>
                  <button className="btn sm" onClick={() => go('freeroam')}>Drive to Track</button>
                </>
              )}
            </div>
          </Card>
        )
      })()}
      <AnimatePresence>{intro && <RaceIntro track={round.track} title={intro.title} sub={intro.sub} onDone={() => { const t = intro.then; setIntro(null); t?.() }} />}</AnimatePresence>
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }}>
        <TrackPhoto track={round.track} height={300} fly rounded={0}>
          <div style={{ position: 'absolute', left: 24, top: 16, zIndex: 2, maxWidth: '46%' }}>
            <div className="eyebrow" style={{ color: '#fff', opacity: 0.85 }}>Round {round.index} · {ev.name}</div>
            <div style={{ fontSize: 46, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1, textShadow: '0 6px 24px #000' }}>{round.track.name}</div>
          </div>
          <div style={{ position: 'absolute', right: 16, top: 14, zIndex: 2 }}><CarPhoto car={def} link={st.links[def.id]} width={220} /></div>
        </TrackPhoto>
        <div style={{ padding: 20, background: 'linear-gradient(120deg, rgba(255,45,85,0.12), rgba(10,12,20,0.6))' }}>
        <div className="row spread">
          <div>
            <div className="eyebrow">{sName} · Round {round.index} · {ev.name}</div>
            <h2 style={{ margin: '4px 0', fontSize: 28 }}>{round.track.name}</h2>
            <div className="dim" style={{ fontSize: 12.5 }}>{def.name} · {stage === 'street' ? 'Street' : stage} spec · <span className="chip" data-testid="event-format" style={{ fontSize: 10 }}>{EVENT_FORMAT_LABEL[format]}</span> · launches in Assetto Corsa</div>
          </div>
          <div className="row" style={{ gap: 8 }}>{fixture && <FixtureBadge />}{roundBadges(round).map((b) => <span key={b} className={`chip ${b === 'DNF' ? 'red' : 'amber'}`} data-testid="round-badge">{b}</span>)}<span className={`chip ${round.status === 'done' ? 'green' : round.status === 'entered' ? 'red' : ''}`}>{round.status}</span><button className="btn sm" onClick={() => setIntro({ title: round.track.name, sub: `Round ${round.index} · race weekend` })}><Play size={12} /> Intro</button></div>
        </div>
        {round.status === 'upcoming' && <button className="btn primary" style={{ marginTop: 12 }} onClick={() => enter(round.id)}>Enter this round</button>}
        </div>
      </Card>

      <ConditionsCard c={roundConditions(f.season, round, rally ? 'stage' : 'race', weathers)} practice={rally ? undefined : roundConditions(f.season, round, 'practice', weathers)} qualifying={rally ? undefined : roundConditions(f.season, round, 'qualifying', weathers)} sessionLabel={rally ? 'Stages' : raceSessionLabel(format)} pureOn={settings?.pureWeather !== false} />

      {f.season.series === 'endurance' && <div style={{ marginTop: 16 }}><BotMatePanel /><EnduranceReportsPanel roundId={round.id} /></div>}

      {/* v1.5.43 upgrade system preview: PI vs class cap / BoP, build philosophy synergy, calibration, engine health, field R&D */}
      <div style={{ marginTop: 16 }}><WeekendUpgradeStrip st={st} own={own} def={def} season={f.season} round={round} /></div>

      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Headphones size={16} />} title={`Briefing · ${ENGINEER.name}${rally && st.staff.includes('codriver') ? ' & co-driver' : ''}`} right={<button className="btn sm" onClick={() => { const seq = spokenLine(rally ? 'brief.practice' : 'brief.race', { name: profile.name || 'Liam', track: round.track.name }); if (seq?.parts.length) speakSequence(seq.parts, 'coach'); else speak(b.speech, { priority: 'coach' }) }}><Volume2 size={13} /> Play</button>} />
          <BriefingBoard board={board} track={round.track} car={def} link={st.links[def.id]} stage={stage} skin={own.activeSkin} yourBest={round.qualifying?.best ?? round.practice?.best ?? null} />
          <div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 12, background: 'rgba(53,242,154,0.06)', border: '1px solid rgba(53,242,154,0.25)' }} data-testid="briefing-csp-damage" title={CSP_DAMAGE_NOTE}>
            <div className="row" style={{ gap: 6, fontWeight: 700, fontSize: 12.5 }}><Gamepad2 size={14} color="var(--green)" /> Damage carries in from the Garage until you repair it</div>
          </div>
          <BriefingExtras season={season} own={own} />
          <PracticeBreakdownPanel round={round} carName={def.name} />
        </Card>

        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Timer size={16} />} title="Sessions" right={restrictionFor(season.series, def ?? null) ? <span className="chip violet" style={{ fontSize: 10 }} title="This class only races at recognised race circuits (and recognised championship street circuits such as Monaco, except karts)">{CIRCUIT_ONLY_LABEL}</span> : undefined} />
          {round.status !== 'done' && (isRetiredTrack(round.track) || /ipswich/i.test(round.track.name + ' ' + round.track.folder)) && (
            <div data-testid="swap-track" style={{ marginBottom: 10, padding: '10px 12px', borderRadius: 10, border: '1px solid rgba(255,180,0,0.55)', background: 'rgba(255,180,0,0.12)' }}>
              <div style={{ fontWeight: 800, fontSize: 13.5 }}>This track is retired or broken.</div>
              <div className="dim" style={{ fontSize: 11.5, margin: '4px 0 8px' }}>Pick a replacement. Practice and qualifying times from {round.track.name} will be cleared.</div>
              <select className="input" style={{ maxWidth: 360 }} onChange={(e) => { if (e.target.value) { useCareer.getState().swapTrack(round.id, e.target.value); e.target.value = '' } }}>
                <option value="">Replace with…</option>
                {buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks)
                  .filter((t) => t.sim === 'ac' && !isRetiredTrack(t) && t.key !== round.track.key)
                  // v1.5.44: race rounds only offer complete circuits; rally rounds (timed stages) keep every stage road
                  .filter((t) => SERIES_GROUP[f.season.series] === 'rally' || isCompleteCircuit(t).complete)
                  .slice(0, 40)
                  .map((t) => <option key={t.key} value={t.key}>{t.name} · {t.type}</option>)}
              </select>
            </div>
          )}
          {hardcoreRules(st) && round.status !== 'done' && (
            <div data-testid="hardcore-banner" role="note" style={{ marginBottom: 10, padding: '10px 12px', borderRadius: 10, border: '1px solid rgba(255,45,85,0.55)', background: 'rgba(255,45,85,0.12)' }}>
              <div className="row" style={{ gap: 8, fontWeight: 800, fontSize: 13.5 }}><Skull size={15} color="#ff2d55" /> {HARDCORE_BANNER}</div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 4, lineHeight: 1.45 }}>Practice: restarts are fine. Qualifying: a restart forfeits your time and you start from the back. Race: restarting, quitting or closing AC early = DNF (0 points, no prize). If AC crashes you can appeal once per season.</div>
            </div>
          )}
          <div style={{ display: 'grid', gap: 8 }}>
            {sessions.map((s, i) => {
              const live = active && active.kind === s.kind && (s.kind !== 'stage' || active.stageIndex === s.index)
              const prevDone = i === 0 || sessions[i - 1].done || (s.kind === 'race' && !!round.qualifying) || s.kind === 'qualifying'
              const disabled = round.status !== 'entered' || s.done || (!!active && !live) || (!prevDone && s.kind === 'stage')
              const launching = acLaunch?.roundId === round.id && acLaunch.kind === s.kind
              return (
                <div key={s.label} className="row spread" style={{ padding: '8px 10px', borderRadius: 10, background: live ? 'rgba(255,45,85,0.10)' : 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
                  <b style={{ fontSize: 14 }}>{s.label}{s.done ? ' ✓' : ''}</b>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn sm primary" disabled={disabled} data-testid={`launch-${s.kind}${s.index ?? ''}`} data-narrate={`Launch ${s.label} in Assetto Corsa`}
                      onClick={() => (s.kind === 'race' || s.kind === 'stage' ? setIntro({ title: s.kind === 'race' ? raceSessionLabel(format) : stageLabel(s.index ?? 0), sub: round.track.name, then: () => launchRound(round.id, s.kind, s.index) }) : launchRound(round.id, s.kind, s.index))}>
                      <Rocket size={12} /> {launching ? 'Waiting for AC…' : 'Launch in Assetto Corsa'}
                    </button>
                    <button className="btn sm" disabled={disabled} title="Start the session without launching — drive it yourself; laps come from telemetry" onClick={() => (live ? endSession() : startSession(round.id, s.kind, s.index))}>
                      {live ? <><Square size={12} /> {hardcoreRules(st) && s.kind === 'race' && (active?.laps.length ?? 0) < (active?.target ?? 0) ? 'End (= DNF)' : 'End'}</> : <><Play size={12} /> Manual</>}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          <AnimatePresence>
            {active && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ marginTop: 12 }}>
                <div className="row spread"><span className="row" style={{ gap: 6 }}><span className="dot pulse" style={{ color: 'var(--accent)' }} /> Live — drive it in Assetto Corsa{acLaunch?.roundId === round.id ? ` (launched ${acLaunch.method === 'cm' ? 'via Content Manager' : 'directly'}; result read from race_out.json when AC closes)` : ''}</span><span className="mono">{active.laps.length}/{active.target} laps</span></div>
                <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' }}><motion.div animate={{ width: `${Math.min(100, (active.laps.length / active.target) * 100)}%` }} style={{ height: '100%', background: 'var(--grad)' }} /></div>
                {active.laps.slice(-6).map((l) => <div key={l.n + l.sessionId} className="row spread mono" style={{ fontSize: 12, padding: '3px 0', color: l.valid ? undefined : '#ff6f8a' }}><span>Lap {l.n}</span><span>{fmtLap(l.time)}{l.valid ? '' : ' (invalid)'}</span></div>)}
                <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Only laps on {round.track.name} in the {def.name} count (checked from telemetry: track + car id). Out/in laps and demo laps are ignored.</div>
              </motion.div>
            )}
          </AnimatePresence>
          {(round.practice || round.qualifying) && (
            <div className="kv" style={{ marginTop: 12, fontSize: 12.5 }}>
              {round.practice && <><span>Practice best</span><span className="mono">{round.practice.dnf ? 'DNF' : `${fmtLap(round.practice.best)} · ${round.practice.laps.length} laps`}</span></>}
              {round.qualifying && <><span>Qualifying</span><span className="mono">{round.qualifying.dnf || round.qualiForfeit ? 'DNF' : `${fmtLap(round.qualifying.best)}${round.qualifying.position ? ` · P${round.qualifying.position}` : ''}`}</span></>}
              {round.race && <><span>Race</span><span className="mono">avg {fmtLap(round.race.avg)} · {round.race.invalid} invalid</span></>}
            </div>
          )}
          <StandingsPanel round={round} />
        </Card>
      </div>

      {twoStatus.installed && (() => {
        const kind: SessionKind = rally ? 'stage' : 'race'
        const plan = twoRealPlanFor(st, f.season, round, kind, { enabled: twoOn && twoRealEnabled(), status: twoStatus, stage })
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="two-real-briefing">
            <CardHead icon={<Car size={16} />} title={`${TWO_REAL.name} · ${rally ? 'stages' : 'race'}`} right={<span className={`chip ${plan.active ? 'green' : ''}`} data-testid="two-real-state">{plan.active ? 'On for this round' : 'Not used here'}</span>} />
            <div style={{ fontSize: 13, fontWeight: 700 }}>{plan.headline}</div>
            {plan.reasons.map((r) => <div key={r} className="dim" style={{ fontSize: 12, marginTop: 3, lineHeight: 1.45 }}>{r}</div>)}
            {plan.active && (
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 6, marginTop: 10 }} data-testid="two-real-applied">
                {plan.applied.map((a) => (
                  <div key={a.key} className="row spread" style={{ fontSize: 12.5, padding: '5px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.04)' }} title={a.why}>
                    <span>{a.label}</span><span className="mono">{a.value}</span>
                  </div>
                ))}
              </div>
            )}
            {plan.active && <div className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.45 }}>Hover a row for why. Practice and qualifying run traffic-free. Racing AI strength is this class's pace level (AI {careerAiLevel(st, f.season.tier, stage, f.season.region, f.season.series)}), not a 2REAL setting. Your own 2REAL mode settings are backed up and put back when AC closes. Built against 2REAL {TWO_REAL.testedVersion}; not yet run end-to-end in AC.</div>}
          </Card>
        )
      })()}

      {!rally && <AiDifficultyChart series={f.season.series} lapSec={round.reference?.lap ?? round.qualifying?.best ?? round.practice?.best ?? 120} playerBest={round.qualifying?.best ?? round.practice?.best ?? null} rivalFast={board.fastest} />}

      {!rally && (gridPlans[round.id] ?? gridPrev) && (() => {
        const g = (gridPlans[round.id] ?? gridPrev)!
        const bandColour = { front: 'var(--accent)', mid: 'var(--cyan)', back: 'var(--text-3)' } as const
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
            <CardHead icon={<Users size={16} />} title="The grid" right={<span className="dim" style={{ fontSize: 11 }}>Same class only · AI level per driver from their rating ± form · {g.distinctModels} car model{g.distinctModels === 1 ? '' : 's'}</span>} />
            {g.hint && <div className="chip amber" style={{ marginBottom: 10, whiteSpace: 'normal' }}>{g.hint} <button className="btn sm" style={{ marginLeft: 8 }} onClick={() => go('dealer')}>Mod list</button></div>}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 54, marginBottom: 10 }} data-testid="grid-ai-bars" title="AI level for each car on the grid">
              {(() => { const lo = Math.min(...g.entries.map((e) => e.aiLevel)); const hi = Math.max(...g.entries.map((e) => e.aiLevel)); const span = Math.max(1, hi - lo); return g.entries.map((e) => (
                <div key={e.rivalId} title={`${e.driverName} · AI ${e.aiLevel}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
                  <motion.div initial={{ height: 0 }} animate={{ height: `${28 + ((e.aiLevel - lo) / span) * 72}%` }} transition={{ duration: 0.6 }}
                    style={{ width: '100%', minHeight: 4, borderRadius: '4px 4px 1px 1px', background: e.band === 'front' ? 'var(--accent)' : e.band === 'mid' ? 'var(--cyan)' : 'rgba(255,255,255,0.28)' }} />
                </div>
              )) })()}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 6 }} data-testid="grid-briefing">
              {g.entries.map((e) => (
                <div key={e.rivalId} className="row spread" style={{ fontSize: 12.5, padding: '6px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', borderLeft: `3px solid ${bandColour[e.band]}`, gap: 8, alignItems: 'center' }}>
                  <span style={{ minWidth: 0, flex: 1, display: 'grid', gap: 3 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{e.driverName}</b> <span className="dim" style={{ fontSize: 11 }}>· {e.model}{e.skin ? ` / ${e.skin}` : ''}{e.duplicate ? ' (dup.)' : ''}</span></span>{e.philosophy && <span data-testid="grid-philosophy" className="chip" style={{ fontSize: 10, padding: '0 6px', justifySelf: 'start' }}>{PHILOSOPHY_SHORT[e.philosophy]}{e.pi != null ? ` · PI ${e.pi}` : ''}</span>}</span>
                  <span className="mono" style={{ whiteSpace: 'nowrap', flex: 'none' }} title={`AI_LEVEL ${e.aiLevel} · AI_AGGRESSION ${e.aiAggression}`}>{BAND_LABEL[e.band]} · {e.aiLevel}</span>
                </div>
              ))}
            </div>
          </Card>
        )
      })()}

      {!rally && (gridPlans[round.id] ?? gridPrev)?.balance && <GridBalancePanel plan={(gridPlans[round.id] ?? gridPrev)!} playerName={profile.name || 'You'} names={Object.fromEntries(carLib.cars.filter((c) => c.sim === 'ac').map((c) => [c.id.toLowerCase(), c.name]))} />}

      {table && (
        <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
          <CardHead icon={<Flag size={16} />} title={`Classification${lastTable?.kind ? ` · ${lastTable.kind}` : ''}`} right={<span className="dim" style={{ fontSize: 11 }}>{lastTable?.kind?.includes('Assetto') || round.result?.basis === 'ac-result' ? 'From Assetto Corsa’s race_out.json' : 'Vs pace targets (session not launched in AC)'}</span>} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gridAutoFlow: 'column', gridTemplateRows: `repeat(${Math.ceil(table.length / 2)}, auto)`, gap: '2px 22px', perspective: 600 }}>
            {table.map((r, i) => (
              <motion.div key={r.id} initial={{ opacity: 0, rotateX: -90, y: -6 }} animate={{ opacity: 1, rotateX: 0, y: 0, scale: r.me ? [1, 1.06, 1] : 1 }} transition={{ delay: (table.length - i) * 0.07, duration: 0.45 }} className="row spread" style={{ fontSize: 12.5, padding: '4px 6px', borderRadius: 6, background: r.me ? 'rgba(255,45,85,0.14)' : undefined, fontWeight: r.me ? 800 : 500, transformOrigin: '50% 0' }}>
                <span>P{r.position} <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.colour, margin: '0 6px' }} />{r.me ? 'You' : r.name}</span>
                <span className="mono">{fmtLap(r.time)}{r.gap > 0 ? ` +${r.gap.toFixed(2)}` : ''}</span>
              </motion.div>
            ))}
          </div>
        </Card>
      )}

      {round.stewards?.length ? (
        <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="stewards-report">
          <CardHead icon={<Flag size={16} />} title="Stewards’ report" right={<span className="dim" style={{ fontSize: 11 }}>Judged after the race · league points</span>} />
          {round.stewards.map((o, i) => (
            <div key={i} className="row spread" style={{ fontSize: 12.5, padding: '4px 0', borderTop: '1px solid var(--line)' }}>
              <span>Lap {o.lap} · {o.note} · car {o.offender}{o.victim != null ? ` → car ${o.victim}` : ''}</span>
              <span className="mono">{o.victim != null ? `−${o.points} / +${o.points}` : `−${o.points}`}</span>
            </div>
          ))}
        </Card>
      ) : null}

      <div style={{ marginTop: 16 }}><HowLaunching compact /></div>

      {db && round.result && (
        <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
          <CardHead icon={<Headphones size={16} />} title={`Engineering debrief · ${ENGINEER.name}`} right={<button className="btn sm" onClick={() => { const seq = spokenLine('debrief.race', { name: profile.name || 'Liam', pos: round.result?.position ?? 0, where: 'ac', note: db.speech }); if (seq?.parts.length) speakSequence(seq.parts, 'coach'); else speak(db.speech, { priority: 'coach' }) }}><Volume2 size={13} /> Play</button>} />
          <div className="grid" style={{ gridTemplateColumns: '140px 1fr 260px', gap: 18, alignItems: 'center' }}>
            <DriverPhoto name={profile.name || 'Driver'} photo={st.driverPhoto} size={130} />
            <div>{db.lines.map((l, i) => <div key={i} style={{ fontSize: 13, padding: '4px 0', lineHeight: 1.5 }}>{l}</div>)}</div>
            <div>
              <div className="kv" style={{ fontSize: 12.5 }}>
                <span>Result</span><span><b>{round.result.dnf ? `DNF (${round.result.dnf.detail})` : `P${round.result.position}`}</b> · {round.result.points} pts</span>
                <span>Prize</span><span className="mono">{fmtCr(round.result.prize)}</span>
                {round.result.bonuses.map((x) => <Fragment key={x.label}><span>{x.label}</span><span className="mono">+{fmtCr(x.amount)}</span></Fragment>)}
                <span>Weekend costs</span><span className="mono">−{fmtCr(-st.ledger.filter((e) => e.ref === round.id && e.amount < 0).reduce((a, e) => a + e.amount, 0))}</span>
              </div>
              {round.result.fixture && <div style={{ marginTop: 8 }}><FixtureBadge /> <span className="dim" style={{ fontSize: 11 }}>not paid</span></div>}
              {db.recommendUpgrade && <button className="btn sm primary" style={{ marginTop: 10 }} onClick={() => go('garage', own.uid)}>Look at upgrades</button>}
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
