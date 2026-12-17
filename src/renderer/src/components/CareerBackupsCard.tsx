// Phase 3 (C3): Settings → Career → Backups & transfer. Rolling backups (the newest 10, taken automatically after a
// save), Export Career (a checksummed bundle) and Import Career (validated; the current career is backed up first).
import { useEffect, useState } from 'react'
import { Archive, Download, FolderOpen, RotateCcw, Upload } from 'lucide-react'
import { Card, CardHead } from './ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { useCareer } from '../lib/career'
import type { BackupInfo, BundleSummary } from '@shared/career/saveBundle'
import type { CareerState } from '@shared/career/engine'

const KIND_LABEL: Record<BackupInfo['kind'], string> = { auto: 'Automatic', 'pre-import': 'Before import', 'pre-restore': 'Before restore', 'pre-retire': 'Before retirement' }
const when = (iso: string) => { const d = new Date(iso); return Number.isNaN(+d) ? iso : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) }
export const summaryLine = (s: BundleSummary | null) => (!s ? 'unreadable summary' : !s.started ? 'no career started' : `${s.seasons} season${s.seasons === 1 ? '' : 's'} · ${s.races} race${s.races === 1 ? '' : 's'} · ${s.wins} win${s.wins === 1 ? '' : 's'} · ${s.credits.toLocaleString('en-GB')} AC¢`)

type Pending = { career: CareerState; summary: BundleSummary; source: string; verified: boolean | null }

export function CareerBackupsCard() {
  const profile = useApp((x) => x.profile)
  const replace = useCareer((x) => x.replace)
  const [list, setList] = useState<BackupInfo[] | null>(null)
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => api.saves?.backups?.().then((r) => setList(r?.ok ? r.value : [])).catch(() => setList([]))
  useEffect(() => { void load() }, [])

  const doExport = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saves?.exportCareer?.(profile.name)
      if (!r) setMsg({ text: 'Export is not available in this build.', tone: 'err' })
      else if (!r.ok) setMsg({ text: r.error, tone: 'err' })
      else if (r.value) setMsg({ text: `Exported to ${r.value.file} (${summaryLine(r.value.summary)}).`, tone: 'ok' })
    } finally { setBusy(false) }
  }
  const doImport = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saves?.importCareer?.()
      if (!r) setMsg({ text: 'Import is not available in this build.', tone: 'err' })
      else if (!r.ok) setMsg({ text: `Import refused: ${r.error}`, tone: 'err' })
      else if (r.value) { setPending({ career: r.value.career, summary: r.value.summary, source: r.value.file, verified: r.value.meta.verified }); void load() }
    } finally { setBusy(false) }
  }
  const doRestore = async (b: BackupInfo) => {
    setBusy(true); setMsg(null)
    try {
      const r = await api.saves?.restoreBackup?.(b.file)
      if (!r?.ok) setMsg({ text: r?.error ?? 'Restore failed.', tone: 'err' })
      else { setPending({ career: r.value.career, summary: b.summary ?? { started: !!r.value.career.started, seasons: r.value.career.seasons.length, races: 0, wins: 0, credits: r.value.career.credits, licences: 0, act: null }, source: `backup from ${when(b.savedAt)}`, verified: null }); void load() }
    } finally { setBusy(false) }
  }
  const apply = async () => {
    if (!pending) return
    setBusy(true)
    try {
      const r = await api.saves?.adopt?.(pending.career)
      if (r && !r.ok) { setMsg({ text: r.error, tone: 'err' }); return }
      await replace(pending.career)
      setMsg({ text: `Career loaded from ${pending.source}. Your previous career was backed up first.`, tone: 'ok' })
      setPending(null); void load()
    } finally { setBusy(false) }
  }

  return (
    <Card hover={false} data-testid="career-backups">
      <CardHead icon={<Archive size={16} />} title="Backups & transfer" />
      <p className="dim" style={{ marginTop: 0, fontSize: 13 }}>A backup is taken automatically after each career save (identical saves are skipped). The newest 10 are kept, plus a safety copy before every import, restore or retirement.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={doExport} disabled={busy} data-testid="career-export"><Download size={13} /> Export career</button>
        <button className="btn sm" onClick={doImport} disabled={busy} data-testid="career-import"><Upload size={13} /> Import career</button>
        <button className="btn sm ghost" onClick={() => void api.saves?.openBackups?.()} data-testid="career-backups-open"><FolderOpen size={13} /> Open backups folder</button>
      </div>
      {msg && <p role={msg.tone === 'err' ? 'alert' : 'status'} style={{ fontSize: 13, color: msg.tone === 'err' ? 'var(--accent)' : undefined }}>{msg.text}</p>}
      {pending && (
        <div role="group" aria-label="Confirm career replacement" style={{ marginTop: 12, padding: 12, border: '1px solid var(--accent)', borderRadius: 10 }} data-testid="career-import-confirm">
          <p style={{ marginTop: 0 }}>Replace the current career with <b>{pending.source}</b>? {summaryLine(pending.summary)}.{pending.verified === false ? ' This is a plain career file without a checksum, so it could not be verified.' : pending.verified ? ' Checksum verified.' : ''}</p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm" onClick={apply} disabled={busy} data-testid="career-import-apply">Replace career</button>
            <button className="btn sm ghost" onClick={() => setPending(null)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
      <h4 style={{ margin: '16px 0 6px', fontSize: 13 }}>Rolling backups</h4>
      {list === null ? <p className="dim" style={{ margin: 0 }}>Loading…</p> : list.length === 0 ? <p className="dim" style={{ margin: 0 }} data-testid="career-backups-empty">No backups yet. The first one is taken the next time the career saves.</p> : (
        <table className="data" data-testid="career-backups-list"><thead><tr><th>Saved</th><th>Type</th><th>Career</th><th><span className="sr-only">Restore</span></th></tr></thead><tbody>
          {list.map((b) => <tr key={b.file}><td className="mono">{when(b.savedAt)}</td><td>{KIND_LABEL[b.kind]}</td><td style={{ fontSize: 12.5 }}>{summaryLine(b.summary)}</td><td><button className="btn sm ghost" onClick={() => doRestore(b)} disabled={busy} aria-label={`Restore the backup from ${when(b.savedAt)}`}><RotateCcw size={12} /> Restore</button></td></tr>)}
        </tbody></table>
      )}
    </Card>
  )
}
