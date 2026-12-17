// Phase 3 (C2): Installed / Not found / Unknown badge for a series' AC cars and calendar tracks.
import { useEffect } from 'react'
import { DEP_LABEL, type DepStatus } from '@shared/career/modDeps'
import { ensureModScan, useSeriesDeps } from '../../lib/modDeps'

const TONE: Record<DepStatus, string> = { installed: 'green', not_found: 'amber', unknown: '' }

export function DepChip({ status, title }: { status: DepStatus; title?: string }) {
  return <span className={`chip ${TONE[status]}`} title={title} data-dep={status}>{DEP_LABEL[status]}</span>
}

export function SeriesDepBadge({ series }: { series: string }) {
  useEffect(() => ensureModScan(), [])
  const d = useSeriesDeps(series)
  if (!d) return null
  const title = d.status === 'unknown' ? 'Assetto Corsa content folder not found, so mods can\'t be checked (Settings → General → Setup wizard).'
    : d.missing ? `${d.missing} car or track folder${d.missing === 1 ? '' : 's'} not found in Assetto Corsa: see Career → Mod dependencies.`
    : 'Cars and calendar tracks found in Assetto Corsa.'
  return <span data-testid={`dep-badge-${series}`} style={{ display: 'inline-flex' }}><DepChip status={d.status} title={title} /></span>
}
