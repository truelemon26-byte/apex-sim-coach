import { motion } from 'framer-motion'
import { Check, ChevronDown, Download, Loader2, Play, Square, AlertTriangle } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { VOICE_GROUPS, findVoice, voiceLabel, voicesInGroup, type VoiceDef } from '@shared/voice/registry'
import { useApp } from '../lib/store'
import { narratorOf } from '../lib/narrator'
import { api } from '../lib/api'
import { speak, stopSpeaking } from '../lib/voice'

export const PREVIEW_PHRASE = 'Hello, I’m your Apex coach. Let’s find you some lap time today — smooth inputs, late apex, and eyes up to the exit.'

interface DownloadState { state: 'downloading' | 'done' | 'error'; pct: number; label?: string; error?: string }
type VoiceStatus = { piper: { engine: boolean; voices: Record<string, boolean> }; kokoro: { installed: boolean } }

/** Status badge for a voice: Kokoro ships with its voices; Piper models are Downloaded / Download / Downloading %. */
function Badge({ v, installed, dl }: { v: VoiceDef; installed: boolean; dl?: DownloadState }) {
  if (dl?.state === 'downloading') return <span className="chip amber" style={{ fontSize: 10.5 }}><Loader2 size={11} className="spin" /> Downloading {Math.round(dl.pct * 100)}%</span>
  if (dl?.state === 'error') return <span className="chip red" style={{ fontSize: 10.5 }}><AlertTriangle size={11} /> Download failed</span>
  if (v.engine === 'kokoro') return <span className="chip green" style={{ fontSize: 10.5 }} title="Voice embedding ships with the app; the shared Kokoro model (~92 MB) is downloaded once below"><Check size={11} /> Bundled</span>
  if (installed) return <span className="chip green" style={{ fontSize: 10.5 }}><Check size={11} /> Downloaded</span>
  return <span className="chip" style={{ fontSize: 10.5 }}><Download size={11} /> Download</span>
}

