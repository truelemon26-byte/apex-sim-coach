import { motion } from 'framer-motion'
import { Award, Briefcase, Handshake, Trophy } from 'lucide-react'
import { SPONSORS, TEAMS, dropSponsor, fmtCr, licenceGrade, signSponsor, signTeam, teamOffers } from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { DriverPhoto, TrophyPhoto } from '../../components/career/photos'
import { TrophyStill } from '../../components/career/trophies'
import { trophyModelFor } from '@shared/career'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'

export function Team() {
  const { st, act } = useCareer()
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  const offers = teamOffers(st)
  const team = st.team ? TEAMS.find((t) => t.id === st.team!.id) : null
  return (
    <div>
      <div className="grid" data-tour="sponsors" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Handshake size={16} />} title="Sponsors" right={<span className="dim" style={{ fontSize: 11 }}>Up to 2 at once · retainer paid per round entered</span>} />
          {SPONSORS.map((s) => {
            const on = st.sponsors.find((x) => x.id === s.id)
            return (
              <div key={s.id} style={{ padding: 12, borderRadius: 12, marginTop: 8, border: `1px solid ${on ? s.colour : 'var(--line)'}`, background: on ? `${s.colour}14` : 'rgba(255,255,255,0.02)' }}>
                <div className="row spread"><b style={{ color: s.colour }}>{s.name}</b><span className="mono" style={{ fontSize: 12 }}>{fmtCr(s.retainer)}/round</span></div>
                {s.objectives.map((o) => <div key={o.id} className="row spread" style={{ fontSize: 12, marginTop: 4 }}><span>{on?.met.includes(o.id) ? '✓ ' : ''}{o.label}</span><span className="mono dim">+{fmtCr(o.pay)}</span></div>)}
                <button className="btn sm" style={{ marginTop: 8 }} onClick={() => act((x) => (on ? dropSponsor(x, s.id) : signSponsor(x, s.id)), { ok: on ? `${s.name} dropped.` : undefined, celebrate: on ? undefined : { kind: 'sponsor', who: s.name, colour: s.colour, title: `${s.name} signed`, sub: `${fmtCr(s.retainer)} per round entered + objective bonuses` }, say: on ? undefined : `${s.name} are on board. Hit their objectives and they pay out.` })}>{on ? 'Drop' : 'Sign'}</button>
              </div>
            )
          })}
        </Card>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Briefcase size={16} />} title="Teams & contracts" right={<span className="dim" style={{ fontSize: 11 }}>Licence grade {licenceGrade(st)}</span>} />
          {team && (
            <div className="row" style={{ gap: 14, padding: 12, borderRadius: 12, background: `${team.colour}14`, border: `1px solid ${team.colour}` }}>
              <DriverPhoto name={driverName} photo={st.driverPhoto} size={90} />
              <div><div className="eyebrow">Under contract</div><b style={{ fontSize: 17 }}>{team.name}</b><div className="dim" style={{ fontSize: 12 }}>{fmtCr(team.salary)}/round{team.coversEntry ? ' · entry fees covered' : ''}<br />Clause: {team.clause}</div></div>
            </div>
          )}
          {TEAMS.map((t) => {
            const offered = offers.some((o) => o.id === t.id)
            return (
              <motion.div key={t.id} whileHover={{ x: 3 }} style={{ padding: 12, borderRadius: 12, marginTop: 8, border: '1px solid var(--line)', opacity: offered || st.team?.id === t.id ? 1 : 0.55 }}>
                <div className="row spread"><b style={{ color: t.colour }}>{t.name}</b><span className="mono" style={{ fontSize: 12 }}>{fmtCr(t.salary)}/round</span></div>
                <div className="dim" style={{ fontSize: 11.5 }}>Needs licence grade {t.minGrade} · {t.clause}</div>
                {st.team?.id !== t.id && <button className="btn sm" style={{ marginTop: 6 }} disabled={!offered} title={offered ? undefined : `Offers come after 4 real (non-FIXTURE) race results, with licence grade ${t.minGrade}+ and an average finish of P${t.minGrade >= 3 ? 4 : 7} or better over your last 8 races.`} onClick={() => act((x) => signTeam(x, t.id), { celebrate: { kind: 'sponsor', who: t.name, colour: t.colour, title: `Signed for ${t.name}`, sub: t.clause }, say: `Contract signed with ${t.name}.` })}>{offered ? 'Sign contract' : 'No offer yet'}</button>}
              </motion.div>
            )
          })}
        </Card>
      </div>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Trophy size={16} />} title="Trophy room" />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
          {st.trophies.map((t, i) => (
            <motion.div key={t.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.05 }} style={{ padding: 14, borderRadius: 14, textAlign: 'center', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}>{trophyModelFor(t.id) ? <TrophyStill still={trophyModelFor(t.id)!.still} alt={t.title} size={80} /> : <TrophyPhoto tier={t.tier} seed={t.id} size={80} />}</div>
              <div style={{ fontWeight: 800, fontSize: 13, marginTop: 6 }}>{t.title}</div>
              <div className="dim" style={{ fontSize: 11 }}>{t.detail}</div>
            </motion.div>
          ))}
          {!st.trophies.length && <div className="dim" style={{ fontSize: 13 }}>Empty shelves — podiums and championships land here.</div>}
        </div>
      </Card>
    </div>
  )
}
