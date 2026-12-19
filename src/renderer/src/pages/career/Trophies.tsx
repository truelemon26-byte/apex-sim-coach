// Trophy cabinet and unlockables: earned trophies (real Commons trophy photos) on lit glass shelves,
// locked ones greyed with a progress hint, and the unlockable liveries, racewear, décor, badges, titles and themes.
import { motion } from 'framer-motion'
import { Lock, Sparkles as SparkIcon, Trophy as TrophyIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  TROPHY_COLOUR, TROPHY_TIERS, TROPHY_TIER_LABEL, UNLOCKS, UNLOCK_KIND_LABEL, careerFacts, isUnlocked, setCosmetic, unlockDone,
  type TrophyTier, type UnlockDef, type UnlockKind
} from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { CareerModeBadge } from '../../components/career/Hardcore'
import { Shine } from '../../components/career/fx'
import { UnlockVisual } from '../../components/career/photos'
import { RaceTrophyModel } from '../../components/career/RaceTrophyModel'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'
import { useCalm } from '../../lib/motion'

const KINDS: UnlockKind[] = ['livery', 'racewear', 'decor', 'badge', 'title', 'theme', 'collectible']

export function Trophies() {
  const { st, act } = useCareer()
  const { go } = useCtx()
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  const facts = useMemo(() => careerFacts(st), [st])
  const [kind, setKind] = useState<UnlockKind>('livery')
  const [hover, setHover] = useState<string | null>(null)
  const at = (id: string) => st.unlocked.find((u) => u.id === id)?.at
  const trophies = UNLOCKS.filter((u) => u.kind === 'trophy')
  const earned = trophies.filter((u) => isUnlocked(st, u.id)).length
  const unlockables = UNLOCKS.filter((u) => u.kind !== 'trophy')
  const totalEarned = st.unlocked.length
  const equipped = (u: UnlockDef) => (u.kind === 'title' ? st.cosmetics.title === u.id : u.kind === 'badge' ? st.cosmetics.badge === u.id : u.kind === 'theme' ? st.cosmetics.theme === u.id : u.kind === 'decor' ? st.cosmetics.decor.includes(u.id) : false)

  // called as a function (not <Item/>) so items aren't remounted on every render
  const item = (u: UnlockDef, i: number, shelf?: boolean) => {
    const got = isUnlocked(st, u.id)
    const p = u.progress(facts)
    return (
      <motion.div key={u.id} initial={{ opacity: 0, y: 24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: reduce ? 0 : 0.04 * i, type: 'spring', stiffness: 140, damping: 16 }}
        whileHover={got && !reduce ? { y: -6, rotateZ: -1.5 } : { y: -2 }} onHoverStart={() => setHover(u.id)} onHoverEnd={() => setHover(null)}
        data-narrate={`${u.name}. ${got ? 'Unlocked' : `Locked. ${u.hint} ${p.have} of ${p.need}`}`}
        style={{ position: 'relative', padding: 12, borderRadius: 14, textAlign: 'center', overflow: 'hidden', background: got ? `radial-gradient(circle at 50% 30%, ${(u.kind === 'trophy' ? TROPHY_COLOUR[u.tier!] : u.colour)}22, rgba(255,255,255,0.02) 70%)` : 'rgba(255,255,255,0.02)', border: `1px solid ${got ? (u.kind === 'trophy' ? TROPHY_COLOUR[u.tier!] : u.colour) + '88' : 'var(--line)'}` }}>
        {got && shelf && !reduce && <motion.div aria-hidden animate={{ opacity: [0.25, 0.6, 0.25] }} transition={{ repeat: Infinity, duration: 3, delay: i * 0.2 }} style={{ position: 'absolute', left: '20%', right: '20%', top: 0, height: 40, background: `radial-gradient(ellipse at 50% 0, ${TROPHY_COLOUR[u.tier!]}55, transparent 70%)` }} />}
        <UnlockVisual def={u} size={shelf ? 96 : 84} locked={!got} />
        {got && hover === u.id && <Shine delay={0} />}
        <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 6 }}>{u.name}</div>
        <div className="dim" style={{ fontSize: 11, minHeight: 28 }}>{got ? u.detail : u.hint}</div>
        {got ? (
          <div style={{ fontSize: 10.5, color: 'var(--green)', marginTop: 4 }}>Unlocked {at(u.id) ? new Date(at(u.id)!).toLocaleDateString('en-GB') : ''}</div>
        ) : (
          <div style={{ marginTop: 6 }}>
            <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <motion.div initial={{ width: 0 }} animate={{ width: `${(p.have / p.need) * 100}%` }} transition={{ duration: reduce ? 0 : 0.9, delay: 0.2 + 0.03 * i }} style={{ height: '100%', background: 'var(--amber)' }} />
            </div>
            <div className="row" style={{ justifyContent: 'center', gap: 4, fontSize: 10.5, marginTop: 4 }}><Lock size={10} /> <span className="mono">{p.have.toLocaleString('en-GB')} / {p.need.toLocaleString('en-GB')}</span></div>
          </div>
        )}
        {got && ['title', 'badge', 'theme', 'decor'].includes(u.kind) && (
          <button className={`btn sm ${equipped(u) ? 'primary' : ''}`} style={{ marginTop: 8 }} onClick={() => act((x) => setCosmetic(x, u.kind as 'title', u.kind === 'decor' ? u.id : equipped(u) ? null : u.id), { ok: equipped(u) ? `${u.name} removed.` : `${u.name} ${u.kind === 'decor' ? 'placed in the garage' : 'equipped'}.` })}>
            {u.kind === 'decor' ? (equipped(u) ? 'Remove from garage' : 'Place in garage') : equipped(u) ? 'Equipped ✓' : 'Equip'}
          </button>
        )}
        {got && (u.kind === 'livery' || u.kind === 'racewear') && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => go(u.kind === 'livery' ? 'garage' : 'driver')}>{u.kind === 'livery' ? 'Apply in garage' : 'Wear it'}</button>}
        {u.kind === 'collectible' && <button className="btn sm" style={{ marginTop: 8 }} data-testid={`unlock-to-collectibles-${u.id}`} onClick={() => go('collectibles')}>{got ? 'View in 3D' : 'Collectibles Room'}</button>}
      </motion.div>
    )
  }

  return (
    <div data-tour="trophies">
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16 }}>
        {[{ k: 'Trophies', v: `${earned} / ${trophies.length}` }, { k: 'Unlockables', v: `${unlockables.filter((u) => isUnlocked(st, u.id)).length} / ${unlockables.length}` }, { k: 'Race trophies (results)', v: String(st.trophies.length) }].map((m, i) => (
          <motion.div key={m.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="card" style={{ padding: 14 }}>
            <div className="stat-label">{m.k}</div><div className="mono" style={{ fontSize: 26, fontWeight: 900 }}>{m.v}</div>
          </motion.div>
        ))}
      </div>
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<TrophyIcon size={16} />} title={<span className="row" style={{ gap: 8 }}>Trophy cabinet <CareerModeBadge compact /></span>} right={<span className="row" style={{ gap: 8 }}><span className="dim" style={{ fontSize: 11 }}>Earned only from real, settled career events · {totalEarned} unlocked in total</span><button className="btn sm primary" data-testid="open-trophy-room" onClick={() => go('trophyroom')}>Open the 3D Trophy Room</button></span>} />
        {TROPHY_TIERS.map((tier: TrophyTier, ti) => (
          <div key={tier} style={{ marginTop: 14 }}>
            <div className="row" style={{ gap: 8, marginBottom: 8 }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: TROPHY_COLOUR[tier], boxShadow: `0 0 10px ${TROPHY_COLOUR[tier]}` }} /><b>{TROPHY_TIER_LABEL[tier]}</b></div>
            {/* glass shelf */}
            <div style={{ position: 'relative', padding: '10px 10px 18px', borderRadius: 14, background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))' }}>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {trophies.filter((u) => u.tier === tier).map((u, i) => item(u, ti * 4 + i, true))}
              </div>
              <div aria-hidden style={{ position: 'absolute', left: 6, right: 6, bottom: 6, height: 6, borderRadius: 3, background: 'linear-gradient(180deg, rgba(180,220,255,0.35), rgba(120,160,200,0.1))', boxShadow: '0 4px 14px rgba(120,180,255,0.15)' }} />
            </div>
          </div>
        ))}
      </Card>
      {st.trophies.length > 0 && (
        <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
          <CardHead icon={<TrophyIcon size={16} />} title="Race and championship trophies" right={<span className="dim" style={{ fontSize: 11 }}>From settled results (Assetto Corsa results or pace targets)</span>} />
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
            {st.trophies.map((t, i) => (
              <motion.div key={t.id} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05, type: 'spring' }} style={{ padding: 12, borderRadius: 14, textAlign: 'center', border: '1px solid var(--line)' }}>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6, width: '100%' }}><RaceTrophyModel trophy={t} size={96} /></div>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>{t.title}</div><div className="dim" style={{ fontSize: 11 }}>{t.detail}</div>{t.hardcore ? <span className="chip red" style={{ fontSize: 9.5, marginTop: 4 }}>Hardcore</span> : st.hardcoreBroken && t.at >= st.hardcoreBroken.at ? <span className="chip amber" style={{ fontSize: 9.5, marginTop: 4 }}>Non-hardcore</span> : null}
              </motion.div>
            ))}
          </div>
        </Card>
      )}
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<SparkIcon size={16} />} title="Unlockables" right={<span className="dim" style={{ fontSize: 11 }}>Never sold — earned from wins, podiums, clean races, titles, licences and milestones</span>} />
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {KINDS.map((k) => {
            const all = unlockables.filter((u) => u.kind === k)
            const got = all.filter((u) => isUnlocked(st, u.id)).length
            return <button key={k} className="btn sm" onClick={() => setKind(k)} style={{ borderColor: kind === k ? 'var(--accent)' : undefined, background: kind === k ? 'rgba(255,45,85,0.14)' : undefined }}>{UNLOCK_KIND_LABEL[k]} <span className="dim">{got}/{all.length}</span></button>
          })}
        </div>
        <motion.div key={kind} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
          {unlockables.filter((u) => u.kind === kind).map((u, i) => item(u, i))}
        </motion.div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }}>Next up: {UNLOCKS.filter((u) => !isUnlocked(st, u.id)).map((u) => ({ u, p: u.progress(facts) })).filter((x) => !unlockDone(x.p)).sort((a, b) => b.p.have / b.p.need - a.p.have / a.p.need).slice(0, 3).map((x) => `${x.u.name} (${x.u.hint})`).join(' · ') || 'everything unlocked!'}</div>
      </Card>
    </div>
  )
}
