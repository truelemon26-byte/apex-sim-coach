// Visual weekend briefing: format tiles, pace bars, setup chips and the in-sim facts.
import { motion } from 'framer-motion'
import { CircleDot, Flag, Gauge, Timer, Wrench } from 'lucide-react'
import type { BriefingBoard as Board, CareerCar, CarLink, PoolTrack, Stage } from '@shared/career'
import { CarPhoto, imgUrl, useTrackMedia } from './media'
import { useCalm } from '../../lib/motion'

const fmtLap = (t: number | null | undefined) => (t == null ? '—' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`)
const SYSTEM: Record<string, string> = {
  'tyre-pressures': 'Tyre pressures', 'brake-bias': 'Brake bias', camber: 'Camber', 'ride-height': 'Ride height',
  differential: 'Differential', gearing: 'Gearing', arb: 'Anti-roll bars', toe: 'Toe', wing: 'Wing', dampers: 'Dampers',
  springs: 'Springs', 'traction-control': 'Traction control', 'fuel-load': 'Fuel load'
}

export function BriefingBoard({ board, track, car, link, stage, skin, yourBest }: {
  board: Board; track: PoolTrack; car: CareerCar; link?: CarLink; stage: Stage; skin?: string | null; yourBest?: number | null
}) {
  const calm = useCalm()
  const media = useTrackMedia(track)
  const tiles = board.format === 'rally'
    ? [
        { icon: <Flag size={14} />, label: 'Stages', value: String(board.stages), sub: 'solo, against the clock' },
        { icon: <Timer size={14} />, label: 'Invalid run', value: `+${board.invalidSec}s`, sub: 'counts as an incident' }
      ]
    : [
        { icon: <Timer size={14} />, label: 'Practice', value: `${board.practiceMin} min`, sub: 'optional' },
        { icon: <Timer size={14} />, label: 'Qualifying', value: `${board.qualifyingMin} min`, sub: 'sets the grid' },
        { icon: <Flag size={14} />, label: board.format === 'sprint' ? 'Sprint' : 'Race', value: `${board.raceLaps} lap${board.raceLaps === 1 ? '' : 's'}`, sub: board.format === 'sprint' ? 'full layout, standing start' : 'racing line off' },
        { icon: <CircleDot size={14} />, label: 'Invalid lap', value: `+${board.invalidSec}s`, sub: 'counts as an incident' }
      ]
  const paces = [
    board.fastest != null ? { label: 'Fastest rival', time: board.fastest, color: '#ff2d55' } : null,
    board.ref ? { label: 'Reference', time: board.ref.lap, color: '#ffb020' } : null,
    yourBest ? { label: 'Your best', time: yourBest, color: '#35f29a' } : null,
    board.slowest != null ? { label: 'Slowest rival', time: board.slowest, color: '#22d3ee' } : null
  ].filter((x): x is { label: string; time: number; color: string } => !!x)
  const paceFast = Math.min(...paces.map((p) => p.time), Infinity)
  const paceSpread = Math.max(...paces.map((p) => p.time - paceFast), 0.4)
  return (
    <div data-testid="briefing-board" style={{ display: 'grid', gap: 12 }}>
      <div className="grid" style={{ gridTemplateColumns: '220px 1fr', gap: 14, alignItems: 'stretch' }}>
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ position: 'relative', height: 132, borderRadius: 12, overflow: 'hidden', background: '#0c0f17' }}>
            {media.preview && <img src={imgUrl(media.preview)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45 }} />}
            {media.outline
              ? <motion.img src={imgUrl(media.outline)} alt={`${track.name} layout`} initial={calm ? false : { opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: calm ? 0 : 0.7 }}
                  style={{ position: 'absolute', inset: 10, width: 'calc(100% - 20px)', height: 'calc(100% - 20px)', objectFit: 'contain', filter: 'invert(1) drop-shadow(0 0 6px #000)' }} />
              : <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, padding: 8, textAlign: 'center' }}>{track.name}</div>}
          </div>
          <CarPhoto car={car} link={link} stage={stage} skin={skin} width="100%" height={88} label={false} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">{board.roundLabel} · {board.tier}</div>
          <div style={{ fontWeight: 900, fontSize: 22, letterSpacing: '-0.02em' }}>{board.trackName}</div>
          <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>{car.name} · {board.stageLabel} spec{board.fallback ? ' · stand-in track' : ''}</div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))`, gap: 8, marginTop: 10 }}>
        {tiles.map((t, i) => (
          <motion.div key={t.label} initial={calm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: calm ? 0 : i * 0.06 }}
            style={{ padding: '10px 10px 8px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
            <div className="row dim" style={{ gap: 5, fontSize: 11 }}>{t.icon}{t.label}</div>
            <div style={{ fontWeight: 900, fontSize: 20, marginTop: 2 }}>{t.value}</div>
            <div className="dim" style={{ fontSize: 10.5 }}>{t.sub}</div>
          </motion.div>
        ))}
          </div>
          {board.format !== 'rally' && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <LinePill label="Practice line" on />
              <LinePill label="Qualifying line" on />
              <LinePill label="Race line" on={false} />
            </div>
          )}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
        <div className="row" style={{ gap: 6, fontWeight: 800, fontSize: 12.5, marginBottom: 8 }}><Gauge size={14} color="var(--amber)" /> Pace</div>
        {paces.length ? paces.map((p, i) => (
          <div key={p.label} style={{ marginTop: i ? 7 : 0 }}>
            <div className="row spread" style={{ fontSize: 12 }}><span>{p.label}</span><span className="mono">{fmtLap(p.time)}{p.time > paceFast ? `  +${(p.time - paceFast).toFixed(2)}` : ''}</span></div>
            <div style={{ height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.06)', marginTop: 3, overflow: 'hidden' }}>
              <motion.div initial={calm ? false : { width: 0 }} animate={{ width: `${18 + ((p.time - paceFast) / paceSpread) * 82}%` }} transition={{ duration: calm ? 0 : 0.7, delay: calm ? 0 : i * 0.05 }}
                style={{ height: '100%', background: p.color, borderRadius: 4 }} />
            </div>
          </div>
        )) : <div className="dim" style={{ fontSize: 12.5 }}>Practice first. Your median lap sets the field.</div>}
        {board.ref && <div className="dim" style={{ fontSize: 11, marginTop: 8 }} title={board.ref.note}>{board.ref.source === 'record' ? 'Estimate from the lap record, until you set a baseline here.' : board.ref.note}</div>}
      </div>

      <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)' }}>
        <div className="row" style={{ gap: 6, fontWeight: 800, fontSize: 12.5 }}><Wrench size={14} /> Setup · {board.stageLabel}</div>
        <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>{board.setupFocus}</div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
          {board.setupSystems.map((s) => <span key={s} className="chip" style={{ fontSize: 10.5 }}>{SYSTEM[s] ?? s}</span>)}
        </div>
        {board.setupTips.map((tip) => (
          <div key={tip.title} style={{ marginTop: 8, padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.03)' }}>
            <b style={{ fontSize: 12.5 }}>{tip.title}</b>
            <div className="dim" style={{ fontSize: 12, marginTop: 2, lineHeight: 1.4 }}>{tip.direction}</div>
          </div>
        ))}
        {board.engineerMissing && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Hire a race engineer for setup changes from your telemetry.</div>}
      </div>
      </div>

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="chip" style={{ fontSize: 10.5 }}>{board.trackName}</span>
        <span className="chip mono" style={{ fontSize: 10.5 }}>{board.carId ?? 'Link a car in the Garage'}</span>
        {board.skin && <span className="chip" style={{ fontSize: 10.5 }}>Skin · {board.skin}</span>}
        <span className="chip green" style={{ fontSize: 10.5 }}>Apex sets the session on launch</span>
      </div>
    </div>
  )
}

function LinePill({ label, on }: { label: string; on: boolean }) {
  return <span className={`chip ${on ? 'green' : ''}`} style={{ fontSize: 10.5 }}>{label} · {on ? 'On' : 'Off'}</span>
}
