// v1.5.7 briefing additions: rivals to watch (persona, tell, promoted followers) and the engine-bay notes for this launch.
import { motion } from 'framer-motion'
import { enginePartsNotes, upgradeLaunchFor, personaOf, promotedDriver, stagePower, STYLE_INFO, AGGRESSION_INFO, type OwnedCar, type Season } from '@shared/career'
import { useCareer } from '../../lib/career'
import { useCalm } from '../../lib/motion'
import { initialsOf } from './photos'
import { PersonaChips } from './rivals'

export function BriefingExtras({ season, own }: { season: Season; own: OwnedCar | null | undefined }) {
  const { st } = useCareer()
  const calm = useCalm()
  const names = season.rivals.map((r) => r.name)
  const roster = st.rivalRoster.filter((p) => p.series === season.series && names.includes(p.name))
  const watch = [...roster].sort((a, b) => (promotedDriver(st, b.name)?.active ? 1 : 0) - (promotedDriver(st, a.name)?.active ? 1 : 0) || b.rivalry - a.rivalry || b.delta - a.delta).slice(0, 3)
  // v1.5.43: + the upgrade system's launch notes (PI / cap / BoP, philosophy synergy, wear and map, calibration, field R&D)
  const track = season.rounds.find((r) => r.status !== 'done')?.track.type ?? null
  const notes = own ? [...enginePartsNotes(own, stagePower(null, own.stage).restrictorPct), ...upgradeLaunchFor(st, season, { trackType: track }).notes] : []
  if (!watch.length && !notes.length) return null
  return (
    <div data-testid="briefing-personas" style={{ marginTop: 12 }}>
      {watch.length > 0 && <div className="eyebrow">Rivals to watch</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginTop: 8 }}>
        {watch.map((p, i) => {
          const pr = personaOf(p)
          return (
            <motion.div key={p.name} initial={calm ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: calm ? 0 : i * 0.07 }}
              style={{ padding: 10, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <div aria-hidden style={{ width: 36, height: 36, borderRadius: 10, display: 'grid', placeItems: 'center', fontWeight: 900, background: 'linear-gradient(160deg, #1a1f2c, #0b0d13)', border: '1px solid rgba(255,255,255,0.08)' }}>{initialsOf(p.name)}</div>
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 13 }}>{p.name}</b>
                  <div className="dim" style={{ fontSize: 11 }}>{STYLE_INFO[pr.style].label} · {AGGRESSION_INFO[pr.aggressionType].label}</div>
                </div>
              </div>
              <div style={{ marginTop: 6 }}><PersonaChips name={p.name} compact /></div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 6, lineHeight: 1.4 }} title={`${STYLE_INFO[pr.style].tell}. ${AGGRESSION_INFO[pr.aggressionType].note}.`}>Weak spot: {pr.weaknesses[0].toLowerCase()}.</div>
            </motion.div>
          )
        })}
      </div>
      {notes.length > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
          {notes.map((n) => <span key={n} className="chip" title={n} style={{ fontSize: 10.5, whiteSpace: 'normal', maxWidth: '100%' }}>{n.split(/(?<=\.)\s/)[0]}</span>)}
        </div>
      )}
    </div>
  )
}
