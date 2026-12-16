// v1.5.7 Settings → ElevenLabs race engineer: your own API key (OS key store), driver-name pronunciation, permanent clip cache.
import { useEffect, useState } from 'react'
import { Database, KeyRound, Mic, Trash2 } from 'lucide-react'
import { Card, CardHead, Toggle } from './ui'
import type { Settings } from '@shared/types'
import { elevenSettings, type ElevenSettings } from '@shared/voice/eleven'
import { callName, lookupName, NAME_DB, spokenName } from '@shared/voice/names'
import { corePhrases, sayName } from '@shared/voice/engineerSpeech'
import { api } from '../lib/api'
import { useApp } from '../lib/store'
import { speak, spokenChunks } from '../lib/voice'

/** the bridge may be missing (older preload / tests): every call is guarded */
const E = () => (api as { eleven?: typeof api.eleven }).eleven
type Stats = { clips: number; bytes: number; apiCalls: number; apiCallsSaved: number; charsSaved: number; byKind: Record<string, number> }
const fmtB = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`)

export function ElevenLabsCard({ settings, save }: { settings: Settings; save: (s: Settings) => void }) {
  const el = elevenSettings(settings)
  const set = (p: Partial<ElevenSettings>) => save({ ...settings, eleven: { ...el, ...p } })
  const profileName = useApp((s) => s.profile?.name) || ''
  const [status, setStatus] = useState<{ hasKey: boolean; encryption: boolean; stats: Stats } | null>(null)
  const [key, setKey] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [prog, setProg] = useState<{ done: number; total: number } | null>(null)
  const refresh = () => { const e = E(); if (e) (e.status() as Promise<typeof status>).then(setStatus).catch(() => {}) }
  useEffect(() => { refresh(); const off = E()?.onProgress((p) => setProg(p as { done: number; total: number })); return () => { off?.() } }, [])
  const first = callName(profileName)
  const custom = el.pronunciations[first] ?? ''
  const said = first ? spokenName(first, el.pronunciations) : ''
  const precache = async () => {
    const name = sayName(profileName, el.pronunciations)
    const items = [...(name ? [{ text: name, kind: 'name' }] : []), ...corePhrases(name).flatMap((p) => spokenChunks(p).map((text) => ({ text, kind: 'phrase' })))]
    setMsg(null); setProg({ done: 0, total: items.length })
    const r = await E()!.precache(items) as { cached: number; generated: number; failed: number; skipped: number; errors: string[] }
    setProg(null); setMsg(`${r.generated} recorded, ${r.cached} already on disk, ${r.skipped} skipped${r.failed ? `, ${r.failed} failed (${r.errors[0] ?? ''})` : ''}.`); refresh()
  }
  const s = status?.stats
  return (
    <Card hover={false} data-testid="settings-elevenlabs">
      <CardHead icon={<Mic size={16} />} title="ElevenLabs narration voice" right={<span className="chip green" data-testid="eleven-only-chip">Only narration voice</span>} />
      {status && !status.hasKey && <div className="chip amber" data-testid="eleven-no-key" style={{ whiteSpace: 'normal', marginBottom: 8 }}>No ElevenLabs key saved: narration is silent (only clips already on disk play). There is no fallback voice.</div>}
      <div className="dim" style={{ fontSize: 12, lineHeight: 1.5 }}>Your engineer speaks in the ElevenLabs voice and calls you by your Driver Profile name. Every line is recorded once and kept on disk: repeats, across launches, play from the cache with zero API calls. Without a key (or offline) the bundled clips and Kokoro / Piper voices are used.</div>
      <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
        <div className="row" style={{ gap: 8 }}><KeyRound size={14} />{status?.hasKey ? <><span className="chip" style={{ color: 'var(--green)' }}>Key saved{status.encryption ? ' (encrypted by Windows)' : ''}</span><button className="btn sm" onClick={async () => { await E()!.clearKey(); refresh() }}>Remove key</button></> : <>
          <input className="input" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="ElevenLabs API key" style={{ flex: 1 }} autoComplete="off" />
          <button className="btn primary sm" disabled={!key.trim()} onClick={async () => { const r = await E()!.setKey(key) as { ok: boolean; error?: string; warning?: string; tier?: string; used?: number; limit?: number }; setKey(''); setMsg(r.ok ? (r.tier ? `Key saved. Plan ${r.tier}: ${r.used}/${r.limit} characters used this month.` : `Key saved. ${r.warning ?? ''}`) : r.error ?? 'Could not save the key.'); refresh() }}>Save key</button></>}</div>
        <div className="spread"><div><b style={{ fontSize: 13 }}>Cache-only / offline</b><div className="dim" style={{ fontSize: 11.5 }}>Only play clips already on disk; never call the API.</div></div><Toggle on={el.cacheOnly} onChange={(v) => set({ cacheOnly: v })} /></div>
        <div className="spread"><div><b style={{ fontSize: 13 }}>Voice one-off data lines</b><div className="dim" style={{ fontSize: 11.5 }}>Debriefs with your lap times and positions. Each unique line costs credits once. Off = names and core phrases only.</div></div><Toggle on={el.dynamicLines} onChange={(v) => set({ dynamicLines: v })} /></div>
        <div style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}>
          <b style={{ fontSize: 13 }}>Your name</b> <span className="dim" style={{ fontSize: 12 }}>{first ? <>Profile: <b>{profileName}</b> · called "<b>{first}</b>" · said as "<b>{said}</b>"{lookupName(first) && !custom ? ' (name database)' : custom ? ' (your pronunciation)' : ''}</> : 'Set your name in Driver Profile.'}</span>
          {first && <div className="row" style={{ gap: 8, marginTop: 6 }}><input className="input" value={custom} placeholder={`How to say ${first} (e.g. respell it)`} onChange={(e) => set({ pronunciations: { ...el.pronunciations, [first]: e.target.value } })} style={{ flex: 1 }} /><button className="btn sm" onClick={() => speak(`Radio check, ${said}. Loud and clear.`, { priority: 'coach', eleven: 'phrase' })}>Preview</button></div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{NAME_DB.length} names and nicknames in the pronunciation database.</div>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><Database size={14} /><span style={{ fontSize: 12.5 }} data-testid="eleven-cache-stats">{s ? <>{s.clips} clips · {fmtB(s.bytes)} · {s.apiCalls} API calls made · <b>{s.apiCallsSaved} API calls saved</b></> : 'Cache: …'}</span></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn primary sm" disabled={!!prog} onClick={precache}>{prog ? `Recording ${prog.done}/${prog.total}…` : 'Pre-record name & core phrases'}</button>
          <button className="btn sm" onClick={async () => { await E()!.clearCache(); refresh() }}><Trash2 size={12} /> Clear cache</button>
        </div>
        {msg && <div className="chip" style={{ justifySelf: 'start' }}>{msg}</div>}
      </div>
    </Card>
  )
}
