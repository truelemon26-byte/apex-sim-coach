import { motion } from 'framer-motion'
import { useState } from 'react'
import { Building2, Check, Lock, Route, Skull, Warehouse, Wrench } from 'lucide-react'
import { StepGuide } from '../../components/career/guide'
import { CAREER_CARS, GARAGES, STARTING_CREDITS, buyGarage, fmtCr, startCareer } from '@shared/career'
import { Card, stagger } from '../../components/ui'
import { DriverPhoto, GaragePhoto } from '../../components/career/photos'
import { useApp } from '../../lib/store'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'
import { TryoutLock } from './Tryout'
import { tryoutPending } from '@shared/career'

export function Start() {
  const { st, act } = useCareer()
  const { ask, go } = useCtx()
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  const [hardcore, setHardcore] = useState(true)
  const cheapestCar = Math.min(...CAREER_CARS.filter((c) => c.tier === 1).map((c) => c.price))
  if (!st.started) {
    return (
      <>
      <Card hover={false} style={{ padding: 30, position: 'relative', overflow: 'hidden' }}>
        <div aria-hidden style={{ position: 'absolute', inset: 0, opacity: 0.45 }}><GaragePhoto height={420} /></div>
        <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,12,20,0.4), rgba(10,12,20,0.92) 45%)' }} />
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '220px 1fr', gap: 30, alignItems: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><DriverPhoto name={driverName} photo={st.driverPhoto} size={180} helmet={null} /></div>
        <div>
          <div className="eyebrow">New career</div>
          <h2 style={{ fontSize: 34, margin: '6px 0 10px', letterSpacing: '-0.02em' }}>From lock-up to the big time.</h2>
          <p className="dim" style={{ fontSize: 14, lineHeight: 1.6, maxWidth: 620 }}>
            First, a sponsor try-out: 5 laps of Magione in a loaned Alfa Romeo Giulietta QV. It sets the AI difficulty to your pace and wins your first sponsor.
            Then you have <b>{fmtCr(STARTING_CREDITS)}</b>. Buy a garage — nothing else unlocks without one — then a car from the Hot Hatch, Karting, VW Club or Rally dealers.
            The cheapest garage ({fmtCr(GARAGES[0].price)}) plus the cheapest starter car ({fmtCr(cheapestCar)}) leaves {fmtCr(STARTING_CREDITS - GARAGES[0].price - cheapestCar)} change.
            Career mode runs in Assetto Corsa: every session launches in AC with one click (through Content Manager when installed) and settles from AC's own results. Earn more by racing, passing challenges and programme tests, and keeping sponsors happy.
          </p>
          <div data-testid="start-hardcore" role="radiogroup" aria-label="Career mode" className="row" style={{ gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
            {[{ on: true, title: 'Hardcore (recommended)', body: 'Restarting or quitting a race = DNF: 0 points, no prize. Practice restarts are fine; a qualifying restart sends you to the back. One crash appeal per season.' },
              { on: false, title: 'Standard', body: 'Restarts allowed. The result gets a “restarted” badge and −10% prize per restart (max −30%).' }].map((o) => (
              <button key={String(o.on)} role="radio" aria-checked={hardcore === o.on} className="btn" onClick={() => setHardcore(o.on)}
                style={{ flex: '1 1 260px', textAlign: 'left', display: 'block', padding: '10px 12px', borderColor: hardcore === o.on ? (o.on ? '#ff2d55' : 'var(--accent)') : undefined, background: hardcore === o.on ? (o.on ? 'rgba(255,45,85,0.14)' : 'rgba(255,255,255,0.06)') : undefined }}>
                <div style={{ fontWeight: 800, display: 'flex', gap: 6, alignItems: 'center' }}>{o.on && <Skull size={14} />}{o.title}{hardcore === o.on && <Check size={14} />}</div>
                <div className="dim" style={{ fontSize: 12, marginTop: 4, lineHeight: 1.45, whiteSpace: 'normal' }}>{o.body}</div>
              </button>
            ))}
          </div>
          <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>You can change this later in Settings. Switching Hardcore off mid-career marks the career non-hardcore for good.</div>
          <div className="row" style={{ gap: 12, marginTop: 14 }}>
            <button className="btn primary" onClick={() => act((s) => startCareer(s, undefined, { hardcore, tryout: true, nationality: useApp.getState().profile.nationality }), { say: `Welcome to your career. You've got ${STARTING_CREDITS.toLocaleString('en-GB')} Apex Credits. First job: the sponsor try-out.` })}>Start my career</button>
            <span className="dim" style={{ fontSize: 12 }}>Apex Credits are fictional — no real money anywhere.</span>
          </div>
        </div>
      </div></Card>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 16, marginTop: 16 }}>
        <StepGuide testid="career-how" icon={<Route size={16} />} title="How your career works" steps={[
          <><b>Sponsor try-out.</b> 5 laps at Magione in the Giulietta QV. Your pace, consistency and clean laps set the AI difficulty and your first sponsor.</>,
          <><b>Garage.</b> Buy a lock-up first. Every car needs a bay, and you can buy more bays or trade up later.</>,
          <><b>First car.</b> Choose a Hot Hatch, Kart, VW Club or Rally starter. Each series races on its own kind of track: hot hatches on street and club circuits, rally on stages.</>,
          <><b>Seasons in Assetto Corsa.</b> Every practice, qualifying, race and stage launches in AC with the car, track, AI field and weather set for you. Results come back from AC’s own results file.</>,
          <><b>Money and progress.</b> Prize money, sponsors and challenges pay for upgrades, liveries, racewear, licences, entry fees and travel. Licences unlock faster series, up to GT and prototypes.</>,
          <><b>Rivals and trophies.</b> Named AI rivals with their own pace remember you between races and challenge you. Trophies and unlockables are revealed as you go.</>
        ]} />
        <StepGuide testid="career-needs" icon={<Wrench size={16} />} title="What you need" steps={[
          <>Assetto Corsa on this PC. Content Manager is recommended and is used automatically when it’s installed.</>,
          <>Your AC cars and tracks scanned (Settings → Track folders). Apex only offers events with content you have installed, and the Dealership lists free mods for each series.</>,
          <>Steam running, if you launch AC without Content Manager.</>
        ]} />
      </div>
      </>
    )
  }
  return (
    <div>
      {tryoutPending(st) && <div style={{ marginBottom: 14 }}><TryoutLock what="The garage is" /></div>}
      <Card hover={false} style={{ padding: 22 }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="eyebrow">{st.tryout ? 'Step 2 of 3' : 'Step 1 of 2'}</div>
          <h2 style={{ fontSize: 26, margin: '4px 0 6px' }}>Buy your first garage</h2>
          <div className="dim" style={{ fontSize: 13 }}>Every car needs a bay. You can trade up later (50% of the old garage price comes back).</div>
        </div>
        <Credits value={st.credits} big />
      </div></Card>
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 16 }}>
        {GARAGES.map((g, i) => {
          const afford = st.credits >= g.price
          const Icon = i === 0 ? Warehouse : Building2
          return (
            <Card key={g.id} style={{ padding: 20, opacity: afford ? 1 : 0.6 }} data-narrate={`${g.name}, ${fmtCr(g.price)}`}>
              <div style={{ marginBottom: 10 }}><GaragePhoto height={150} tier={g.id}><div style={{ position: 'absolute', left: 12, bottom: 10, fontWeight: 900, fontSize: 13 }}>{g.slots} bay{g.slots > 1 ? 's' : ''}</div></GaragePhoto></div>
              <div className="row spread"><Icon size={26} color={afford ? 'var(--amber)' : 'var(--text-3)'} />{!afford && <span className="chip"><Lock size={11} /> Later</span>}</div>
              <h3 style={{ margin: '12px 0 4px', fontSize: 20 }}>{g.name}</h3>
              <div className="mono" style={{ fontSize: 22, fontWeight: 900 }}>{fmtCr(g.price)}</div>
              <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5, margin: '8px 0 12px', minHeight: 54 }}>{g.blurb}</div>
              <div className="kv" style={{ fontSize: 12 }}><span>Car bays</span><span>{g.slots} (up to {g.maxSlots})</span><span>Extra bay</span><span>{fmtCr(g.slotPrice)}</span></div>
              <button className="btn primary" style={{ marginTop: 14, width: '100%', justifyContent: 'center' }} disabled={!afford} title={afford ? undefined : `You need ${fmtCr(g.price - st.credits)} more. Start with the ${GARAGES[0].name} and trade up later.`}
                onClick={() => ask({ title: g.name, price: g.price, balance: st.credits, detail: `${g.slots} bay${g.slots > 1 ? 's' : ''}. Unlocks the dealerships, novice licences and a starter set of tyres.`,
                  onConfirm: () => { if (act((s) => buyGarage(s, g.id), { celebrate: { kind: 'garage', title: g.name, sub: 'Keys collected — now pick a car' }, say: `Keys to the ${g.name} are yours. Let's go and find a car.` })) setTimeout(() => go('dealer'), 1400) } })}>
                {afford ? <><Check size={14} /> Buy {g.name}</> : <><Lock size={14} /> Need {fmtCr(g.price - st.credits)} more</>}
              </button>
            </Card>
          )
        })}
      </motion.div>
    </div>
  )
}
