import { motion } from 'framer-motion'
import { Activity, Check, Shirt } from 'lucide-react'
import { useMemo, useState } from 'react'
import { UNLOCKS, RACEWEAR, SKIN_TONES, TRAINING_PER_ATTR, buyWear, equip, fmtCr, trainingBonus, trainingMultiplier, trainingXp, type Attr, type WearSlot } from '@shared/career'
import { Card, CardHead, Bar } from '../../components/ui'
import { DriverAvatar } from '../../components/career/art'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useProfileData } from '../../lib/profileData'
import { useCtx } from './ctx'

const SLOTS: { id: WearSlot; label: string }[] = [{ id: 'helmet', label: 'Helmets' }, { id: 'suit', label: 'Race suits' }, { id: 'gloves', label: 'Gloves' }, { id: 'boots', label: 'Boots' }]

/** Driver attributes from real telemetry (Driver Score components + lap conditions), plus a small training bonus. */
export function useAttributes() {
  const { driver, sessions } = useProfileData()
  const st = useCareer((s) => s.st)
  return useMemo(() => {
    const laps = sessions.filter((s) => !s.demo).flatMap((s) => s.laps)
    const wet = laps.filter((l) => (l.conditions?.wetMax ?? 0) >= 0.3 || (l.conditions?.rainMax ?? 0) >= 0.2)
    const longest = Math.max(0, ...sessions.filter((s) => !s.demo).map((s) => s.laps.reduce((a, l) => a + (l.time || 0), 0) / 60))
    const c = driver.components
    const has = driver.sessionsUsed > 0
    const base: Record<Attr, { v: number | null; basis: string }> = {
      pace: { v: has ? c.pace : null, basis: 'Driver Score pace component (your laps vs references)' },
      consistency: { v: has ? c.consistency : null, basis: 'Lap-time spread across your sessions' },
      racecraft: { v: has ? c.racecraft : null, basis: 'Driver Score racecraft component' },
      wet: { v: wet.length >= 3 ? Math.round(50 * (wet.filter((l) => l.valid).length / wet.length) + 0.5 * c.consistency) : null, basis: wet.length >= 3 ? `${wet.length} laps in wet conditions published by the sim` : 'No wet laps recorded yet (only ACC, AMS2 and rF2/LMU publish weather)' },
      fitness: { v: longest > 0 ? Math.min(100, Math.round((longest / 60) * 100)) : null, basis: longest > 0 ? `Longest stint ${Math.round(longest)} min (60 min = 100)` : 'No sessions yet' }
    }
    const bonus = trainingBonus(st)
    return (Object.keys(base) as Attr[]).map((k) => ({ id: k, ...base[k], bonus: bonus[k], total: base[k].v == null ? null : Math.min(100, base[k].v! + bonus[k]) }))
  }, [driver, sessions, st])
}