export function VoicePicker() {
  const { settings, setNarrator } = useApp()
  const current = findVoice(narratorOf(settings.voice))
  const [open, setOpen] = useState(false)
  const [vs, setVs] = useState<VoiceStatus | null>(null)
  const [dls, setDls] = useState<Record<string, DownloadState>>({})
  const [error, setError] = useState<string | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null)
  useLayoutEffect(() => {
    if (!open || !btn.current) return
    const place = () => {
      const r = btn.current!.getBoundingClientRect()
      const below = window.innerHeight - r.bottom - 16, above = r.top - 16
      const up = below < 600 && above > below
      setPos({ left: r.left, width: r.width + 150, ...(up ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }), maxHeight: Math.max(220, Math.min(560, up ? above : below)) })
    }
    place()
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  const refresh = () => api.voice.status().then((s) => setVs(s as VoiceStatus))
  useEffect(() => {
    refresh()
    const off = api.voice.onDownload((p) => {
      const d = p as { voice?: string; pct?: number; label?: string; state?: DownloadState['state']; error?: string }
      if (!d.voice) return
      setDls((m) => ({ ...m, [d.voice!]: { state: d.state ?? 'downloading', pct: d.pct ?? m[d.voice!]?.pct ?? 0, label: d.label, error: d.error } }))
      if (d.state === 'done' || d.state === 'error') refresh()
    })
    const onDoc = (e: MouseEvent) => { const t = e.target as Node; if (root.current && !root.current.contains(t) && !(pop.current && pop.current.contains(t))) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc); document.addEventListener('keydown', onKey)
    return () => { off(); document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [])

  const isInstalled = (v: VoiceDef) => v.engine === 'kokoro' ? !!vs?.kokoro.installed : !!(vs?.piper.engine && vs.piper.voices[v.rawId])

  const ensure = async (v: VoiceDef) => {
    if (v.engine !== 'piper' || isInstalled(v)) return true
    setDls((m) => ({ ...m, [v.rawId]: { state: 'downloading', pct: 0 } }))
    const r = (await api.voice.ensurePiper(v.rawId)) as { ok: boolean; error?: string }
    await refresh()
    if (!r.ok) { setError(`Couldn’t download ${voiceLabel(v)}: ${r.error ?? 'unknown error'}. The coach will use the next available voice until it’s downloaded.`); return false }
    setError(null)
    return true
  }

  const choose = async (v: VoiceDef) => {
    setOpen(false)
    await setNarrator({ engine: v.engine, rawId: v.rawId })
    ensure(v)
  }

  const preview = async () => {
    if (!current) return
    stopSpeaking()
    setPreviewing(true)
    try {
      await ensure(current)
      // give the settings store a tick so the preview uses the selected voice
      await new Promise((r) => setTimeout(r, 50))
      speak(PREVIEW_PHRASE, { priority: 'coach' })
    } finally { setTimeout(() => setPreviewing(false), 800) }
  }

  return (
    <div ref={root} style={{ position: 'relative' }}>
      <div ref={btn} className="row" style={{ gap: 10, alignItems: 'stretch' }}>
        <motion.button type="button" className="input" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} data-narrate="Narrator voice"
          whileHover={{ borderColor: 'rgba(255,255,255,0.28)' }}
          style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, cursor: 'pointer', textAlign: 'left', padding: '10px 14px', borderRadius: 14, background: open ? 'rgba(255,255,255,0.07)' : undefined, boxShadow: open ? '0 0 0 1px var(--accent), 0 0 24px -10px var(--accent-glow)' : undefined }}>
          <span style={{ minWidth: 0 }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{current?.name ?? 'Emma'}</span>
            <span className="dim" style={{ fontSize: 12, marginLeft: 8 }}>{current?.style}</span>
            <span className="chip" style={{ fontSize: 10, marginLeft: 8, textTransform: 'uppercase', letterSpacing: 0.6 }}>{current?.engine}</span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} style={{ display: 'inline-flex' }}><ChevronDown size={16} /></motion.span>
        </motion.button>
        <motion.button className="btn" onClick={previewing ? stopSpeaking : preview} whileTap={{ scale: 0.96 }} data-narrate="Preview voice" style={{ whiteSpace: 'nowrap' }}>
          {previewing ? <Square size={14} /> : <Play size={14} />} Preview Voice
        </motion.button>
      </div>
      {open && pos && createPortal(<motion.div ref={pop} role="listbox" initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ position: 'fixed', zIndex: 1000, left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxWidth: 'calc(100vw - 32px)', maxHeight: pos.maxHeight, overflowY: 'auto', borderRadius: 16, padding: 8, background: 'rgba(14,16,24,0.96)', border: '1px solid var(--line-hi)', boxShadow: '0 24px 60px -20px rgba(0,0,0,0.8)', backdropFilter: 'blur(18px)' }}>
            {VOICE_GROUPS.map((g, gi) => (
              <div key={g}>
                <div className="stat-label" style={{ padding: '6px 10px 3px', fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase' }}>{g}</div>
                {voicesInGroup(g).map((v, i) => {
                  const sel = current?.id === v.id
                  return (
                    <motion.button key={`${g}-${v.id}`} role="option" aria-selected={sel} onClick={() => choose(v)}
                      initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.02 * (gi * 4 + i) }}
                      whileHover={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
                      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', color: 'inherit', background: sel ? 'linear-gradient(90deg, rgba(255,45,85,0.18), rgba(255,45,85,0.04))' : 'transparent', textAlign: 'left' }}>
                      <span style={{ width: 16, display: 'inline-flex' }}>{sel && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ display: 'inline-flex', color: 'var(--accent)' }}><Check size={15} /></motion.span>}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{v.name}</span>
                        <span className="dim" style={{ fontSize: 12, marginLeft: 8 }}>{v.style}</span>
                        {v.nonCommercial && <span className="chip amber" style={{ fontSize: 10, marginLeft: 8 }}>Non-commercial</span>}
                      </span>
                      <Badge v={v} installed={isInstalled(v)} dl={dls[v.rawId]} />
                    </motion.button>
                  )
                })}
              </div>
            ))}
          </motion.div>, document.body)}
      {error && <div className="chip red" style={{ marginTop: 10, whiteSpace: 'normal' }}>{error}</div>}
      {current && <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Licence: {current.licence}</div>}
    </div>
  )
}
