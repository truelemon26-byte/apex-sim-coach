// v1.5.1 sponsor try-out: the gate a new career meets before the garage and dealership, the live lap
// counter, and the results screen (assessment → AI level with reasons, sponsor offer, PC benchmark with
// the recommended AC graphics preset, its diff against video.ini, Apply / Revert / Re-run).
import { openCareerSettings } from '../../lib/careerSettingsNav'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Activity, Check, Cpu, Users, Flag, Gauge, Lock, Monitor, Play, RefreshCw, RotateCcw, Settings as SettingsIcon, ShieldCheck, Trophy, Wrench, X } from 'lucide-react'
import { DEFAULT_GRID, MAX_DRIVERS, MIN_DRIVERS, MIN_TEAM_DRIVERS, recommendGridSize, setGridSize, teamDrivers, SPONSORS, TRYOUT, TRYOUT_SPONSOR_TIERS, careerCarById, fmtCr, fmtLap, tryoutLapsDone, tryoutPending } from '@shared/career'
import { CAS_KEY, type BenchResult, type Recommendation } from '@shared/bench'
import { Card, stagger } from '../../components/ui'
import { CarPhoto, TrackPhoto } from '../../components/career/media'
import { useCareer } from '../../lib/career'
import { api } from '../../lib/api'
import { narrateEvent } from '../../lib/voiceover'
import { useCtx } from './ctx'

/** Shown wherever buying is locked by the try-out (garage step, dealership). */
export function TryoutLock({ what }: { what: string }) {
  const { go } = useCtx()
  return (
    <Card hover={false} data-testid="tryout-lock" style={{ padding: 18, borderColor: 'rgba(255,176,32,0.45)' }}>
      <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Lock size={22} color="var(--amber)" />
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={{ fontWeight: 900 }}>{what} locked until your sponsor try-out</div>
          <div className="dim" style={{ fontSize: 12.5 }}>5 laps of {TRYOUT.track.name} in the {TRYOUT.carName}. It sets the AI difficulty to your pace and wins your first sponsor.</div>
        </div>
        <button className="btn primary" data-testid="tryout-lock-go" onClick={() => go('tryout')}><Flag size={14} /> Go to the try-out</button>
      </div>
    </Card>
  )
}

function LapStrip({ laps }: { laps: { n: number; time: number; valid: boolean }[] }) {
  const best = Math.min(...laps.filter((l) => l.valid).map((l) => l.time))
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {Array.from({ length: TRYOUT.laps }, (_, i) => laps[i]).map((l, i) => (
        <div key={i} style={{ flex: '1 1 110px', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--line-hi)', background: l ? (l.valid ? 'rgba(53,242,154,0.06)' : 'rgba(255,45,85,0.08)') : 'rgba(255,255,255,0.02)' }}>
          <div className="dim mono" style={{ fontSize: 10.5, letterSpacing: '0.12em' }}>LAP {i + 1}</div>
          <div className="mono" style={{ fontSize: 18, fontWeight: 900, color: l && l.valid && l.time === best ? '#c084fc' : undefined }}>{l ? fmtLap(l.time) : '—'}</div>
          <div style={{ fontSize: 11 }} className={l && !l.valid ? 'down' : 'dim'}>{l ? (l.valid ? 'Valid' : 'Invalid (cut)') : 'To do'}</div>
        </div>
      ))}
    </div>
  )
}

