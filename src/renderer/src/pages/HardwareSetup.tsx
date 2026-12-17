import { systemById } from '@shared/mechanics/systems'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, CircleDashed, Fan, Monitor, SlidersHorizontal, Wrench } from 'lucide-react'
import { useEffect } from 'react'
import { useMemo, useState } from 'react'
import { api } from '../lib/api'
import { Card, CardHead, Tabs, rise, stagger, swap } from '../components/ui'
import { useApp } from '../lib/store'
import { simGuides, WHEEL_ROTATION } from '../lib/simGuides'
import { SimHubGuide } from '../components/SimHubGuide'
import { WheelSetup } from '../components/WheelSetup'

/**
 * v1.5.35: the rig / sim-hardware setup (sim connections, SimHub, FOV, wheel & pedals, setup basics) now lives
 * in Settings → Wheel & Hardware. It used to be a sidebar page called "Garage & Setup", which clashed with the
 * one real Garage (Career → Garage: cars, bays, premises and doors).
 */
export const HARDWARE_TABS = ['sims', 'simhub', 'fov', 'wheel', 'setup'] as const
export type HardwareTab = (typeof HARDWARE_TABS)[number]

export function HardwareSetup() {
  const { hardwareTab } = useApp()
  const initial: HardwareTab = HARDWARE_TABS.includes(hardwareTab as HardwareTab) ? (hardwareTab as HardwareTab) : 'sims'
  const [tab, setTab] = useState<HardwareTab>(initial)
  useEffect(() => { if (HARDWARE_TABS.includes(hardwareTab as HardwareTab)) setTab(hardwareTab as HardwareTab) }, [hardwareTab])
  return (
    <div data-testid="settings-hardware" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Wheel &amp; Hardware</div>
          <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>Get every sim talking to Apex, dial in a correct field of view, and set your wheel and pedals like the pros.</div>
        </div>
        <Tabs id="hardware" value={tab} onChange={setTab} options={[{ value: 'sims', label: 'Sim connections' }, { value: 'simhub', label: 'SimHub' }, { value: 'fov', label: 'FOV calculator' }, { value: 'wheel', label: 'Wheel & pedals' }, { value: 'setup', label: 'Car setup basics' }]} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} variants={swap} initial="hidden" animate="show" exit="exit">
          {tab === 'sims' && <Sims />}
          {tab === 'simhub' && <SimHubGuide />}
          {tab === 'fov' && <Fov />}
          {tab === 'wheel' && <WheelGuide />}
          {tab === 'setup' && <SetupBasics />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Sims() {
  const { settings, statuses } = useApp()
  const guides = simGuides(settings)
  const [sel, setSel] = useState(guides[0].id)
  const g = guides.find((x) => x.id === sel)!
  return (
    <div className="grid" style={{ gridTemplateColumns: '320px 1fr', alignItems: 'start' }}>
      <Card hover={false} style={{ padding: 10 }}>
        {guides.map((x) => (
          <button key={x.id} onClick={() => setSel(x.id)} data-narrate={`${x.name} setup`} style={{ position: 'relative', width: '100%', border: 0, background: 'none', textAlign: 'left', padding: '11px 12px', borderRadius: 12, cursor: 'pointer', zIndex: 0 }}>
            {sel === x.id && <motion.span layoutId="sim-sel" style={{ position: 'absolute', inset: 0, borderRadius: 12, background: 'rgba(255,45,85,0.1)', border: '1px solid rgba(255,45,85,0.3)', zIndex: -1 }} />}
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>{x.name}</div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 2 }}>{x.transport}</div>
          </button>
        ))}
      </Card>
      <AnimatePresence mode="wait">
        <motion.div key={g.id} variants={stagger} initial="hidden" animate="show" exit={{ opacity: 0 }}>
          <Card hover={false}>
            <div className="spread">
              <div>
                <div className="eyebrow">{g.transport}</div>
                <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 34, textTransform: 'uppercase', marginTop: 8 }}>{g.name}</div>
              </div>
              {(() => { const st = statuses.find((s) => s.id === g.id || (g.id === 'ac' && s.id === 'acc') || (g.id === 'beamng' && s.name.includes('OutGauge'))); return st ? <span className={`chip ${st.state === 'connected' ? 'green' : st.state === 'listening' ? 'cyan' : ''}`}>{st.state}</span> : null })()}
            </div>
            <div className="glow-line" />
            {g.steps.map((s, i) => (
              <motion.div key={i} variants={rise} className="row" style={{ gap: 16, alignItems: 'flex-start', padding: '14px 0', borderBottom: i < g.steps.length - 1 ? '1px solid var(--line)' : 'none' }}>
                <span style={{ width: 30, height: 30, borderRadius: 10, background: 'var(--grad)', display: 'grid', placeItems: 'center', fontWeight: 700, flex: 'none', fontFamily: 'var(--display)', fontSize: 17 }}>{i + 1}</span>
                <span style={{ lineHeight: 1.6, paddingTop: 4, userSelect: 'text' }}>{s}</span>
              </motion.div>
            ))}
            {g.notes && <div className="chip amber" style={{ marginTop: 12, whiteSpace: 'normal' }}>{g.notes}</div>}
            <div className="row" style={{ gap: 8, marginTop: 18, fontSize: 12 }}>
              {g.status === 'decoder-tested' ? <><CheckCircle2 size={15} color="var(--green)" /><span className="muted">Packet decoder unit-tested against reference packets. Not yet verified on a live game install.</span></>
                : <><CircleDashed size={15} color="var(--amber)" /><span className="muted">Struct layout verified against the official SDK headers. Windows-only; not yet verified on a live game install.</span></>}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Fov() {
  const [diag, setDiag] = useState(32)
  const [aspect, setAspect] = useState<'16:9' | '21:9' | '32:9'>('16:9')
  const [dist, setDist] = useState(70)
  const [screens, setScreens] = useState<1 | 3>(1)
  const r = useMemo(() => {
    const [aw, ah] = aspect.split(':').map(Number)
    const dcm = diag * 2.54
    const w = (dcm * aw) / Math.hypot(aw, ah), h = (dcm * ah) / Math.hypot(aw, ah)
    const hf = (2 * Math.atan(w / 2 / dist) * 180) / Math.PI
    const vf = (2 * Math.atan(h / 2 / dist) * 180) / Math.PI
    return { w, h, hf, vf, total: screens === 3 ? Math.min(hf * 3, 200) : hf }
  }, [diag, aspect, dist, screens])
  const rows = [
    { sim: 'iRacing', value: `${r.total.toFixed(0)}°`, note: screens === 3 ? 'Use the triple-screen setup in graphics options with these dimensions' : 'Horizontal FOV' },
    { sim: 'Assetto Corsa / ACC', value: `${r.vf.toFixed(1)}°`, note: 'Vertical FOV' },
    { sim: 'rFactor 2 / LMU', value: `${r.vf.toFixed(0)}°`, note: 'Vertical FOV (Ctrl +/- in car)' },
    { sim: 'Automobilista 2 / PC2', value: `${r.vf.toFixed(0)}°`, note: 'Vertical FOV' },
    { sim: 'F1 23/24/25', value: '—', note: 'Relative FOV slider, no degrees: set it to the minimum, then move the seat forward and down' },
    { sim: 'Gran Turismo 7 / Forza', value: 'n/a', note: 'No true FOV control — use the closest cockpit camera' }
  ]
  const field = (label: string, el: React.ReactNode) => <label className="field">{label}{el}</label>
  return (
    <div className="grid" style={{ gridTemplateColumns: '380px 1fr', alignItems: 'start' }}>
      <Card hover={false}>
        <CardHead icon={<Monitor size={16} />} title="Your screen" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {field(`Screen size: ${diag}"`, <input type="range" min={21} max={65} value={diag} onChange={(e) => setDiag(+e.target.value)} />)}
          {field(`Eye to screen: ${dist} cm`, <input type="range" min={40} max={200} value={dist} onChange={(e) => setDist(+e.target.value)} />)}
          {field('Aspect ratio', <Tabs id="aspect" value={aspect} onChange={setAspect} options={['16:9', '21:9', '32:9'].map((v) => ({ value: v as typeof aspect, label: v }))} />)}
          {field('Screens', <Tabs id="screens" value={String(screens) as '1' | '3'} onChange={(v) => setScreens(Number(v) as 1 | 3)} options={[{ value: '1', label: 'Single' }, { value: '3', label: 'Triples' }]} />)}
          <div className="dim" style={{ fontSize: 12, lineHeight: 1.6 }}>Screen: {r.w.toFixed(1)} × {r.h.toFixed(1)} cm. Measure from your eyes to the screen surface in your normal driving position.</div>
        </div>
      </Card>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Card hover={false}>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1.2fr', alignItems: 'center' }}>
            <div><div className="stat-label">Horizontal FOV</div><div className="stat-value mono">{r.total.toFixed(1)}°</div></div>
            <div><div className="stat-label">Vertical FOV</div><div className="stat-value mono">{r.vf.toFixed(1)}°</div></div>
            <svg viewBox="-110 -10 220 120" style={{ width: '100%', height: 130 }}>
              <defs><linearGradient id="fovg" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#ff2d55" stopOpacity={0.6} /><stop offset="100%" stopColor="#ff7a1a" stopOpacity={0.05} /></linearGradient></defs>
              {(() => { const a = (Math.min(r.total, 200) / 2) * (Math.PI / 180); const L = 100; return <path d={`M0,100 L${(-Math.sin(a) * L).toFixed(2)},${(100 - Math.cos(a) * L).toFixed(2)} A${L},${L} 0 ${r.total > 180 ? 1 : 0} 1 ${(Math.sin(a) * L).toFixed(2)},${(100 - Math.cos(a) * L).toFixed(2)} Z`} fill="url(#fovg)" stroke="#ff2d55" /> })()}
              <circle cx={0} cy={100} r={5} fill="#fff" />
            </svg>
          </div>
        </Card>
        <Card hover={false}>
          <CardHead icon={<SlidersHorizontal size={16} />} title="Enter these in-game" />
          <table className="data">
            <thead><tr><th>Sim</th><th>Value</th><th>Notes</th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.sim}><td style={{ fontWeight: 600 }}>{x.sim}</td><td className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>{x.value}</td><td className="dim">{x.note}</td></tr>)}</tbody>
          </table>
          <div className="dim" style={{ fontSize: 12, marginTop: 12, lineHeight: 1.6 }}>A geometrically correct FOV feels slow at first — that's the point. Your brain judges speed and braking distances accurately, which is worth more lap time than a wide view.</div>
        </Card>
      </div>
    </div>
  )
}

