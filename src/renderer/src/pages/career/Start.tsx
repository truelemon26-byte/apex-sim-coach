import { motion } from 'framer-motion'
import { Building2, Check, Lock, Warehouse } from 'lucide-react'
import { CAREER_CARS, GARAGES, STARTING_CREDITS, buyGarage, fmtCr, startCareer } from '@shared/career'
import { Card, stagger } from '../../components/ui'
import { DriverAvatar } from '../../components/career/art'
import { GarageScene } from '../../components/career/art'
import { TrackArt } from '../../components/career/media'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'

export function Start() {
  const { st, act } = useCareer()
  const { ask, go } = useCtx()
  const cheapestCar = Math.min(...CAREER_CARS.filter((c) => c.tier === 1).map((c) => c.price))
  if (!st.started) {
    return (
      <Card hover={false} style={{ padding: 30, position: 'relative', overflow: 'hidden' }}>
        <div aria-hidden style={{ position: 'absolute', inset: 0, opacity: 0.35 }}><TrackArt type="club" name="Apex career" width="100%" height="100%" fly id="start-bg" /></div>
        <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,12,20,0.4), rgba(10,12,20,0.92) 45%)' }} />
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '220px 1fr', gap: 30, alignItems: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><DriverAvatar avatar={st.avatar} size={260} id="start" /></div>
        <div>
          <div className="eyebrow">New career</div>
          <h2 style={{ fontSize: 34, margin: '6px 0 10px', letterSpacing: '-0.02em' }}>From lock-up to the big time.</h2>
          <p className="dim" style={{ fontSize: 14, lineHeight: 1.6, maxWidth: 620 }}>
            You start with <b>{fmtCr(STARTING_CREDITS)}</b>. Buy a garage first — nothing else unlocks without one — then a car from the Hot Hatch, Karting, VW Club or Rally dealers.
            The cheapest garage ({fmtCr(GARAGES[0].price)}) plus the cheapest starter car ({fmtCr(cheapestCar)}) leaves {fmtCr(STARTING_CREDITS - GARAGES[0].price - cheapestCar)} change.
            Earn more by racing your real laps against pace targets, passing challenges and programme tests, and keeping sponsors happy.
          </p>
          <div className="row" style={{ gap: 12, marginTop: 18 }}>
            <button className="btn primary" onClick={() => act((s) => startCareer(s), { say: `Welcome to your career. You've got ${STARTING_CREDITS.toLocaleString('en-GB')} Apex Credits. First job: find a garage.` })}>Start my career</button>
            <span className="dim" style={{ fontSize: 12 }}>Apex Credits are fictional — no real money anywhere.</span>
          </div>
        </div>
      </div></Card>
    )
  }
  return (
    <div>
      <Card hover={false} style={{ padding: 22 }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div className="eyebrow">Step 1 of 2</div>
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
              <div style={{ position: 'relative', height: 150, overflow: 'hidden', borderRadius: 12, marginBottom: 10 }} aria-hidden>
                <div style={{ position: 'absolute', left: '50%', top: 0, width: 760, transform: 'translateX(-50%) scale(0.42)', transformOrigin: '50% 0' }}>
                  <GarageScene tier={g.id} slots={g.slots} cars={[]} catalog={[]} facilities={[]} />
                </div>
              </div>
              <div className="row spread"><Icon size={26} color={afford ? 'var(--amber)' : 'var(--text-3)'} />{!afford && <span className="chip"><Lock size={11} /> Later</span>}</div>
              <h3 style={{ margin: '12px 0 4px', fontSize: 20 }}>{g.name}</h3>
              <div className="mono" style={{ fontSize: 22, fontWeight: 900 }}>{fmtCr(g.price)}</div>
              <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5, margin: '8px 0 12px', minHeight: 54 }}>{g.blurb}</div>
              <div className="kv" style={{ fontSize: 12 }}><span>Car bays</span><span>{g.slots} (up to {g.maxSlots})</span><span>Extra bay</span><span>{fmtCr(g.slotPrice)}</span></div>
              <button className="btn primary" style={{ marginTop: 14, width: '100%', justifyContent: 'center' }} disabled={!afford}
                onClick={() => ask({ title: g.name, price: g.price, balance: st.credits, detail: `${g.slots} bay${g.slots > 1 ? 's' : ''}. Unlocks the dealerships, novice licences and a starter set of tyres.`,
                  onConfirm: () => { if (act((s) => buyGarage(s, g.id), { celebrate: { kind: 'garage', title: g.name, sub: 'Keys collected — now pick a car' }, say: `Keys to the ${g.name} are yours. Let's go and find a car.` })) setTimeout(() => go('dealer'), 1400) } })}>
                <Check size={14} /> Buy {g.name}
              </button>
            </Card>
          )
        })}
      </motion.div>
    </div>
  )
}