export function Tryout() {
  const { st, launchTryout, cancelTryout, acLaunch } = useCareer()
  const t = st.tryout
  const live = t?.live
  const car = careerCarById(TRYOUT.carId)!
  if (t?.result && !live) return <TryoutResults />
  const done = live ? tryoutLapsDone(st) : 0
  return (
    <div data-testid="tryout" data-tour="tryout">
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }}>
        <TrackPhoto track={TRYOUT.track} height={300} fly rounded={0} label={false}>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(5,6,10,0.92) 0%, rgba(5,6,10,0.7) 50%, rgba(5,6,10,0.2))' }} />
          <div style={{ position: 'absolute', left: 26, top: 24, right: 26 }}>
            <div className="eyebrow" style={{ color: 'var(--amber)' }}>Step 1 · Sponsor try-out</div>
            <h2 style={{ fontSize: 34, margin: '6px 0 8px', letterSpacing: '-0.02em' }}>Five laps. Show them what you’ve got.</h2>
            <div className="dim" style={{ fontSize: 13.5, lineHeight: 1.6, maxWidth: 640 }}>
              Before you can buy a garage or a car, the sponsors want to see you drive. Five laps of <b>{TRYOUT.track.name}</b> in a loaned <b>{TRYOUT.carName}</b>, on your own. Assetto Corsa runs it as a five-lap race and finishes the session when those laps are done.
              Your laps set the AI difficulty for the whole career and decide your first sponsor offer. Clean and consistent counts, not just one hero lap.
            </div>
            <div className="row" style={{ gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              {!live ? <button className="btn primary" data-testid="tryout-launch" onClick={() => launchTryout()}><Play size={14} /> Launch the try-out in AC</button>
                : <><span className="chip amber" data-testid="tryout-live"><Activity size={12} /> Live · {done} of {TRYOUT.laps} laps{acLaunch?.method === 'cm' ? ' · via Content Manager' : ''}</span>
                  <button className="btn sm" onClick={() => launchTryout({ reassess: !!t?.result })}><RefreshCw size={13} /> Relaunch</button>
                  <button className="btn sm" onClick={cancelTryout}><X size={13} /> Cancel attempt</button></>}
              {live?.fixture && <span className="fixture-badge">FIXTURE</span>}
            </div>
          </div>
        </TrackPhoto>
      </Card>
      {t?.lastFail && !live && <Card hover={false} data-testid="tryout-failed" style={{ padding: 14, marginTop: 12, borderColor: 'rgba(255,45,85,0.5)' }}><b>Last attempt didn’t count.</b> <span className="dim">{t.lastFail.reason}</span></Card>}
      {live && <Card hover={false} style={{ padding: 16, marginTop: 12 }}><div className="eyebrow" style={{ marginBottom: 8 }}>Laps so far (real AC laps only)</div><LapStrip laps={live.laps.filter((l) => l.timing !== 'unreliable')} /></Card>}
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 14, marginTop: 14 }}>
        <Card style={{ padding: 16 }}>
          <div className="eyebrow">The car</div>
          <div style={{ margin: '8px 0', display: 'flex', justifyContent: 'center' }}><CarPhoto car={car} width={260} /></div>
          <div style={{ fontWeight: 900 }}>{TRYOUT.carName}</div>
          <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>The top of the Giulietta range (1750 TBi, 235 PS, front-drive) and the quickest hot hatch in the AC base game. Stock content: <span className="mono">{TRYOUT.model}</span>.</div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="eyebrow">The circuit</div>
          <div style={{ margin: '8px 0' }}><TrackPhoto track={TRYOUT.track} height={120} /></div>
          <div style={{ fontWeight: 900 }}>{TRYOUT.track.name} · {((TRYOUT.track.lengthM ?? 2507) / 1000).toFixed(2)} km</div>
          <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>Base-game track every AC owner has. Short and forgiving: slow-to-medium corners, short straights and wide run-off.</div>
        </Card>
        <Card style={{ padding: 16 }}>
          <div className="eyebrow">How it’s scored</div>
          <ul className="dim" style={{ fontSize: 12.5, lineHeight: 1.6, paddingLeft: 18, margin: '8px 0 0' }}>
            <li>All {TRYOUT.laps} laps must be completed, or the attempt doesn’t count (retry any time).</li>
            <li>Best and average lap against {fmtLap(TRYOUT.ref.fast)}, the top 5% of Track Titan drivers in this car here.</li>
            <li>Lap-to-lap consistency and off-track (invalid) laps.</li>
            <li>The PC is benchmarked while you drive (frame times, CPU, GPU, VRAM) for a graphics recommendation.</li>
          </ul>
        </Card>
      </motion.div>
    </div>
  )
}

