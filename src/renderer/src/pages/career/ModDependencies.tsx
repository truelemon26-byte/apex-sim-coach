// Phase 3 (C2): Career → Mod dependencies. Which career cars and calendar tracks are installed in Assetto Corsa.
import { useEffect, useMemo } from 'react'
import { Package, RefreshCw } from 'lucide-react'
import { Card, CardHead } from '../../components/ui'
import { DepChip } from '../../components/career/DepBadge'
import { useCareer } from '../../lib/career'
import { ensureModScan, useModScan } from '../../lib/modDeps'
import { careerDependencies } from '@shared/career/modDeps'

export function ModDependencies() {
  const st = useCareer((x) => x.st)
  const cars = useCareer((x) => x.cars)
  const { scan, loading, error, refresh } = useModScan()
  useEffect(() => ensureModScan(), [])
  const sum = useMemo(() => careerDependencies(st, cars(), scan), [st, cars, scan])
  const shown = sum.series.filter((s) => s.cars.length || s.tracks.length)
  return (
    <div data-testid="mod-deps">
      <Card hover={false}>
        <CardHead icon={<Package size={16} />} title="Mod dependencies" right={<button className="btn sm" onClick={() => void refresh()} disabled={loading} data-testid="mod-deps-rescan"><RefreshCw size={13} /> {loading ? 'Scanning…' : 'Rescan'}</button>} />
        <p className="dim" style={{ marginTop: 0 }}>{sum.acRoot ? <>Checked against <span className="mono">{sum.acRoot}</span>\content (cars and tracks).</> : 'Assetto Corsa was not found, so every item shows Unknown. Run the setup wizard from Settings → General to point the app at your AC folder.'}</p>
        {error && <p className="dim" role="status">{error}</p>}
        <div className="row" style={{ gap: 8 }} data-testid="mod-deps-totals">
          <DepChip status="installed" /> {sum.totals.installed} <DepChip status="not_found" /> {sum.totals.missing} <DepChip status="unknown" /> {sum.totals.unknown}
        </div>
      </Card>
      {shown.map((s) => (
        <Card key={s.series} hover={false} style={{ marginTop: 14 }} data-testid={`mod-deps-${s.series}`}>
          <CardHead title={s.name} right={<DepChip status={s.status} />} />
          {s.cars.length > 0 && <table className="data"><thead><tr><th>Car</th><th>AC folder</th><th>Status</th></tr></thead><tbody>
            {s.cars.map((c) => <tr key={c.id}><td>{c.name}</td><td className="mono dim">{c.found ?? c.folders[0] ?? '—'}</td><td><DepChip status={c.status} /></td></tr>)}
          </tbody></table>}
          {s.tracks.length > 0 && <table className="data" style={{ marginTop: 10 }}><thead><tr><th>Calendar track</th><th>AC folder</th><th>Status</th></tr></thead><tbody>
            {s.tracks.map((t) => <tr key={t.key}><td>{t.name}</td><td className="mono dim">{t.folder}{t.layout ? ` / ${t.layout}` : ''}</td><td><DepChip status={t.status} /></td></tr>)}
          </tbody></table>}
        </Card>
      ))}
    </div>
  )
}
