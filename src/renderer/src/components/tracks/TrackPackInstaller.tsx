// v1.5 "Install track packs": pick the folder with .zip/.7z/.rar packs, see every track inside (id, name, length from
// ui_track.json, status against what's installed), tick what to install, then watch it go in. Nothing is overwritten
// without a backup and stock Kunos files are never replaced. Opened from Settings, the Track library and Season setup.
import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, PackagePlus, RefreshCw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtBytes, type PackInstallResult, type PackProgress, type PackScanResult, type PackTrackInfo } from '@shared/tracklib/packs'
import { fmtLen } from '@shared/career/suitability'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'

type Phase = 'idle' | 'scanning' | 'review' | 'installing' | 'done'
const tkey = (t: PackTrackInfo) => `${t.archive}::${t.id}`

function statusChip(t: PackTrackInfo) {
  if (t.status === 'identical') return <span className="chip" data-status="identical">Already installed · identical</span>
  if (t.status === 'new' && t.addsToExisting) return <span className="chip cyan" data-status="adds">Adds to installed {t.stockFolder ? 'stock ' : ''}folder</span>
  if (t.status === 'new') return <span className="chip green" data-status="new">New</span>
  return (
    <span className="chip amber" data-status="differs" title={t.stockFolder ? 'Stock Kunos files are never replaced; only new files are added.' : 'Files that differ are backed up first, then replaced.'}>
      Installed · differs{t.counts.changed ? ` · ${t.counts.changed} file${t.counts.changed === 1 ? '' : 's'} backed up then replaced` : ''}{t.counts.protected ? ` · ${t.counts.protected} stock file${t.counts.protected === 1 ? '' : 's'} kept` : ''}
    </span>
  )
}