function WheelGuide() {
  const items = [
    { t: 'Brake pedal', b: 'Set the brake so 100% is reached at a firm push you can hold — around 70–80% of your maximum leg force. A load cell brake is the single best hardware upgrade for consistency.' },
    { t: 'Seating position', b: 'Elbows slightly bent at the top of the wheel, knees bent at full brake, screen as close as possible with its centre at eye height.' }
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <WheelSetup />
      <T300Fans />
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {items.map((x) => (
          <Card key={x.t} style={{ padding: 18 }}>
            <div style={{ fontWeight: 700 }}>{x.t}</div>
            <div className="muted" style={{ lineHeight: 1.6, fontSize: 13, marginTop: 6 }}>{x.b}</div>
          </Card>
        ))}
      </motion.div>
    </div>
  )
}

function T300Fans() {
  const [st, setSt] = useState<{ detected: boolean; name: string | null; fans: 'on' | 'off' } | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // v1.5.35: never let a missing/failed T300 bridge take down Settings → Wheel & Hardware.
  const refresh = () => Promise.resolve().then(() => api.t300.status()).then(setSt).catch(() => setSt({ detected: false, name: null, fans: 'off' }))
  useEffect(() => { refresh(); const t = setInterval(refresh, 4000); return () => clearInterval(t) }, [])
  if (!st?.detected) return null
  const on = st.fans === 'on'
  const toggle = async () => {
    setBusy(true); setNote(null)
    const r = await api.t300.set(!on)
    setNote(r.ok ? null : r.error ?? 'Could not change the fans.')
    await refresh()
    setBusy(false)
  }
  return (
    <Card hover={false} data-testid="t300-fans">
      <CardHead icon={<Fan size={16} />} title="T300 fans" right={<span className={`chip ${on ? 'green' : ''}`}>{on ? 'On' : 'Off'}</span>} />
      <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55 }}>{st.name}. Start the internal fans so they run whenever the base is powered. Off leaves the wheel on its automatic thermostat.</div>
      <button className="btn primary" style={{ marginTop: 10 }} disabled={busy} onClick={toggle} data-testid="t300-fans-toggle">{on ? 'Stop fans' : 'Start fans'}</button>
      {note && <div className="chip" style={{ marginTop: 8, whiteSpace: 'normal' }}>{note}</div>}
    </Card>
  )
}

