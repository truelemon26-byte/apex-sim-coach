// Phase 2 (A5): Career → Hall of Fame. Retired careers are archived in hall-of-fame.json (apart from career.json and
// the save slots), so starting a fresh career never loses them. Retiring always asks first and backs the career up.
import { useEffect, useState } from 'react'
import { Award, Crown, Flag, Medal } from 'lucide-react'
import { Card, CardHead } from '../../components/ui'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { useCalm } from '../../lib/motion'
import { academyOf } from '@shared/programme/academy'
import { buildHallEntry, careerSpan, retireBlocker, type HallEntry } from '@shared/career/hallOfFame'
import { emptyCareer } from '@shared/career/engine'
import { fmtCr } from '@shared/career'
import { useDialogA11y } from '../../lib/a11yDialog'

export function HallOfFame() {
  const st = useCareer((x) => x.st)
  const replace = useCareer((x) => x.replace)
  const setToast = useCareer((x) => x.setToast)
  const profile = useApp((x) => x.profile)
  const progress = useApp((x) => x.progress)
  const calm = useCalm()
  const [entries, setEntries] = useState<HallEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    api.hall?.get?.().then((r) => { if (!live) return; if (r?.ok) setEntries(r.value.entries); else { setEntries([]); setError(r?.error ?? 'The Hall of Fame could not be read.') } }).catch(() => live && setEntries([]))
    return () => { live = false }
  }, [])

  const blocker = retireBlocker(st)
  const retire = async () => {
    setBusy(true)
    try {
      const ac = academyOf(progress)
      const entry = buildHallEntry(st, { driverName: profile.name || 'Driver', nationality: profile.nationality, academy: { graduated: !!ac.graduatedAt, examsPassed: Object.values(ac.exams).filter((e) => e.passed).length } })
      const r = await api.hall?.add?.(entry)
      if (!r?.ok) { setError(r?.error ?? 'Retirement failed.'); return }
      setEntries(r.value.entries)
      const fresh = emptyCareer()
      await api.saves?.adopt?.(fresh)
      await replace(fresh)
      setToast(`${entry.driverName} retired. The career is in the Hall of Fame; a backup was saved first.`, 'ok')
      setConfirm(false)
    } finally { setBusy(false) }
  }

  return (
    <div data-testid="hall-of-fame">
      <Card hover={false}>
        <CardHead icon={<Crown size={16} />} title="Hall of Fame" right={entries ? <span className="chip">{entries.length} retired career{entries.length === 1 ? '' : 's'}</span> : undefined} />
        <p className="dim" style={{ marginTop: 0 }}>Every retired career is kept here for good, separately from your save slots. Starting a fresh career never removes an entry.</p>
        {error && <p role="alert" style={{ color: 'var(--accent)' }}>{error}</p>}
        {st.started && (
          <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn" disabled={!!blocker || busy} onClick={() => setConfirm(true)} data-testid="hall-retire">Retire this career…</button>
            {blocker && <span className="dim" style={{ fontSize: 13 }}>{blocker}</span>}
          </div>
        )}
      </Card>

      {entries === null && <p className="dim" style={{ marginTop: 18 }}>Loading…</p>}
      {entries && entries.length === 0 && <Card hover={false} style={{ marginTop: 18 }}><p className="dim" style={{ margin: 0 }} data-testid="hall-empty">No retired careers yet. When you retire a career, its seasons, wins, titles, trophies, licences and story are archived here.</p></Card>}
      {entries && entries.map((e) => <HallCard key={e.id} e={e} />)}

      {confirm && <RetireDialog calm={calm} busy={busy} name={profile.name || 'Driver'} onCancel={() => setConfirm(false)} onConfirm={retire} />}
    </div>
  )
}

