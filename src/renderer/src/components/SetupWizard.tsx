// Phase 3 (C1): Fresh-PC setup wizard. Checks Assetto Corsa, Content Manager, Custom Shaders Patch, Pure, 2REAL
// (optional) and the trophy pack / 3D assets, with a Detected / Not found / Optional badge and what to do about each.
// Opens by itself once on a fresh install when AC or CM isn't set up; re-run any time from Settings → General.
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { CheckCircle2, CircleDashed, FolderOpen, RefreshCw, Wand2, XCircle } from 'lucide-react'
import { Card, CardHead } from './ui'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { useCalm } from '../lib/motion'
import { useDialogA11y } from '../lib/a11yDialog'
import { markSetupComplete, markSetupSkipped, setupState, wizardShouldAutoOpen, type SetupBadge, type SetupReport } from '@shared/setup/wizard'

export const useSetupWizard = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({ open: false, show: () => set({ open: true }), hide: () => set({ open: false }) }))

const BADGE: Record<SetupBadge, { cls: string; icon: React.ReactNode }> = {
  Detected: { cls: 'chip green', icon: <CheckCircle2 size={12} /> },
  'Not found': { cls: 'chip amber', icon: <XCircle size={12} /> },
  Optional: { cls: 'chip', icon: <CircleDashed size={12} /> }
}

async function runCheck(): Promise<{ report: SetupReport | null; error: string | null }> {
  try {
    const r = await api.setup?.check?.()
    if (!r) return { report: null, error: 'The setup check is not available in this build.' }
    return r.ok ? { report: r.value, error: null } : { report: null, error: r.error }
  } catch (e) { return { report: null, error: String(e) } }
}

/** Mounted once in App: decides whether to open by itself, and renders the modal when open. */
export function SetupWizardHost() {
  const { ready, onboarding, profile, settings } = useApp()
  const open = useSetupWizard((x) => x.open)
  const [checked, setChecked] = useState(false)
  useEffect(() => {
    if (!ready || onboarding || checked || !profile.onboarded || api.screenshotMode) return
    const st = setupState(settings)
    if (st.completedAt || st.skippedAt) { setChecked(true); return }
    setChecked(true)
    void runCheck().then(({ report }) => { if (wizardShouldAutoOpen(setupState(useApp.getState().settings), report, { onboarded: true })) useSetupWizard.getState().show() })
  }, [ready, onboarding, profile.onboarded, checked, settings])
  return open ? <SetupWizard /> : null
}

export function SetupWizard() {
  const calm = useCalm()
  const hide = useSetupWizard((x) => x.hide)
  const { settings, saveSettings } = useApp()
  const [report, setReport] = useState<SetupReport | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const recheck = async () => { setBusy(true); const r = await runCheck(); setReport(r.report); setError(r.error); setBusy(false) }
  useEffect(() => { void recheck() }, [])
  const st = setupState(settings)
  const skip = () => { if (!st.completedAt) void saveSettings({ ...settings, setup: markSetupSkipped(st) }); hide() }
  const ref = useDialogA11y<HTMLDivElement>(skip)
  const finish = () => { if (report) void saveSettings({ ...settings, setup: markSetupComplete(st, report) }); hide() }
  const pick = async () => {
    const dir = await api.setup?.pickAcFolder?.()
    if (!dir) return
    await saveSettings({ ...useApp.getState().settings, setup: { ...setupState(useApp.getState().settings), acRoot: dir } })
    await recheck()
  }
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', display: 'grid', placeItems: 'center', zIndex: 90 }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="setup-title" aria-describedby="setup-desc" className="card" data-testid="setup-wizard" data-calm={calm ? '1' : '0'}
        style={{ width: 'min(720px, 92vw)', maxHeight: '88vh', overflow: 'auto', padding: 24 }}>
        <h2 id="setup-title" style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Wand2 size={18} /> Set up this PC</h2>
        <p id="setup-desc" className="dim" style={{ marginTop: 0 }}>Apex runs Assetto Corsa through Content Manager. This checks what is installed on this PC. Nothing is downloaded or changed.</p>
        {error && <p role="alert" style={{ color: 'var(--accent)' }}>{error}</p>}
        {busy && !report && <p className="dim" role="status">Checking…</p>}
        {report && (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="setup-items">
            {report.items.map((i) => (
              <li key={i.id} data-item={i.id} data-badge={i.badge} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12 }}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                  <b>{i.label}{i.optional ? <span className="dim" style={{ fontWeight: 400 }}> · optional</span> : null}</b>
                  <span className={BADGE[i.badge].cls} aria-label={`${i.label}: ${i.badge}`}>{BADGE[i.badge].icon} {i.badge}</span>
                </div>
                {i.detail && <div className="dim mono" style={{ fontSize: 12, marginTop: 4 }}>{i.detail}</div>}
                {i.guidance && <div style={{ fontSize: 13, marginTop: 6 }}>{i.guidance}</div>}
                {i.id === 'ac' && !i.detected && <button className="btn sm" style={{ marginTop: 8 }} onClick={pick} data-testid="setup-pick-ac"><FolderOpen size={13} /> Choose the Assetto Corsa folder…</button>}
              </li>
            ))}
          </ul>
        )}
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end', marginTop: 16, flexWrap: 'wrap' }}>
          <button className="btn ghost" onClick={recheck} disabled={busy} data-testid="setup-recheck"><RefreshCw size={13} /> Check again</button>
          <button className="btn ghost" onClick={skip} data-testid="setup-skip">{st.completedAt ? 'Close' : 'Skip for now'}</button>
          <button className="btn" onClick={finish} disabled={!report} data-testid="setup-finish">{report?.ready ? 'Finish' : 'Finish anyway'}</button>
        </div>
      </div>
    </div>
  )
}

/** Settings → General: re-run the wizard and see the last result. */
export function SetupWizardCard() {
  const settings = useApp((x) => x.settings)
  const show = useSetupWizard((x) => x.show)
  const st = setupState(settings)
  const last = st.lastReport
  return (
    <Card hover={false} data-testid="settings-setup-wizard">
      <CardHead icon={<Wand2 size={16} />} title="Setup wizard" right={st.completedAt ? <span className="chip green">Completed</span> : st.skippedAt ? <span className="chip">Skipped</span> : <span className="chip amber">Not run</span>} />
      <p className="dim" style={{ marginTop: 0, fontSize: 13 }}>Checks Assetto Corsa, Content Manager, Custom Shaders Patch, Pure, 2REAL (optional) and the trophy pack on this PC.{last ? ` Last check: ${new Date(last.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}, ${last.ready ? 'everything required was found' : `missing ${last.missing.length} required item${last.missing.length === 1 ? '' : 's'}`}.` : ''}{st.acRoot ? ` Assetto Corsa folder: ${st.acRoot}.` : ''}</p>
      <button className="btn sm" onClick={show} data-testid="setup-rerun"><Wand2 size={13} /> Run setup wizard</button>
    </Card>
  )
}
