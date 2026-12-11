// v1.5 "Install trophy models": finds Liam's original Meshy downloads (Desktop\Asseto\trophy, plus the Meshy folder beside it for the
// figures), shows which model each one is, and builds the full-detail GLB for each into <userData>\trophies with progress, Cancel and a
// SHA-256 check. The originals are only read, never changed. Opened from the Trophy Room and Settings → Career.
import { AlertTriangle, Box, CheckCircle2, FolderOpen, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtBytes, fmtCount, type TrophyInstallResult, type TrophyProgress, type TrophyScan, type TrophyScanItem, type TrophyVerifyResult } from '@shared/career/trophyInstall'
import { api } from '../../lib/api'
import { refreshTrophyStatus, useTrophyModels } from '../../lib/trophyModels'

type Phase = 'idle' | 'scanning' | 'review' | 'installing' | 'verifying' | 'done'
type TApi = { detect: () => Promise<{ folders: string[] }>; pickFolder: () => Promise<string | null>; scan: (f?: string[]) => Promise<TrophyScan>; install: (s: string[], force?: boolean) => Promise<TrophyInstallResult>; cancel: () => Promise<boolean>; verify: () => Promise<TrophyVerifyResult>; onProgress: (f: (p: unknown) => void) => () => void }
export const trophiesApi = () => (api as unknown as { trophies?: TApi } | undefined)?.trophies

const stateChip = (i: TrophyScanItem) => i.state === 'installed' ? <span className="chip green" data-status="installed">Installed · full detail</span>
  : i.state === 'outdated' ? <span className="chip amber" data-status="outdated" title="The download changed since it was installed">Download changed · rebuild</span>
  : <span className="chip" data-status="new">Not installed</span>
const clean = (e: unknown) => (e as Error).message.replace(/^Error invoking remote method '[^']+': /, '')

