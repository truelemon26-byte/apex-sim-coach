// v1.4.6/1.4.7/1.4.9 Career → Helmets: eleven tier-locked helmet liveries (six Blender originals + Liam's five Meshy helmets) (original Blender renders + interactive 3D models). Buy with career credits, equip one,
// drag the 3D helmet to look all round it, or snap to three-quarter / side / rear. Locked designs say exactly what unlocks them.
import { Check, Lock, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { HELMET_LIVERIES, HELMET_VIEWS, buyHelmet, equipHelmet, fmtCr, helmetById, helmetStatus, helmetUnlock, type HelmetLiveryDef, type HelmetView } from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { HelmetImage, VIEW_LABEL } from '../../components/career/helmet'
import { HelmetViewer } from '../../components/career/HelmetViewer'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'

export function Helmets() {
  const { st, act } = useCareer()
  const { ask, sel: picked } = useCtx()
  const [sel, setSel] = useState<string>(helmetById(picked)?.id ?? st.helmets.equipped ?? HELMET_LIVERIES[0]!.id)
  const [view, setView] = useState<HelmetView | null>('hero')
  const def = helmetById(sel) ?? HELMET_LIVERIES[0]!
  const status = helmetStatus(st, def.id)
  const check = helmetUnlock(st, def)
  const buy = (h: HelmetLiveryDef) => ask({ title: `${h.name} · ${h.tier} helmet`, price: h.price, balance: st.credits, detail: 'A helmet livery for your driver. Shown on your driver card and race-weekend presentation; it is cosmetic and doesn’t change your pace.',
    onConfirm: () => act((s) => buyHelmet(s, h.id), { celebrate: { kind: 'purchase', title: h.name, sub: `${h.tier} helmet livery`, colour: h.accent } }) })
  const equip = (h: HelmetLiveryDef) => act((s) => equipHelmet(s, h.id), { ok: `${h.name} fitted.` })
  const action = (h: HelmetLiveryDef, big = false) => {
    const s = helmetStatus(st, h.id)
    const cls = `btn ${big ? '' : 'sm'}`
    if (s === 'equipped') return <button className={cls} disabled data-testid={`helmet-state-${h.id}`}><Check size={13} /> Equipped</button>
    if (s === 'owned') return <button className={`${cls} primary`} onClick={() => equip(h)} data-testid={`helmet-equip-${h.id}`}>Equip</button>
    if (s === 'available') return <button className={`${cls} primary`} onClick={() => buy(h)} data-testid={`helmet-buy-${h.id}`}><ShoppingCart size={13} /> Buy · {fmtCr(h.price)}</button>
    return <button className={cls} disabled data-testid={`helmet-locked-${h.id}`} title={h.unlockText}><Lock size={13} /> Locked</button>
  }
  return (
    <div data-testid="helmet-shop">
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<ShoppingCart size={16} />} title="Helmet shop" right={<Credits value={st.credits} />} />
        <div className="grid" style={{ gridTemplateColumns: 'minmax(320px, 1.4fr) 1fr', gap: 20, alignItems: 'start' }}>
          <div>
            <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: `1px solid ${def.accent}55` }}>
              <HelmetViewer id={def.id} view={view} locked={status === 'locked'} onViewChange={setView} onOrbit={() => setView(null)} />
              {status === 'locked' && <div data-testid="helmet-lock-badge" style={{ position: 'absolute', left: 12, top: 12 }} className="chip amber"><Lock size={11} /> Locked</div>}
            </div>
            <div className="row" role="tablist" aria-label="Helmet view" style={{ gap: 6, marginTop: 10 }}>
              {HELMET_VIEWS.map((v) => (
                <button key={v} role="tab" aria-selected={view === v} className="btn sm" data-testid={`helmet-view-${v}`} onClick={() => setView(v)} style={{ borderColor: view === v ? def.accent : undefined, background: view === v ? `${def.accent}22` : undefined }}>{VIEW_LABEL[v]}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="eyebrow" style={{ color: def.accent }}>{def.tier} livery</div>
            <div style={{ fontWeight: 900, fontSize: 28, letterSpacing: '-0.02em', margin: '2px 0 6px' }} data-testid="helmet-name">{def.name}</div>
            <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>{def.blurb}</div>
            <div className="dim" style={{ fontSize: 12, marginTop: 8 }} data-testid="helmet-credit">{def.credit ?? 'Every livery carries the Apex Sim Coach visor strip and your LG badge.'}</div>
            <div className="kv" style={{ fontSize: 13, marginTop: 14 }}>
              <span>Price</span><span className="mono">{def.price ? fmtCr(def.price) : 'Free'}</span>
              <span>Unlocks</span><span>{def.unlockText}</span>
              <span>Your progress</span><span style={{ color: check.ok ? 'var(--green)' : 'var(--amber, #ffb020)' }}>{check.have}</span>
              <span>Status</span><span data-testid="helmet-status">{status === 'equipped' ? 'Equipped' : status === 'owned' ? 'Owned' : status === 'available' ? 'Available to buy' : 'Locked'}</span>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 16 }}>{action(def, true)}</div>
            {status === 'locked' && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>To unlock this livery: {def.unlockText.charAt(0).toLowerCase() + def.unlockText.slice(1)}. Check the Licence centre for what each licence needs.</div>}
            {status === 'available' && st.credits < def.price && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>You need {fmtCr(def.price - st.credits)} more credits. Prize money from race weekends adds up quickly.</div>}
          </div>
        </div>
      </Card>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12, marginTop: 16 }}>
        {HELMET_LIVERIES.map((h) => {
          const s = helmetStatus(st, h.id)
          return (
            <Card key={h.id} hover={false} style={{ padding: 12, borderColor: sel === h.id ? h.accent : undefined }} data-testid={`helmet-card-${h.id}`} data-status={s}>
              <button onClick={() => setSel(h.id)} aria-label={`Show ${h.name}`} aria-pressed={sel === h.id} style={{ display: 'block', width: '100%', padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', color: 'inherit' }}>
                <HelmetImage id={h.id} width="100%" locked={s === 'locked'} />
                <div className="row spread" style={{ marginTop: 8 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: h.accent }}>{h.tier}</span>
                  <span className="mono dim" style={{ fontSize: 12 }}>{h.price ? fmtCr(h.price) : 'Free'}</span>
                </div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>{h.name}</div>
                <div className="dim" style={{ fontSize: 11.5, minHeight: 28 }}>{s === 'locked' ? `Locked · ${h.unlockText}` : s === 'equipped' ? 'Equipped' : s === 'owned' ? 'Owned' : h.unlockText}</div>
              </button>
              <div style={{ marginTop: 8 }}>{action(h)}</div>
            </Card>
          )
        })}
      </div>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 12, lineHeight: 1.5 }}>
        Six original designs on a GT3 helmet model built in Blender (cards show renders; the big view is a live 3D model), with no real-world brands or drivers, plus the Iridium Charger, a helmet Liam made in Meshy whose paint carries real sponsor marks (personal use). The helmet is cosmetic inside Apex Sim Coach and isn’t added to Assetto Corsa itself.
        Liveries unlock from real career milestones only (practice or FIXTURE results never count).
      </div>
    </div>
  )
}
