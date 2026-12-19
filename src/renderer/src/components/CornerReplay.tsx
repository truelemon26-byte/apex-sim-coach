// Phase 2 (B1): Telemetry corner replay. Moves a marker over the car's real recorded world position (shared-memory
// x/z), with live readouts. Nothing here is invented: a lap without a position trace shows the empty state instead.
// Reduce motion (useCalm): no playback loop at all, the marker only moves when Liam scrubs or jumps to a corner.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Rewind } from 'lucide-react'
import type { Session } from '@shared/types'
import { REPLAY_SPEEDS, advancePlayback, buildReplay, cornerWindow, fmtDelta, frameAt, gearLabel, replayableLaps, type ReplaySpeed } from '@shared/replay/cornerReplay'
import { Card, CardHead } from './ui'
import { useCalm } from '../lib/motion'
import { formatLapTime } from '../lib/format'

export function CornerReplay({ session }: { session: Session | null | undefined }) {
  const calm = useCalm()
  const laps = useMemo(() => replayableLaps(session), [session])
  const [lapNo, setLapNo] = useState<number | null>(null)
  const replay = useMemo(() => buildReplay(session, lapNo), [session, lapNo])
  const [corner, setCorner] = useState<number | null>(null)
  const win = useMemo(() => cornerWindow(replay, corner), [replay, corner])
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<ReplaySpeed>(1)
  const tRef = useRef(0)
  tRef.current = t

  // new lap or session: back to the start, stopped
  useEffect(() => { setCorner(null); setT(0); setPlaying(false) }, [replay])
  // reduce motion switched on mid-playback: stop the loop, keep the marker where it is
  useEffect(() => { if (calm) setPlaying(false) }, [calm])

  useEffect(() => {
    if (!playing || calm || !replay.ok) return
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const next = advancePlayback(tRef.current, now - last, speed, win.end, win.start)
      last = now
      setT(next.t)
      if (next.ended) { setPlaying(false); return }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, calm, speed, win.start, win.end, replay.ok])

  const jump = (idx: number | null) => {
    setCorner(idx)
    const c = idx == null ? null : replay.corners.find((x) => x.index === idx)
    setT(c ? (calm ? c.tApex : c.tStart) : 0)
  }

  if (!replay.ok) {
    return (
      <Card hover={false} style={{ marginTop: 18 }} data-testid="corner-replay">
        <CardHead icon={<Play size={16} />} title="Corner replay" />
        <p className="dim" style={{ margin: 0 }} data-testid="corner-replay-empty">{replay.reason}</p>
      </Card>
    )
  }

  const f = frameAt(replay, t)
  const marker = f ? { x: f.x, y: f.y } : null
  const r = Math.max(replay.view.w, replay.view.h) / 70
  return (
    <Card hover={false} style={{ marginTop: 18 }} data-testid="corner-replay">
      <CardHead icon={<Play size={16} />} title="Corner replay" right={<span className="chip">Lap {replay.lapNumber}{replay.lapNumber === replay.bestLapNumber ? ' · best' : ''}</span>} />
      <p className="dim" style={{ marginTop: 0, fontSize: 13 }}>Your recorded line and inputs, from the car&rsquo;s logged position. Delta is against your best lap with a position trace.{calm ? ' Reduce motion is on, so the marker only moves when you scrub or pick a corner.' : ''}</p>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <svg viewBox={`${replay.view.x} ${replay.view.y} ${replay.view.w} ${replay.view.h}`} role="img" aria-label={`Track map of lap ${replay.lapNumber} with the car position marker`} style={{ width: '100%', maxHeight: 340, background: 'rgba(255,255,255,0.02)', borderRadius: 12 }} data-testid="corner-replay-map">
          <path d={replay.path} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={r / 2.5} strokeLinejoin="round" />
          {replay.corners.map((c) => {
            const a = frameAt(replay, c.tApex)
            return a ? <text key={c.index} x={a.x} y={a.y} fontSize={r * 2.2} fill={corner === c.index ? '#ff2d55' : 'rgba(255,255,255,0.6)'} dx={r * 1.4}>{c.index}</text> : null
          })}
          {marker && <circle cx={marker.x} cy={marker.y} r={r} fill="#ff2d55" stroke="#fff" strokeWidth={r / 4} data-testid="corner-replay-marker" />}
        </svg>
        <div>
          <dl className="replay-readouts" style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 14px', margin: 0, fontSize: 14 }} aria-live="off" data-testid="corner-replay-readouts">
            <dt className="dim">Time</dt><dd className="mono" style={{ margin: 0 }}>{formatLapTime(t)}</dd>
            <dt className="dim">Speed</dt><dd className="mono" style={{ margin: 0 }}>{f ? Math.round(f.speedKmh) : '—'} km/h</dd>
            <dt className="dim">Throttle</dt><dd className="mono" style={{ margin: 0 }}>{f ? Math.round(f.throttle * 100) : '—'}%</dd>
            <dt className="dim">Brake</dt><dd className="mono" style={{ margin: 0 }}>{f ? Math.round(f.brake * 100) : '—'}%</dd>
            <dt className="dim">Gear</dt><dd className="mono" style={{ margin: 0 }}>{f ? gearLabel(f.gear) : '—'}</dd>
            <dt className="dim">Steering</dt><dd className="mono" style={{ margin: 0 }}>{f ? Math.round(f.steer) : '—'}°</dd>
            <dt className="dim">Delta</dt><dd className="mono" style={{ margin: 0 }} data-testid="corner-replay-delta">{f ? fmtDelta(f.delta) : '—'}</dd>
          </dl>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {!calm && <button className="btn" onClick={() => { if (!playing && t >= win.end - 0.01) setT(win.start); setPlaying((p) => !p) }} aria-pressed={playing} data-testid="corner-replay-play">{playing ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Play</>}</button>}
            <button className="btn ghost" onClick={() => { setPlaying(false); setT(win.start) }} aria-label="Back to the start"><Rewind size={14} /></button>
            {!calm && <div role="group" aria-label="Playback speed" style={{ display: 'flex', gap: 4 }}>
              {REPLAY_SPEEDS.map((v) => <button key={v} className={`btn ghost${speed === v ? ' active' : ''}`} aria-pressed={speed === v} onClick={() => setSpeed(v)} data-testid={`corner-replay-speed-${v}`}>{v}×</button>)}
            </div>}
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 14, fontSize: 13 }}>
            <span className="dim">Corner</span>
            <select value={corner ?? ''} onChange={(e) => jump(e.target.value === '' ? null : Number(e.target.value))} data-testid="corner-replay-corner">
              <option value="">Whole lap</option>
              {replay.corners.map((c) => <option key={c.index} value={c.index}>{c.name} ({c.direction})</option>)}
            </select>
          </label>
          {laps.length > 1 && <label style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10, fontSize: 13 }}>
            <span className="dim">Lap</span>
            <select value={replay.lapNumber ?? ''} onChange={(e) => setLapNo(Number(e.target.value))} data-testid="corner-replay-lap">
              {laps.map((l) => <option key={l.number} value={l.number}>Lap {l.number} · {formatLapTime(l.time)}</option>)}
            </select>
          </label>}
        </div>
      </div>
      <input type="range" min={win.start} max={win.end} step={0.01} value={Math.min(win.end, Math.max(win.start, t))} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)) }}
        aria-label="Scrub through the replay" aria-valuetext={`${formatLapTime(t)}${f ? `, ${Math.round(f.speedKmh)} km/h` : ''}`} style={{ width: '100%', marginTop: 14 }} data-testid="corner-replay-scrub" />
    </Card>
  )
}