function Metric({ label, value, unit, source, icon }: { label: string; value: string | null; unit?: string; source?: string; icon: React.ReactNode }) {
  return (
    <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line-hi)', background: 'rgba(255,255,255,0.03)' }} title={source}>
      <div className="dim" style={{ fontSize: 11, display: 'flex', gap: 6, alignItems: 'center', letterSpacing: '0.06em' }}>{icon}{label.toUpperCase()}</div>
      {value !== null ? <div className="mono" style={{ fontSize: 20, fontWeight: 900, marginTop: 4 }}>{value}<span className="dim" style={{ fontSize: 12, marginLeft: 4 }}>{unit}</span></div>
        : <div style={{ fontSize: 12.5, marginTop: 6, color: 'var(--amber)' }}>Couldn’t be read</div>}
      {source && value !== null && <div className="dim" style={{ fontSize: 10.5, marginTop: 2, lineHeight: 1.35 }}>{source}</div>}
    </div>
  )
}

/** v1.5.1 grid size from the benchmark: teams of 2 in team leagues, independents in Clubman; accept or override. */
/** Grid size from the benchmark. `compact` (career screens) only offers Accept; editing lives in Settings → Career · Grid & benchmark. */
export function GridPanel({ b, rec, compact = false }: { b: BenchResult; rec: Recommendation | null; compact?: boolean }) {
  const { st, act } = useCareer()
  const inp = { frames: b.frames, gpu: b.gpu, cpu: b.cpu, budgetMs: b.budgetMs, refreshHz: b.refreshHz, vr: !!b.hardware?.vr }
  // based on the recommended graphics when there is one (it holds back room for the minimum grid), else as measured
  const useRec = !!rec && rec.predictedMs != null && (rec.preset != null || rec.label.startsWith('Keep'))
  const g = recommendGridSize({ ...inp, predictedMs: useRec ? rec!.predictedMs : null, graphicsLabel: useRec ? rec!.label : null })
  const measured = useRec ? recommendGridSize(inp) : null
  const cur = st.gridSize ?? null
  const [teams, setTeams] = useState(g.teams)
  const [clubman, setClubman] = useState(g.clubman)
  useEffect(() => { setTeams(g.teams); setClubman(g.clubman) }, [b.id, g.teams, g.clubman])
  const edited = teams !== g.teams || clubman !== g.clubman
  const same = cur && cur.teams === teams && cur.clubman === clubman
  const accept = () => act((s) => setGridSize(s, { teams, clubman, source: edited || g.maxAi == null ? 'manual' : 'benchmark', benchId: b.id, maxAi: g.maxAi ?? undefined }))
  const num = (v: number, set: (n: number) => void, min: number, max: number, testid: string, step = 1) => (
    <input type="number" data-testid={testid} min={min} max={max} step={step} value={v} onChange={(e) => set(Math.max(min, Math.min(max, Math.round(Number(e.target.value) || min))))} className="input" style={{ width: 72 }} aria-label={testid} />
  )
  return (
    <div data-testid="grid-recommendation" style={{ marginTop: 14, padding: 14, borderRadius: 12, border: '1px solid var(--line-hi)', background: 'rgba(255,255,255,0.025)' }}>
      <div className="eyebrow">Recommended grid size</div>
      <div style={{ fontSize: 20, fontWeight: 900 }} data-testid="grid-summary"><Users size={16} style={{ marginRight: 6, verticalAlign: -2 }} />
        {g.maxAi == null ? 'No recommendation' : `${g.teams} teams · ${g.drivers} drivers; Clubman: ${g.clubman} independents`}
      </div>
      <ul className="dim" style={{ fontSize: 12, lineHeight: 1.55, paddingLeft: 18, margin: '8px 0' }}>{g.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      {measured && measured.maxAi !== g.maxAi && <div className="dim" data-testid="grid-measured-note" style={{ fontSize: 12, margin: '0 0 8px' }}>With your current graphics (p95 {b.frames?.p95Ms.toFixed(2)} ms as measured): {measured.teams} teams · {measured.drivers} drivers; Clubman {measured.clubman}. The figures above assume the recommended graphics ({rec!.label}).</div>}
      {rec && rec.preset != null && !rec.sustainsMinGrid && <div data-testid="grid-warning" style={{ fontSize: 12.5, margin: '0 0 10px', padding: 10, borderRadius: 10, background: 'rgba(255,176,32,0.07)', border: '1px solid rgba(255,176,32,0.3)' }}>
        <b style={{ color: 'var(--amber)' }}>Low-end minimum at risk:</b> even the lightest preset can’t leave room for the low-end minimum grid (5 cars including you in Clubman, 6 cars — 3 teams of 2 — in team leagues). Apex still recommends at least that minimum, but expect reprojection with a full grid.
      </div>}
      <div className="dim" data-testid="grid-minimum-note" style={{ fontSize: 12, margin: '0 0 8px' }}>Low-end minimum: 5 cars including you in Clubman (independents); team leagues have a minimum of 6 cars (3 teams of 2). The graphics recommendation holds back room for that.</div>
      {!compact && <div className="row" style={{ gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
        <label className="row" style={{ gap: 6, alignItems: 'center' }}>Teams (2 drivers each) {num(teams, setTeams, MIN_TEAM_DRIVERS / 2, MAX_DRIVERS / 2, 'grid-teams')} <span className="dim">= {teamDrivers(teams * 2)} drivers</span></label>
        <label className="row" style={{ gap: 6, alignItems: 'center' }}>Clubman independents {num(clubman, setClubman, MIN_DRIVERS, MAX_DRIVERS, 'grid-clubman')}</label>
      </div>}
      <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn primary" data-testid="grid-accept" disabled={!!same} onClick={accept}><Check size={14} /> {edited ? 'Use my grid' : 'Accept grid'}</button>
        {edited && <button className="btn" onClick={() => { setTeams(g.teams); setClubman(g.clubman) }}><RotateCcw size={14} /> Back to recommended</button>}
        {compact && <button className="btn sm ghost" data-testid="grid-settings-link" onClick={() => openCareerSettings('grid')} title="Change the grid size in Settings → Career" aria-label="Change the grid size in Settings → Career"><SettingsIcon size={14} /> Change in Settings</button>}
        {cur && <button className="btn" data-testid="grid-default" onClick={() => act((s) => ({ ...s, gridSize: null }))}><RotateCcw size={14} /> Default ({DEFAULT_GRID.drivers} cars)</button>}
        <span className="dim" style={{ fontSize: 11.5 }} data-testid="grid-current">
          In use: {cur ? `${cur.teams} teams · ${cur.drivers} drivers; Clubman ${cur.clubman} independents (${cur.source === 'benchmark' ? 'from the benchmark' : 'set by you'})` : `default ${DEFAULT_GRID.drivers} cars`}. Applies to seasons you start from now on; each race is limited to the track’s pit boxes.
        </span>
      </div>
    </div>
  )
}

export function BenchPanel() {
  const { bench, launchTryout, loadBench } = useCareer()
  const [rec, setRec] = useState<Recommendation | null>(null)
  const [backups, setBackups] = useState<{ id: string; at: string; label: string; reverted?: string }[]>([])
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null)
  const refresh = async () => {
    const g = await api.bench?.graphics?.().catch(() => null)
    if (g) setBackups(g.backups ?? [])
    if (bench) setRec((await api.bench?.recommend?.(bench).catch(() => null)) ?? null)
  }
  useEffect(() => { if (!bench) loadBench() }, [])
  useEffect(() => { refresh() }, [bench?.id])
  const b: BenchResult | null = bench
  const hw = b?.hardware
  const lastApplied = backups.find((x) => !x.reverted)
  return (
    <Card hover={false} data-testid="bench-panel" style={{ padding: 18, marginTop: 14 }}>
      <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div><div className="eyebrow">PC benchmark · measured during the {b?.id.startsWith('bench') ? 'benchmark run' : 'try-out'}</div><h3 style={{ margin: '4px 0', fontSize: 20 }}>{b ? 'How your system held up' : 'No benchmark yet'}</h3></div>
        <div className="row" style={{ gap: 8 }}>{b?.fixture && <span className="fixture-badge">FIXTURE</span>}<button className="btn sm" data-testid="bench-rerun" onClick={() => launchTryout({ bench: true })}><RefreshCw size={13} /> Re-run benchmark</button></div>
      </div>
      {!b ? <div className="dim" style={{ fontSize: 13, marginTop: 8 }}>The benchmark runs while you drive the try-out (or a benchmark run). It reads real frame times and loads; nothing is estimated.</div> : (<>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 8, marginTop: 12 }}>
          <Metric icon={<Gauge size={12} />} label="Average FPS" value={b.frames ? String(b.frames.avgFps) : null} source={b.frames?.source} />
          <Metric icon={<Gauge size={12} />} label="1% low FPS" value={b.frames ? String(b.frames.low1Fps) : null} source={b.frames?.source} />
          <Metric icon={<Activity size={12} />} label="Frame time p95" value={b.frames ? b.frames.p95Ms.toFixed(2) : null} unit={b.budgetMs ? `ms / ${b.budgetMs.toFixed(1)}` : 'ms'} source={b.frames ? `${b.frames.overBudgetPct ?? '—'}% of frames over budget` : undefined} />
          <Metric icon={<Cpu size={12} />} label="CPU load" value={b.cpu ? `${b.cpu.avg}` : null} unit={b.cpu ? `% avg · ${b.cpu.max}% max` : ''} source={b.cpu?.source} />
          <Metric icon={<Monitor size={12} />} label="GPU load" value={b.gpu ? `${b.gpu.avg}` : null} unit={b.gpu ? `% avg · ${b.gpu.max}% max` : ''} source={b.gpu?.source} />
          <Metric icon={<Monitor size={12} />} label="VRAM" value={b.vramMB ? `${(b.vramMB.max / 1024).toFixed(1)}` : null} unit={b.vramMB ? `GB peak${hw?.gpuVramMB ? ` / ${(hw.gpuVramMB / 1024).toFixed(0)} GB` : ''}` : ''} source={b.vramMB?.source} />
        </div>
        <div className="kv" style={{ fontSize: 12.5, marginTop: 12 }}>
          <span>CPU</span><span>{hw?.cpu ?? 'Couldn’t be read'}{hw?.cores ? ` · ${hw.cores} cores` : ''}</span>
          <span>GPU</span><span>{hw?.gpu ?? 'Couldn’t be read'}</span>
          <span>RAM</span><span>{hw?.ramGB ? `${hw.ramGB} GB` : 'Couldn’t be read'}</span>
          <span>Display</span><span>{hw?.vr ? `VR (${hw.vrMode})${hw.headset ? ` · ${hw.headset}` : ' · headset model not found'}${b.refreshHz ? ` · ${b.refreshHz} Hz` : ''}` : `${hw?.resolution ?? 'Resolution not read'}${b.refreshHz ? ` · ${b.refreshHz} Hz` : ''}`}</span>
          <span>Run</span><span>{Math.round(b.durationSec / 60)} min{b.frames ? ` · ${b.frames.count.toLocaleString('en-GB')} frames` : ''}</span>
        </div>
        {b.unavailable.length > 0 && <div data-testid="bench-unavailable" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'rgba(255,176,32,0.07)', border: '1px solid rgba(255,176,32,0.3)', fontSize: 12.5 }}><b style={{ color: 'var(--amber)' }}>Not measured:</b><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{b.unavailable.map((u) => <li key={u}>{u}</li>)}</ul></div>}
        {rec && (
          <div data-testid="bench-recommendation" style={{ marginTop: 14, padding: 14, borderRadius: 12, border: '1px solid var(--line-hi)', background: 'rgba(255,255,255,0.025)' }}>
            <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div><div className="eyebrow">Recommended AC graphics</div><div style={{ fontSize: 20, fontWeight: 900 }}>{rec.label}{rec.predictedMs ? <span className="dim mono" style={{ fontSize: 13, marginLeft: 8 }}>predicted p95 {rec.predictedMs.toFixed(2)} ms{rec.budgetMs ? ` of ${rec.budgetMs.toFixed(2)} ms` : ''}</span> : null}</div></div>
              <span className="chip green"><ShieldCheck size={12} /> CAS stays off</span>
            </div>
            <ul className="dim" style={{ fontSize: 12, lineHeight: 1.55, paddingLeft: 18, margin: '8px 0' }}>{rec.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {rec.diff.length ? (
              <table data-testid="bench-diff" style={{ width: '100%', fontSize: 12.5, borderCollapse: 'collapse' }}>
                <thead><tr className="dim" style={{ textAlign: 'left' }}><th style={{ padding: 4 }}>Setting</th><th>File</th><th>Now</th><th>Recommended</th></tr></thead>
                <tbody>{rec.diff.map((d) => <tr key={d.id} style={{ borderTop: '1px solid var(--line)' }}><td style={{ padding: 4 }}>{d.label}</td><td className="dim mono" style={{ fontSize: 11 }}>{d.file === 'video' ? 'cfg\\video.ini' : 'cfg\\extension\\graphics_adjustments.ini'} [{d.section}] {d.key}</td><td className="mono">{d.from ?? 'not set'}</td><td className="mono" style={{ fontWeight: 800, color: d.id === CAS_KEY ? 'var(--green)' : undefined }}>{d.to}</td></tr>)}</tbody>
              </table>
            ) : <div className="dim" style={{ fontSize: 12.5 }}>Your current settings already match {rec.preset ? `the ${rec.label} preset` : 'what can be checked'}.</div>}
            <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button className="btn primary" data-testid="bench-apply" disabled={!rec.diff.length} onClick={async () => {
                const vals = rec.values
                const r = await api.bench?.apply?.(vals, rec.preset ? `${rec.label} preset` : 'CAS off')
                if (r?.ok) narrateEvent('bench.applied')
                setMsg(r?.ok ? { text: `Applied ${rec.label}. The old video.ini and graphics_adjustments.ini are backed up; Revert puts them back.`, tone: 'ok' } : { text: r?.error ?? 'Couldn’t apply.', tone: 'err' })
                refresh()
              }}><Wrench size={14} /> Apply {rec.preset ? rec.label : 'CAS off'}</button>
              <button className="btn" data-testid="bench-revert" disabled={!lastApplied} onClick={async () => { const r = await api.bench?.revert?.(); if (r?.ok) narrateEvent('bench.reverted'); setMsg(r?.ok ? { text: 'Reverted to your previous AC graphics files (CAS kept off).', tone: 'ok' } : { text: r?.error ?? 'Nothing to revert.', tone: 'err' }); refresh() }}><RotateCcw size={14} /> Revert{lastApplied ? ` (${new Date(lastApplied.at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })})` : ''}</button>
              <span className="dim" style={{ fontSize: 11.5 }}>Nothing changes until you click Apply. Close AC first; Content Manager reads the same video.ini.</span>
            </div>
            {msg && <div style={{ marginTop: 8, fontSize: 12.5 }} className={msg.tone === 'ok' ? 'up' : 'down'}>{msg.text}</div>}
          </div>
        )}
        <GridPanel b={b} rec={rec} compact />
      </>)}
    </Card>
  )
}

