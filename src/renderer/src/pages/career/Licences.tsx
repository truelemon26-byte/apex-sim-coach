import { motion } from 'framer-motion'
import { Check, Lock, ShieldCheck } from 'lucide-react'
import { LICENCES, buildLicenceDocument, buyLicence, fmtCr, licenceProgress } from '@shared/career'
import { OfficialLicenceDocument } from '../../components/career/OfficialDocument'
import { Card, CardHead } from '../../components/ui'
import { LicenceCard } from '../../components/career/fx'
import { LicenceModelPreview } from '../../components/career/LicenceModelPreview'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { useChallenges } from '../../lib/challenges'
import { licenceCtx, useCtx } from './ctx'

export function Licences() {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const driverName = useApp((s) => s.profile.name)
  const ch = useChallenges((s) => s.st)
  const progress = useApp((s) => s.progress)
  const ctx = licenceCtx(ch, progress)
  const held = LICENCES.filter((l) => st.licences.includes(l.id)).length
  return (
    <div>
    <OfficialLicenceDocument doc={buildLicenceDocument(st, driverName)} />
    <div className="card" data-tour="licences" style={{ padding: '22px 26px', marginBottom: 16, background: 'linear-gradient(120deg, rgba(34,211,238,0.10), rgba(10,12,20,0.6) 60%)' }}>
      <div className="eyebrow">FIA / Motorsport UK · Competition Licences</div>
      <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: '-0.035em', lineHeight: 1 }}>Licence Centre</div>
      <div className="row" style={{ gap: 18, marginTop: 10, fontSize: 13 }}><span><b className="mono" style={{ fontSize: 20 }}>{held}</b> / {LICENCES.length} held</span><span><b className="mono" style={{ fontSize: 20 }}>{ctx.programmeTests}</b> programme tests</span><span><b className="mono" style={{ fontSize: 20 }}>{ctx.challenges}</b> challenge stages</span></div>
      <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>Tests are the Challenge ladder stages and programme tests — each one launches in Assetto Corsa from the Challenge page.</div>
    </div>
    {st.licences.length > 0 && (
      <div style={{ marginBottom: 16 }}>
        <div className="eyebrow" style={{ marginBottom: 8 }}>Your licence wallet</div>
        <div className="row" style={{ gap: 0, paddingLeft: 10, overflowX: 'auto', paddingBottom: 10 }}>
          {LICENCES.filter((l) => st.licences.includes(l.id)).map((l, i) => (
            <motion.div key={l.id} initial={{ opacity: 0, y: 40, rotate: -8 }} animate={{ opacity: 1, y: 0, rotate: (i - 1) * 2 }} transition={{ delay: 0.1 * i, type: 'spring', stiffness: 120, damping: 14 }} whileHover={{ y: -14, rotate: 0, zIndex: 5 }} style={{ marginLeft: i ? -150 : 0, position: 'relative' }}>
              <LicenceCard l={l} name={driverName || 'Driver'} number={st.avatar.number} issued={st.ledger.find((e) => e.kind === 'licence' && e.label.includes(l.name))?.at ?? st.startedAt ?? undefined} />
            </motion.div>
          ))}
        </div>
      </div>
    )}
    <LicenceModelPreview />
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {(['circuit', 'rally'] as const).map((path) => (
        <Card key={path} hover={false} style={{ padding: 18 }}>
          <CardHead icon={<ShieldCheck size={16} />} title={path === 'circuit' ? 'Circuit licences' : 'Rally licences'} right={<span className="dim" style={{ fontSize: 11 }}>Fictional Apex ladder</span>} />
          {LICENCES.filter((l) => l.path === path).map((l, i) => {
            const held = st.licences.includes(l.id)
            const p = licenceProgress(st, l, ctx)
            return (
              <motion.div key={l.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}
                style={{ padding: 14, borderRadius: 14, marginTop: 10, border: `1px solid ${held ? 'var(--green)' : p.ok ? 'var(--accent)' : 'var(--line)'}`, background: held ? 'rgba(53,242,154,0.06)' : 'rgba(255,255,255,0.02)' }}>
                <div className="row spread">
                  <div><b style={{ fontSize: 15 }}>{l.name}</b><div className="dim" style={{ fontSize: 11.5 }}>Up to tier {l.eventTier} events · {l.blurb}</div></div>
                  {held ? <span className="chip green"><Check size={11} /> Held</span> : <span className="mono" style={{ fontWeight: 800 }}>{l.price ? fmtCr(l.price) : 'Free'}</span>}
                </div>
                {!held && (
                  <>
                    <div style={{ display: 'grid', gap: 4, marginTop: 10 }}>
                      {p.rows.map((r) => <div key={r.label} className="row spread" style={{ fontSize: 12 }}><span className="row" style={{ gap: 6 }}>{r.ok ? <Check size={12} color="var(--green)" /> : <Lock size={12} color="var(--text-3)" />}{r.label}</span><span className="mono dim">{Math.min(r.have, r.need)}/{r.need}</span></div>)}
                    </div>
                    <button className="btn primary sm" style={{ marginTop: 10 }} disabled={!p.ok || st.credits < l.price} title={!p.ok ? `Still needed: ${p.rows.filter((r) => !r.ok).map((r) => r.label).join(', ')}` : st.credits < l.price ? `You need ${fmtCr(l.price - st.credits)} more.` : undefined}
                      onClick={() => ask({ title: l.name, price: l.price, balance: st.credits, detail: `Lets you enter tier ${l.eventTier} events.`, cta: 'Apply', onConfirm: () => act((s) => buyLicence(s, l.id, ctx), { celebrate: { kind: 'licence', licenceId: l.id, title: l.name, sub: `Tier ${l.eventTier} events unlocked` }, say: `Licence granted. ${l.name}. Well earned.` }) })}>
                      {!p.ok ? 'Requirements not met' : st.credits < l.price ? `Need ${fmtCr(l.price - st.credits)} more` : 'Apply'}
                    </button>
                  </>
                )}
              </motion.div>
            )
          })}
        </Card>
      ))}
      <div className="dim" style={{ fontSize: 11.5, gridColumn: '1 / -1' }}>Progress counts your real Challenge ladder: {ctx.programmeTests} programme tests (gate tests or Academy module exams) and {ctx.challenges} stages passed. Clean races and rally stages count career events. Touring, Junior Formula and LMP3 need the Club licence (FIA Grade C); GT4, GT3, LMP2, F3 and F2 need National (FIA Grade B); Endurance Hypercar and F1 need International (FIA Grade A / Super Licence).</div>
    </div>
    </div>
  )
}