export function TrophyInstaller({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { status } = useTrophyModels()
  const [phase, setPhase] = useState<Phase>('idle')
  const [scan, setScan] = useState<TrophyScan | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [prog, setProg] = useState<TrophyProgress | null>(null)
  const [result, setResult] = useState<TrophyInstallResult | null>(null)
  const [verify, setVerify] = useState<TrophyVerifyResult | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const t = trophiesApi()

  const runScan = async (folders?: string[]) => {
    if (!t) return
    setErr(null); setResult(null); setVerify(null); setPhase('scanning')
    try {
      const r = await t.scan(folders)
      setScan(r); setPicked(new Set(r.items.filter((i) => i.state !== 'installed').map((i) => i.source))); setPhase('review')
    } catch (e) { setErr(clean(e)); setPhase('idle') }
  }
  useEffect(() => {
    if (!open || !t) return
    const off = t.onProgress((p) => setProg(p as TrophyProgress))
    void runScan()
    setTimeout(() => closeBtn.current?.focus(), 0)
    return () => { off() }
  }, [open])
  const busy = phase === 'scanning' || phase === 'installing' || phase === 'verifying'
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [open, busy])

  const chosen = useMemo(() => scan?.items.filter((i) => picked.has(i.source)) ?? [], [scan, picked])
  const bytes = chosen.reduce((a, i) => a + i.bytes, 0)
  const choose = async () => { const f = await t?.pickFolder(); if (f) void runScan([f]) }
  const install = async () => {
    if (!t || !chosen.length) return
    setPhase('installing'); setErr(null); setProg({ phase: 'prepare', index: 0, total: chosen.length, message: 'Starting…' })
    try { setResult(await t.install(chosen.map((i) => i.source), true)); await refreshTrophyStatus() } catch (e) { setResult({ ok: false, installed: [], skipped: [], errors: [{ file: '', message: clean(e) }], cancelled: false }) }
    setPhase('done'); setProg(null)
  }
  const runVerify = async () => {
    if (!t) return
    setPhase('verifying'); setErr(null); setProg({ phase: 'verify', index: 0, total: 0, message: 'Checking every installed model by SHA-256…' })
    try { setVerify(await t.verify()) } catch (e) { setErr(clean(e)) }
    setPhase('done'); setProg(null)
  }

  if (!open) return null
  const pct = prog && prog.total ? Math.min(100, Math.round(((Math.max(0, prog.index - 1) + (prog.fraction ?? 0)) / prog.total) * 100)) : 0
  const installedNow = Object.entries(status?.installed ?? {})
  return (
    <div className="career-anim" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(4,6,12,0.72)', display: 'grid', placeItems: 'center', padding: 24 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="trophy-inst-title" data-testid="trophy-installer"
        style={{ width: 'min(980px, 100%)', maxHeight: '92vh', display: 'flex', flexDirection: 'column', borderRadius: 18, background: 'linear-gradient(160deg, rgba(22,20,30,0.99), rgba(10,11,18,0.99))', border: '1px solid var(--line)', boxShadow: '0 24px 60px rgba(0,0,0,0.6)' }}>
        <div className="spread" style={{ padding: '16px 20px 10px', borderBottom: '1px solid var(--line)' }}>
          <div>
            <div id="trophy-inst-title" className="row" style={{ gap: 8, fontWeight: 800, fontSize: 16 }}><Box size={18} /> Install trophy models</div>
            <div className="dim" style={{ fontSize: 12, marginTop: 4, maxWidth: 740, lineHeight: 1.45 }}>
              Builds the full-detail 3D trophies from your original Meshy downloads: every triangle and the original 4096² colour and normal maps, nothing decimated or shrunk. Each model is checked by SHA-256 and kept in this app’s data folder. Your downloads are only read, never changed or deleted. It can take a minute or so per model.
            </div>
          </div>
          <button ref={closeBtn} className="btn" onClick={onClose} disabled={busy} aria-label="Close" title={busy ? 'Cancel first' : 'Close'}><X size={15} /></button>
        </div>

        {!t && <div className="chip amber" style={{ margin: 16 }}>This build of the app can’t install trophy models (no installer API).</div>}
        {t && (
          <>
            <div className="row" style={{ gap: 8, padding: '12px 20px' }}>
              <input className="input" readOnly value={scan?.folders.join('   +   ') ?? ''} placeholder="Looking for Desktop\Asseto\trophy…" style={{ flex: 1, fontSize: 12.5 }} aria-label="Trophy download folders" data-testid="trophy-folder" />
              <button className="btn" onClick={choose} disabled={busy}><FolderOpen size={14} /> Choose folder…</button>
              <button className="btn" onClick={() => runScan()} disabled={busy}><RefreshCw size={14} /> Scan again</button>
            </div>

            {prog && busy && (
              <div style={{ padding: '0 20px 10px' }} data-testid="trophy-progress" aria-live="polite">
                <div className="row spread" style={{ fontSize: 12.5, gap: 10 }}>
                  <span className="row" style={{ gap: 6, minWidth: 0 }}><Loader2 size={13} className="spin" /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prog.total > 1 && prog.phase !== 'verify' ? `${prog.index} of ${prog.total} · ` : ''}{prog.message}</span></span>
                  <button className="btn" onClick={() => t.cancel()} data-testid="trophy-cancel">Cancel</button>
                </div>
                <div style={{ height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.06)', marginTop: 6, overflow: 'hidden' }}><div style={{ height: '100%', width: `${pct}%`, background: 'var(--grad)', transition: 'width .2s' }} /></div>
              </div>
            )}
            {err && <div className="chip amber" style={{ margin: '0 20px 10px' }}>{err}</div>}

            <div style={{ overflow: 'auto', padding: '0 20px 12px', flex: 1 }}>
              {scan && phase !== 'done' && (
                <>
                  <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }} data-testid="trophy-summary">
                    {scan.items.length} download{scan.items.length === 1 ? '' : 's'} found ({fmtBytes(scan.totalBytes)}) · {scan.installedCount} already installed
                    {scan.duplicatesSkipped.length > 0 && <> · skipping {scan.duplicatesSkipped.length} duplicate copy{scan.duplicatesSkipped.length === 1 ? '' : 'ies'}: {scan.duplicatesSkipped.join(', ')}</>}
                  </div>
                  {!scan.found && <div className="dim" style={{ fontSize: 12.5, padding: '12px 0' }} data-testid="trophy-none">No trophy folder found on your Desktop (Asseto\trophy). Choose the folder that holds your Meshy trophy downloads.</div>}
                  {scan.items.map((i) => (
                    <label key={i.source} className="row" style={{ gap: 10, padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', marginBottom: 6, alignItems: 'center' }} data-testid="trophy-item" data-file={i.file}>
                      <input type="checkbox" checked={picked.has(i.source)} disabled={busy} onChange={() => setPicked((p) => { const n = new Set(p); if (n.has(i.source)) n.delete(i.source); else n.add(i.source); return n })} aria-label={`Install ${i.name}`} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 12.5 }}>{i.name}</div>
                        <div className="dim mono" style={{ fontSize: 10.5, wordBreak: 'break-all' }}>{i.source.split(/[\\/]/).pop()} · {fmtBytes(i.bytes)}</div>
                      </div>
                      {stateChip(i)}
                    </label>
                  ))}
                  {scan.missing.length > 0 && scan.items.length > 0 && <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }} data-testid="trophy-missing">No download found for {scan.missing.length}: {scan.missing.join(', ')}. Those keep the bundled lower-detail copy.</div>}
                </>
              )}
              {phase === 'done' && result && (
                <div data-testid="trophy-result" style={{ padding: '6px 0' }}>
                  <div className="row" style={{ gap: 8, fontWeight: 800, color: result.errors.length || result.cancelled ? 'var(--amber)' : 'var(--green)' }}>
                    {result.errors.length || result.cancelled ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                    {result.cancelled ? 'Cancelled. Nothing half-installed was left behind.' : result.errors.length ? `Installed ${result.installed.length}; ${result.errors.length} failed.` : `Installed ${result.installed.length} full-detail model${result.installed.length === 1 ? '' : 's'}, each checked by SHA-256.`}
                  </div>
                  {result.errors.map((e, k) => <div key={k} className="chip amber" style={{ marginTop: 6, fontSize: 11.5 }}>{e.file ? `${e.file}: ` : ''}{e.message}</div>)}
                </div>
              )}
              {phase === 'done' && verify && (
                <div data-testid="trophy-verify" style={{ padding: '6px 0' }}>
                  <div className="row" style={{ gap: 8, fontWeight: 800, color: verify.ok ? 'var(--green)' : 'var(--amber)' }}>{verify.ok ? <ShieldCheck size={16} /> : <AlertTriangle size={16} />}{verify.ok ? `All ${verify.checked} installed models match their SHA-256.` : `${verify.problems.length} problem${verify.problems.length === 1 ? '' : 's'} found.`}</div>
                  {verify.problems.map((p) => <div key={p.file} className="chip amber" style={{ marginTop: 6, fontSize: 11.5 }}>{p.file}: {p.message} Install it again to repair it.</div>)}
                </div>
              )}
              {installedNow.length > 0 && (phase === 'done' || phase === 'review') && (
                <div className="dim" style={{ fontSize: 11.5, marginTop: 12, lineHeight: 1.6 }} data-testid="trophy-installed-list">
                  <b style={{ color: 'var(--text)' }}>Installed ({installedNow.length}) in {status?.dir}</b>
                  {installedNow.map(([f, m]) => <div key={f} className="mono" style={{ fontSize: 10.5 }}>{f}.glb · {fmtBytes(m.bytes)} · {fmtCount(m.triangles)} triangles · maps {m.textures.map((x) => `${x.width}²`).join(' / ')}</div>)}
                </div>
              )}
            </div>

            <div className="spread" style={{ padding: '12px 20px', borderTop: '1px solid var(--line)', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn" onClick={runVerify} disabled={busy || !installedNow.length} data-testid="trophy-verify-btn"><ShieldCheck size={14} /> Verify installed</button>
              <div className="row" style={{ gap: 8 }}>
                <span className="dim" style={{ fontSize: 11.5 }}>{phase === 'review' ? `${chosen.length} selected · ${fmtBytes(bytes)} to read` : ''}</span>
                {phase === 'done' ? <button className="btn primary" onClick={onClose}>Done</button> : <button className="btn primary" onClick={install} disabled={busy || !chosen.length} data-testid="trophy-install"><Box size={14} /> Install {chosen.length || ''} model{chosen.length === 1 ? '' : 's'}</button>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
