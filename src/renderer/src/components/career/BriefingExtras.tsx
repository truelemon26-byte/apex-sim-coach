// v1.5.7 briefing additions: rivals to watch (persona, tell, promoted followers) and the engine-bay notes for this launch.
import { enginePartsNotes, upgradeLaunchFor, personaOf, promotedDriver, stagePower, STYLE_INFO, AGGRESSION_INFO, type OwnedCar, type Season } from '@shared/career'
import { useCareer } from '../../lib/career'
import { PersonaChips } from './rivals'

export function BriefingExtras({ season, own }: { season: Season; own: OwnedCar | null | undefined }) {
  const { st } = useCareer()
  const names = season.rivals.map((r) => r.name)
  const roster = st.rivalRoster.filter((p) => p.series === season.series && names.includes(p.name))
  const watch = [...roster].sort((a, b) => (promotedDriver(st, b.name)?.active ? 1 : 0) - (promotedDriver(st, a.name)?.active ? 1 : 0) || b.rivalry - a.rivalry || b.delta - a.delta).slice(0, 3)
  // v1.5.43: + the upgrade system's launch notes (PI / cap / BoP, philosophy synergy, wear and map, calibration, field R&D)
  const track = season.rounds.find((r) => r.status !== 'done')?.track.type ?? null
  const notes = own ? [...enginePartsNotes(own, stagePower(null, own.stage).restrictorPct), ...upgradeLaunchFor(st, season, { trackType: track }).notes] : []
  if (!watch.length && !notes.length) return null
  return (
    <div data-testid="briefing-personas" style={{ marginTop: 10, padding: 12, borderRadius: 12, border: '1px solid var(--line)' }}>
      {watch.length > 0 && <div className="eyebrow">Rivals to watch</div>}
      {watch.map((p) => { const pr = personaOf(p); return (
        <div key={p.name} style={{ padding: '6px 0', borderTop: '1px solid var(--line)' }}>
          <div className="row spread" style={{ gap: 6, flexWrap: 'wrap' }}><b style={{ fontSize: 13 }}>{p.name}</b><PersonaChips name={p.name} compact /></div>
          <div className="dim" style={{ fontSize: 11.5 }}>{STYLE_INFO[pr.style].tell}. {AGGRESSION_INFO[pr.aggressionType].note}. Weak spot: {pr.weaknesses[0].toLowerCase()}.</div>
        </div>) })}
      {notes.map((n) => <div key={n} style={{ fontSize: 12, marginTop: 6 }}>• {n}</div>)}
    </div>
  )
}