export function Driver() {
  const { st, act, save } = useCareer()
  const { ask } = useCtx()
  const [slot, setSlot] = useState<WearSlot>('helmet')
  const [tryOn, setTryOn] = useState<string | null>(null)
  const attrs = useAttributes()
  const xp = trainingXp(st)
  const preview = tryOn ? { ...st.avatar, [RACEWEAR.find((w) => w.id === tryOn)!.slot]: tryOn } : st.avatar
  return (
    <div className="grid" style={{ gridTemplateColumns: '330px 1fr', gap: 16 }}>
      <Card hover={false} style={{ padding: 20, textAlign: 'center' }}>
        <div className="eyebrow">Your driver</div>
        <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0' }}><DriverAvatar avatar={preview} size={300} id="drv" pose={tryOn ? 'celebrate' : 'idle'} /></div>
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          {SKIN_TONES.map((t) => <button key={t} onClick={() => save({ ...st, avatar: { ...st.avatar, skin: t } })} aria-label="Skin tone" style={{ width: 22, height: 22, borderRadius: '50%', background: t, border: st.avatar.skin === t ? '2px solid #fff' : '1px solid var(--line)', cursor: 'pointer' }} />)}
        </div>
        <label className="field" style={{ marginTop: 12, textAlign: 'left' }}>Race number
          <input className="input" type="number" min={1} max={99} value={st.avatar.number} onChange={(e) => save({ ...st, avatar: { ...st.avatar, number: Math.max(1, Math.min(99, Number(e.target.value) || 1)) } })} />
        </label>
        <div style={{ marginTop: 14 }}><Credits value={st.credits} /></div>
      </Card>
      <div>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Shirt size={16} />} title="Racewear shop" right={<div className="row" style={{ gap: 6 }}>{SLOTS.map((s) => <button key={s.id} className="btn sm" style={{ borderColor: slot === s.id ? 'var(--accent)' : undefined }} onClick={() => setSlot(s.id)}>{s.label}</button>)}</div>} />
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
            {RACEWEAR.filter((w) => w.slot === slot).map((w) => {
              const own = st.wardrobe.includes(w.id) || (w.price === 0 && !w.unlock)
              const on = st.avatar[slot] === w.id
              if (w.unlock && !own) {
                const u = UNLOCKS.find((x) => x.grants === w.id)
                return (
                  <div key={w.id} style={{ padding: 12, borderRadius: 12, border: '1px dashed var(--line)', background: 'rgba(255,255,255,0.01)' }} data-narrate={`${w.name}, locked. ${u?.hint ?? ''}`}>
                    <div style={{ height: 34, borderRadius: 8, background: '#1a1d27', display: 'grid', placeItems: 'center', color: 'rgba(255,255,255,0.35)', fontWeight: 900 }}>?</div>
                    <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 8 }}>{w.name}</div>
                    <div className="dim" style={{ fontSize: 11 }}>🔒 {u?.hint ?? 'Career unlock'}</div>
                  </div>
                )
              }
              return (
                <motion.button key={w.id} whileHover={{ y: -3 }} onMouseEnter={() => setTryOn(w.id)} onMouseLeave={() => setTryOn(null)} data-narrate={`${w.name}, ${w.price ? fmtCr(w.price) : 'free'}`}
                  onClick={() => own ? act((s) => equip(s.wardrobe.includes(w.id) ? s : { ...s, wardrobe: [...s.wardrobe, w.id] }, slot, w.id), { ok: `${w.name} on.` }) : ask({ title: w.name, price: w.price, balance: st.credits, detail: 'Racewear shows on your driver in the hub, podium and contract scenes.', onConfirm: () => act((s) => buyWear(s, w.id), { celebrate: { kind: 'purchase', title: w.name, sub: 'Looking sharp' } }) })}
                  style={{ padding: 12, borderRadius: 12, border: `1px solid ${on ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                  <div style={{ height: 34, borderRadius: 8, background: w.design === 'chequer' ? `repeating-conic-gradient(${w.primary} 0 25%, ${w.secondary} 0 50%) 0 0/12px 12px` : `linear-gradient(90deg, ${w.primary} 60%, ${w.secondary} 60%)` }} />
                  <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 8 }}>{w.name}</div>
                  <div className="dim mono" style={{ fontSize: 11 }}>{on ? <><Check size={11} /> Wearing</> : own ? (w.unlock ? 'Earned' : 'Owned') : fmtCr(w.price)}</div>
                </motion.button>
              )
            })}
          </div>
        </Card>
        <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
          <CardHead icon={<Activity size={16} />} title="Attributes" right={<span className="dim" style={{ fontSize: 11 }}>From your real telemetry · training adds up to +5 · XP ×{trainingMultiplier(st).toFixed(2)}</span>} />
          {attrs.map((a, i) => (
            <div key={a.id} style={{ padding: '8px 0', borderTop: i ? '1px solid var(--line)' : undefined }}>
              <div className="row spread" style={{ fontSize: 13 }}>
                <b style={{ textTransform: 'capitalize' }}>{a.id}</b>
                <span className="mono">{a.total == null ? '—' : a.total}{a.bonus ? <span style={{ color: 'var(--green)' }}> (+{a.bonus})</span> : null}</span>
              </div>
              <div style={{ margin: '5px 0' }}><Bar value={a.total ?? 0} delay={i * 0.05} /></div>
              <div className="dim" style={{ fontSize: 11 }}>{a.basis} · training XP {xp[a.id]} ({TRAINING_PER_ATTR} per +1)</div>
            </div>
          ))}
          <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>Training XP comes from programme lessons and drills (racecraft/consistency), challenges (pace; wet/endurance ones train wet/fitness) and career practice sessions (fitness). A sim & data room and a trainer boost XP.</div>
        </Card>
      </div>
    </div>
  )
}