function SetupBasics() {
  const openMechanics = useApp((x) => x.openMechanics)
  // v1.4.3 depth parity with Car Mechanics: each row has the "why" and links to the explainers it touches
  const rows: [string, string, string, string[]][] = [
    ['Understeer on entry', 'Soften front anti-roll bar · move brake bias rearward 0.5–1% · reduce front ride height a click', 'Puts more of the work on the front tyres while they are loaded under braking and turn-in.', ['arb', 'brake-bias', 'ride-height']],
    ['Understeer mid-corner', 'Soften front ARB or stiffen rear ARB · more front wing/aero · lower front tyre pressure slightly', 'Mid-corner balance comes mostly from roll stiffness and the aero split; less front roll stiffness or more front downforce lets the front grip more.', ['arb', 'splitter', 'tyre-pressures']],
    ['Oversteer on exit', 'Soften rear ARB · increase TC by 1 · reduce differential power lock · more rear wing', 'On power the rear tyres both drive and corner; less rear roll stiffness, a looser diff or more TC keeps them inside their grip.', ['arb', 'traction-control', 'differential', 'wing']],
    ['Oversteer on entry', 'Brake bias forward · increase diff coast lock · stiffen front ARB', 'Too much rear braking, or a diff that lets the rear wheels run freely off throttle, makes the rear rotate; both changes calm it.', ['brake-bias', 'differential', 'arb']],
    ['Tyres too hot', 'Lower pressures sit cooler but slower to warm; check you\'re not sliding (inputs before setup)', 'Sliding heats tyres far more than pressure does. Pressure changes the contact patch and how quickly the tyre comes in.', ['tyre-temps', 'tyre-pressures']],
    ['Unstable over kerbs', 'Soften bump stiffness / fast bump · raise ride height · softer ARBs', 'Stiff fast bump and low ride height send the kerb strike into the chassis; softer settings let the wheel ride over it.', ['dampers', 'ride-height', 'arb']]
  ]
  return (
    <div className="grid setup-basics-grid" style={{ alignItems: 'start' }}>
      <Card hover={false} data-testid="setup-basics-table">
        <CardHead icon={<Wrench size={16} />} title="Handling problem → setup change" />
        <table className="data">
          <thead><tr><th>Symptom</th><th>Try (one change at a time)</th><th>Why</th><th>Learn</th></tr></thead>
          <tbody>{rows.map(([a, b, why, sys]) => (
            <tr key={a}>
              <td style={{ fontWeight: 600, width: 150 }}>{a}</td>
              <td className="muted" style={{ lineHeight: 1.55 }}>{b}</td>
              <td className="dim" style={{ lineHeight: 1.5, fontSize: 12.5 }}>{why}</td>
              <td><div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{sys.map((id) => { const m = systemById(id); return m ? <button key={id} className="btn ghost sm" style={{ justifyContent: 'flex-start', whiteSpace: 'nowrap' }} onClick={() => openMechanics(id)} data-narrate={`Learn about ${m.name}`}>{m.name.split(' (')[0]} →</button> : null })}</div></td>
            </tr>
          ))}</tbody>
        </table>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>These are common starting directions, not fixed numbers. For per-track and per-car starting points, use Car Mechanics → Setup by track &amp; car.</div>
      </Card>
      <Card>
        <CardHead title="The golden rules" />
        {['Use the default or a “safe” baseline setup for your first 3 months.', 'Driver first: fix inputs before touching the car — the coach tells you which.', 'Change one thing at a time and do 5 laps to judge it.', 'Write down what you changed and the lap-time/consistency effect.', 'Tyre pressures and brake bias are the highest-value, lowest-risk changes.'].map((x, i) => (
          <div key={i} className="row" style={{ gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)', alignItems: 'flex-start' }}>
            <span className="mono" style={{ color: 'var(--accent)' }}>0{i + 1}</span><span style={{ lineHeight: 1.5, fontSize: 13 }}>{x}</span>
          </div>
        ))}
      </Card>
    </div>
  )
}