function RetireDialog({ name, busy, calm, onCancel, onConfirm }: { name: string; busy: boolean; calm: boolean; onCancel: () => void; onConfirm: () => void }) {
  const ref = useDialogA11y<HTMLDivElement>(onCancel)
  return (
    <div className="modal-backdrop" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'grid', placeItems: 'center', zIndex: 80 }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="retire-title" aria-describedby="retire-desc" className="card" style={{ maxWidth: 480, padding: 22, transition: calm ? 'none' : undefined }} data-testid="hall-retire-dialog">
        <h2 id="retire-title" style={{ marginTop: 0 }}>Retire {name}?</h2>
        <p id="retire-desc">This career moves to the Hall of Fame and a fresh career starts from scratch: credits, garage, cars, licences and the storyline are reset. A backup of the current career is saved first (Settings → Career → Backups), and your other save slots are not touched.</p>
        <div className="row" style={{ gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onCancel} disabled={busy}>Keep racing</button>
          <button className="btn" onClick={onConfirm} disabled={busy} data-testid="hall-retire-confirm">{busy ? 'Retiring…' : 'Retire and archive'}</button>
        </div>
      </div>
    </div>
  )
}

function HallCard({ e }: { e: HallEntry }) {
  const span = careerSpan(e)
  const champ = e.seasons.filter((s) => s.champion)
  return (
    <Card hover={false} style={{ marginTop: 18 }} data-testid="hall-entry">
      <CardHead icon={<Award size={16} />} title={`${e.driverName}${e.nationality ? ` · ${e.nationality}` : ''}`} right={span ? <span className="chip">{span}</span> : undefined} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
        <Stat label="Seasons" value={e.seasons.length} /><Stat label="Races" value={e.races} /><Stat label="Wins" value={e.wins} /><Stat label="Podiums" value={e.podiums} />
        <Stat label="Poles" value={e.poles} /><Stat label="Championships" value={e.championships} /><Stat label="Trophies" value={e.trophies.total} />{e.collectibles && <Stat label="Rare collectibles" value={`${e.collectibles.earned.length} / ${e.collectibles.total}`} />}<Stat label="Total earnings" value={fmtCr(e.totalEarnings)} />
      </div>
      {champ.length > 0 && <p style={{ marginBottom: 0 }}><Medal size={14} /> Champion: {champ.map((s) => `${s.seriesName} (season ${s.number})`).join(', ')}</p>}
      <p style={{ marginBottom: 0, fontSize: 13 }}><Flag size={13} /> Licences: {e.licences.length ? e.licences.join(', ') : 'none'} · Academy: {e.academy.graduated ? 'graduated' : `${e.academy.examsPassed} module exam${e.academy.examsPassed === 1 ? '' : 's'} passed`}</p>
      {e.nemesis && <p style={{ marginBottom: 0, fontSize: 13 }}>Nemesis: {e.nemesis.name} · won {e.nemesis.won}, lost {e.nemesis.lost}{e.nemesis.bet ? ` · private bet ${e.nemesis.bet === 'off' ? 'called off' : e.nemesis.bet}` : ''}</p>}
      {e.story.milestones.length > 0 && <p style={{ marginBottom: 0, fontSize: 13 }}>Story: Act {e.story.act} · {e.story.actTitle} · {e.story.milestones.join(' · ')}</p>}
      {e.collectibles && e.collectibles.earned.length > 0 && <p className="dim" style={{ marginBottom: 0, fontSize: 13 }} data-testid="hall-collectibles">Rare collectibles: {e.collectibles.earned.join(', ')}</p>}
      {e.trophies.highlights.length > 0 && <p className="dim" style={{ marginBottom: 0, fontSize: 13 }}>Highlights: {e.trophies.highlights.join(', ')}</p>}
    </Card>
  )
}

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div><div className="dim" style={{ fontSize: 12 }}>{label}</div><div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{value}</div></div>
)

/** Shown on the empty career screen after a retirement, so the Hall of Fame is still one click away. */
export function HallLink({ active, onOpen }: { active: boolean; onOpen: () => void }) {
  const [n, setN] = useState(0)
  useEffect(() => { let live = true; api.hall?.get?.().then((r) => { if (live && r?.ok) setN(r.value.entries.length) }).catch(() => {}); return () => { live = false } }, [])
  if (!n && !active) return null
  return <div className="row" style={{ gap: 6, marginBottom: 16 }}><button className="btn sm career-tab" data-tab="halloffame" onClick={onOpen} style={{ borderColor: active ? 'var(--accent)' : undefined }}>Hall of Fame · {n}</button></div>
}