export function TrackPackInstaller({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { refreshLibrary } = useApp()
  const [phase, setPhase] = useState<Phase>('idle')
  const [folder, setFolder] = useState<string | null>(null)
  const [scan, setScan] = useState<PackScanResult | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [prog, setProg] = useState<PackProgress | null>(null)
  const [result, setResult] = useState<PackInstallResult | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)

  const runScan = async (f: string) => {
    setErr(null); setPhase('scanning'); setProg({ phase: 'scan', message: 'Looking for .zip, .7z and .rar packs…', pct: 0 })
    try {
      const r = (await api.packs.scan(f)) as PackScanResult & { error?: string }
      if (r.error) { setErr(r.error); setPhase('idle'); return }
      setScan(r)
      setPicked(new Set(r.archives.flatMap((a) => a.tracks).filter((t) => t.selectedByDefault).map(tkey)))
      setPhase('review')
    } catch (e) { setErr((e as Error).message.replace(/^Error invoking remote method '[^']+': /, '')); setPhase('idle') }
    setProg(null)
  }

  useEffect(() => {
    if (!open) return
    const off = api.packs.onProgress((p) => setProg(p as PackProgress))
    setResult(null); setErr(null)
    api.packs.defaultFolder().then((f) => { const ff = f as string | null; setFolder(ff); if (ff) runScan(ff); else setPhase('idle') })
    setTimeout(() => closeBtn.current?.focus(), 0)
    return () => { off() }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && phase !== 'installing') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, phase])

  const all = useMemo(() => scan?.archives.flatMap((a) => a.tracks) ?? [], [scan])
  const chosen = all.filter((t) => picked.has(tkey(t)))
  const bytes = chosen.reduce((a, t) => a + t.bytes, 0)

  const choose = async () => { const f = (await api.packs.pickFolder()) as string | null; if (f) { setFolder(f); runScan(f) } }
  const install = async () => {
    if (!scan) return
    setPhase('installing'); setErr(null); setProg({ phase: 'extract', message: 'Starting…', pct: 0 })
    const items = scan.archives.map((a) => ({ file: a.file, ids: a.tracks.filter((t) => picked.has(tkey(t))).map((t) => t.id) })).filter((i) => i.ids.length)
    try {
      const r = (await api.packs.install(items)) as PackInstallResult
      setResult(r)
      await refreshLibrary()
    } catch (e) { setResult({ ok: false, installed: [], cancelled: false, errors: [(e as Error).message] }) }
    setPhase('done'); setProg(null)
  }
  const toggle = (t: PackTrackInfo) => setPicked((p) => { const n = new Set(p); if (n.has(tkey(t))) n.delete(tkey(t)); else n.add(tkey(t)); return n })

  if (!open) return null
  const busy = phase === 'scanning' || phase === 'installing'
  return (
    <div className="career-anim" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(4,6,12,0.72)', display: 'grid', placeItems: 'center', padding: 24 }} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="packs-title" data-testid="track-pack-installer"
        style={{ width: 'min(1040px, 100%)', maxHeight: '92vh', display: 'flex', flexDirection: 'column', borderRadius: 18, background: 'linear-gradient(160deg, rgba(22,20,30,0.99), rgba(10,11,18,0.99))', border: '1px solid var(--line)', boxShadow: '0 24px 60px rgba(0,0,0,0.6)' }}>
        <div className="spread" style={{ padding: '16px 20px 10px', borderBottom: '1px solid var(--line)' }}>
          <div>
            <div id="packs-title" className="row" style={{ gap: 8, fontWeight: 800, fontSize: 16 }}><PackagePlus size={18} /> Install track packs</div>
            <div className="dim" style={{ fontSize: 12, marginTop: 4, maxWidth: 760, lineHeight: 1.45 }}>
              Reads .zip, .7z and .rar packs, shows every track inside, and installs only the track folders you tick into Assetto Corsa’s content\tracks. Stock Kunos files are never replaced, identical tracks are skipped, and any mod file that would be overwritten is backed up first.
            </div>
          </div>
          <button ref={closeBtn} className="btn" onClick={onClose} disabled={phase === 'installing'} aria-label="Close" title={phase === 'installing' ? 'Cancel the install first' : 'Close'}><X size={15} /></button>
        </div>

        <div className="row" style={{ gap: 8, padding: '12px 20px' }}>
          <input className="input" readOnly value={folder ?? ''} placeholder="Choose the folder that holds your track packs" style={{ flex: 1, fontSize: 12.5 }} aria-label="Track pack folder" data-testid="packs-folder" />
          <button className="btn" onClick={choose} disabled={busy}><FolderOpen size={14} /> Choose folder…</button>
          <button className="btn" onClick={() => folder && runScan(folder)} disabled={busy || !folder}><RefreshCw size={14} /> Scan again</button>
        </div>

        {prog && busy && (
          <div style={{ padding: '0 20px 10px' }} data-testid="packs-progress" aria-live="polite">
            <div className="row spread" style={{ fontSize: 12.5 }}><span className="row" style={{ gap: 6 }}><Loader2 size={13} className="spin" /> {prog.message}</span>{phase === 'installing' && <button className="btn" onClick={() => api.packs.cancel()} data-testid="packs-cancel">Cancel</button>}</div>
            <div style={{ height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.06)', marginTop: 6, overflow: 'hidden' }}><div style={{ height: '100%', width: `${prog.pct ?? 0}%`, background: 'var(--grad)' }} /></div>
          </div>
        )}
        {err && <div className="chip amber" style={{ margin: '0 20px 10px' }}>{err}</div>}

        <div style={{ overflow: 'auto', padding: '0 20px 12px', flex: 1 }}>
          {phase === 'idle' && !folder && <div className="dim" style={{ fontSize: 12.5, padding: '18px 0' }}>No packs folder found on your Desktop (Asseto\Tracks or Assetto\Tracks). Choose the folder that holds your downloaded track packs.</div>}
          {scan && phase !== 'done' && (
            <>
              <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }} data-testid="packs-target">
                {scan.tracksDir ? <>Installing into <b>{scan.tracksDir}</b>. </> : <span style={{ color: 'var(--amber)' }}>{scan.tracksDirNote} </span>}
                Readers: {scan.extractors.map((x) => x.id).join(', ') || 'none found'}.
              </div>
              {!scan.archives.length && <div className="dim" style={{ fontSize: 12.5 }}>No .zip, .7z or .rar files in this folder or its sub-folders.</div>}
              {scan.archives.map((a) => (
                <div key={a.file} style={{ marginBottom: 12, border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px' }} data-testid="packs-archive">
                  <div className="spread" style={{ fontSize: 12.5 }}><b style={{ wordBreak: 'break-all' }}>{a.name}</b><span className="dim" style={{ fontSize: 11 }}>{fmtBytes(a.size)}{a.tool ? ` · read with ${a.tool}` : ''}</span></div>
                  {a.error && <div className="chip amber" style={{ marginTop: 6, fontSize: 11 }}>{a.error}</div>}
                  {a.tracks.map((t) => (
                    <div key={t.id} className="row" style={{ alignItems: 'flex-start', gap: 10, marginTop: 8, padding: '8px 10px', borderRadius: 10, background: t.held ? 'rgba(255,176,32,0.06)' : 'rgba(255,255,255,0.02)' }} data-testid="packs-track" data-id={t.id}>
                      <input type="checkbox" checked={picked.has(tkey(t))} disabled={t.status === 'identical' || !scan.tracksDir || busy} onChange={() => toggle(t)} aria-label={`Install ${t.id}`} style={{ marginTop: 3 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><code style={{ fontSize: 12 }}>{t.id}</code>{statusChip(t)}{t.wrapped ? <span className="dim" style={{ fontSize: 10.5 }}>content/tracks/{t.id}/</span> : <span className="dim" style={{ fontSize: 10.5 }}>{t.id}/ at the top</span>}<span className="dim" style={{ fontSize: 10.5 }}>{fmtBytes(t.bytes)}</span></div>
                        {t.held && <div className="row" style={{ gap: 6, fontSize: 11.5, color: 'var(--amber)', marginTop: 4 }} data-testid="packs-held"><AlertTriangle size={12} /> Held back: {t.held} Tick it to install anyway.</div>}
                        <div style={{ display: 'grid', gap: 2, marginTop: 4 }}>
                          {t.layouts.map((l) => (
                            <div key={l.layout ?? '-'} className="dim" style={{ fontSize: 11.5 }}>
                              <span style={{ color: 'var(--text)' }}>{l.name}</span>{l.layout ? ` (${l.layout})` : ''}
                              {' · '}{l.lengthM ? fmtLen(l.lengthM) : l.lengthRaw ? <span style={{ color: 'var(--amber)' }}>length “{l.lengthRaw}” — {l.lengthNote ?? 'not readable'}</span> : 'no length given'}
                              {l.lengthM && l.lengthRaw && l.lengthRaw.replace(/\s/g, '') !== `${l.lengthM}` && l.lengthRaw.replace(/\s/g, '') !== `${l.lengthM}m` ? ` (written “${l.lengthRaw}”)` : ''}
                              {l.pitboxes ? ` · ${l.pitboxes} pit boxes` : ''}{l.author ? ` · by ${l.author}` : ''}{l.version ? ` v${l.version}` : ''}
                              {!l.ai && <span className="chip" style={{ fontSize: 9.5, marginLeft: 6 }} title="No fast_lane.ai: Apex uses it for rally stages and time trials only.">no AI line</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}
          {phase === 'done' && result && (
            <div data-testid="packs-result" style={{ padding: '6px 0' }}>
              <div className="row" style={{ gap: 8, fontWeight: 700, fontSize: 14, color: result.ok ? 'var(--green)' : 'var(--amber)' }}>{result.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}{result.cancelled ? 'Install cancelled' : result.ok ? 'Track packs installed' : 'Installed with problems'}</div>
              <div style={{ display: 'grid', gap: 4, marginTop: 10 }}>
                {result.installed.map((t) => (
                  <div key={`${t.archive}-${t.id}`} style={{ fontSize: 12.5 }}><code>{t.id}</code> <span className="dim">— {t.copied} new file{t.copied === 1 ? '' : 's'}{t.replaced ? `, ${t.replaced} replaced (backed up)` : ''}{t.keptStock ? `, ${t.keptStock} stock file${t.keptStock === 1 ? '' : 's'} kept` : ''}{t.skipped ? `, ${t.skipped} identical skipped` : ''}</span></div>
                ))}
              </div>
              {result.backupsDir && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Backups of replaced files: <b>{result.backupsDir}</b></div>}
              {result.errors.map((e) => <div key={e} className="chip amber" style={{ marginTop: 6, fontSize: 11.5 }}>{e}</div>)}
              <div className="dim" style={{ fontSize: 12, marginTop: 10 }}>Tracks were rescanned. New tracks join the career pools from your next season (a running season’s calendar stays as published).</div>
            </div>
          )}
        </div>

        <div className="spread" style={{ padding: '12px 20px', borderTop: '1px solid var(--line)' }}>
          <span className="dim" style={{ fontSize: 12 }} data-testid="packs-summary">{phase === 'review' ? `${chosen.length} track${chosen.length === 1 ? '' : 's'} ticked · ${fmtBytes(bytes)}` : phase === 'done' ? '' : ' '}</span>
          <div className="row" style={{ gap: 8 }}>
            {phase === 'done' ? <><button className="btn" onClick={() => folder && runScan(folder)}><RefreshCw size={14} /> Scan again</button><button className="btn primary" onClick={onClose}>Done</button></>
              : <><button className="btn" onClick={onClose} disabled={phase === 'installing'}>Close</button>
                <button className="btn primary" onClick={install} disabled={phase !== 'review' || !chosen.length || !scan?.tracksDir} data-testid="packs-install"><PackagePlus size={14} /> Install {chosen.length || ''} track{chosen.length === 1 ? '' : 's'}</button></>}
          </div>
        </div>
      </div>
    </div>
  )
}