export function TryoutResults() {
  const { st, launchTryout } = useCareer()
  const { go } = useCtx()
  const r = st.tryout!.result!
  const sp = r.sponsorId ? SPONSORS.find((x) => x.id === r.sponsorId) : null
  const tier = TRYOUT_SPONSOR_TIERS[r.band]
  const p = st.aiProfile
  return (
    <div data-testid="tryout-results" data-tour="tryout">
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', minHeight: 230 }}>
          <div style={{ background: 'linear-gradient(160deg, #ff2d55, #7a0f2a)', padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div className="mono" style={{ fontSize: 11, letterSpacing: '0.2em', opacity: 0.85 }}>{r.reassess ? 'RE-ASSESSMENT' : 'SPONSOR TRY-OUT'} · RESULT</div>
            <div>
              <div style={{ fontSize: 13, opacity: 0.85 }}>AI difficulty</div>
              <div className="mono" data-testid="tryout-ai-level" style={{ fontSize: 76, fontWeight: 900, lineHeight: 1 }}>{p?.level ?? r.level}</div>
              <div style={{ fontSize: 13, opacity: 0.9 }}>AI_LEVEL · aggression {p?.aggression ?? r.aggression}{p && p.level !== r.level ? ` · try-out ${r.level}` : ''}</div>
            </div>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{tier.label}{r.fixture && <span className="fixture-badge" style={{ marginLeft: 8 }}>FIXTURE</span>}</div>
          </div>
          <div style={{ padding: 22 }}>
            <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
              {[['Best lap', fmtLap(r.best)], ['Average', fmtLap(r.avg)], ['Spread', `${r.spread.toFixed(2)} s`], ['Invalid laps', String(r.invalid)], ['vs reference', `${r.pct.toFixed(1)}%`]].map(([k, v]) => (
                <div key={k}><div className="dim" style={{ fontSize: 11, letterSpacing: '0.08em' }}>{k.toUpperCase()}</div><div className="mono" style={{ fontSize: 22, fontWeight: 900 }}>{v}</div></div>
              ))}
            </div>
            <div style={{ marginTop: 12 }}><LapStrip laps={r.laps} /></div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Reference: {TRYOUT.ref.source}</div>
          </div>
        </div>
      </Card>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 14, marginTop: 14 }}>
        <Card hover={false} style={{ padding: 16 }}>
          <div className="eyebrow">Why this AI level</div>
          <ol style={{ fontSize: 12.5, lineHeight: 1.6, paddingLeft: 18, margin: '8px 0 0' }}>{r.reasons.map((x) => <li key={x}>{x}</li>)}</ol>
          <div className="dim" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>Later races use this level (+1 per event tier, plus the car’s upgrade-stage bonus). It adapts from real AC race results: top quarter of the field +1, bottom quarter −1, staying within ±6 of the try-out level.{p?.history.length ? ` Changes so far: ${p.history.filter((h) => h.delta).length}.` : ''}</div>
        </Card>
        <Card hover={false} style={{ padding: 16, borderColor: sp ? sp.colour : undefined }}>
          <div className="eyebrow">{r.reassess ? 'Sponsors' : 'Your first sponsor'}</div>
          {sp ? (<>
            <div style={{ fontSize: 24, fontWeight: 900, color: sp.colour, margin: '6px 0' }}><Trophy size={18} /> {sp.name}</div>
            <div className="kv" style={{ fontSize: 12.5 }}><span>Signing bonus</span><span className="mono">{r.bonus ? fmtCr(r.bonus) : 'None at this tier'}</span><span>Retainer</span><span className="mono">{fmtCr(sp.retainer)} per round</span><span>Objectives</span><span>{sp.objectives.map((o) => `${o.label} (+${fmtCr(o.pay)})`).join(' · ')}</span></div>
            {r.fixture && <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>FIXTURE result: nothing was paid or signed.</div>}
          </>) : <div className="dim" style={{ fontSize: 12.5, marginTop: 6 }}>A re-assessment only updates the AI level; sponsors are unchanged.</div>}
          <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Tiers: {Object.values(TRYOUT_SPONSOR_TIERS).map((x) => `${x.label} (AI ${x.minLevel ? `${x.minLevel}+` : '<80'}) → ${SPONSORS.find((s) => s.id === x.sponsorId)?.name}${x.bonus ? ` + ${fmtCr(x.bonus)}` : ''}`).join(' · ')}</div>
          <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {!tryoutPending(st) && <button className="btn primary" data-testid="tryout-continue" onClick={() => go(st.garage ? (st.cars.length ? 'hub' : 'dealer') : 'hub')}><Check size={14} /> {st.garage ? (st.cars.length ? 'Back to the hub' : 'To the dealership') : 'Buy your first garage'}</button>}
            <button className="btn" onClick={() => launchTryout({ reassess: true })}><RefreshCw size={14} /> Re-assess</button>
          </div>
        </Card>
      </div>
      <BenchPanel />
    </div>
  )
}
