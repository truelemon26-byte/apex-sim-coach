// Settings → Career · Audio: the pre-recorded ElevenLabs narration and sound effects (v1.5.2).
// Lives in Settings only (never on career screens). Playback is offline: the clips ship with the app.
import { AudioLines, Play } from 'lucide-react'
import { Card, CardHead, Toggle } from './ui'
import type { Settings } from '@shared/types'
import { DEFAULT_VOICE_ID, voiceoverSettings, type VoiceoverSettings } from '@shared/voice/voiceover'
import { clipCount, narrateEvent, playSfx, recordedVoices, stopVoiceover } from '../lib/voiceover'

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="spread" style={{ padding: '13px 0', borderBottom: '1px solid var(--line)' }}>
      <div><div style={{ fontWeight: 600, fontSize: 13.5 }}>{label}</div>{hint && <div className="dim" style={{ fontSize: 12, marginTop: 3, maxWidth: 440, lineHeight: 1.45 }}>{hint}</div>}</div>
      <div className="row" style={{ flex: 'none' }}>{children}</div>
    </div>
  )
}

export function VoiceoverCard({ settings, save }: { settings: Settings; save: (s: Settings) => void }) {
  const vo = voiceoverSettings(settings)
  const set = (p: Partial<VoiceoverSettings>) => save({ ...settings, voiceover: { ...vo, ...p } })
  const recorded = recordedVoices()
  const voiceReady = recorded.includes(vo.voiceId)
  return (
    <Card hover={false} data-testid="settings-voiceover">
      <CardHead icon={<AudioLines size={16} />} title="Career · Audio (voice-over & effects)" right={voiceReady ? <span className="chip green">{clipCount()} clips recorded</span> : <span className="chip amber">Voice not recorded</span>} />
      <Row label="Narration" hint="Pre-recorded commentary for the career (and the app’s main screens). Recorded once with ElevenLabs and installed with the app, so playing it is offline and free.">
        <Toggle on={vo.enabled} onChange={(x) => { if (!x) stopVoiceover(); set({ enabled: x }) }} label="Narration" />
      </Row>
      <Row label={`Narration volume · ${Math.round(vo.volume * 100)}%`}>
        <input type="range" min={0} max={1} step={0.05} value={vo.volume} onChange={(e) => set({ volume: +e.target.value })} style={{ width: 180 }} aria-label="Narration volume" />
        <button className="btn sm" onClick={() => { stopVoiceover(); narrateEvent('frag.finished', 'pos.1', 'race.win') }} data-testid="vo-test"><Play size={13} /> Test</button>
      </Row>
      <Row label="Subtitles" hint="Shows each narrated line at the bottom of the screen.">
        <Toggle on={vo.subtitles} onChange={(x) => set({ subtitles: x })} label="Subtitles" />
      </Row>
      <Row label="Sound effects" hint="Fanfares, trophies, sponsor signings, purchases and subtle menu clicks. Never played while Assetto Corsa is running.">
        <Toggle on={vo.sfx} onChange={(x) => set({ sfx: x })} label="Sound effects" />
      </Row>
      <Row label={`Effects volume · ${Math.round(vo.sfxVolume * 100)}%`}>
        <input type="range" min={0} max={1} step={0.05} value={vo.sfxVolume} onChange={(e) => set({ sfxVolume: +e.target.value })} style={{ width: 180 }} aria-label="Effects volume" />
        <button className="btn sm" onClick={() => playSfx('sfx.podium')} data-testid="sfx-test"><Play size={13} /> Test</button>
      </Row>
      <Row label="Voice ID" hint={`ElevenLabs voice for the recorded clips (default ${DEFAULT_VOICE_ID}). A different voice has to be re-recorded at build time (tools/voiceover/generate.mjs --voice <id>); until then narration stays silent.`}>
        <input className="input mono" style={{ width: 230 }} value={vo.voiceId} onChange={(e) => set({ voiceId: e.target.value.trim() || DEFAULT_VOICE_ID })} aria-label="Voice ID" spellCheck={false} />
        {vo.voiceId !== DEFAULT_VOICE_ID && <button className="btn sm ghost" onClick={() => set({ voiceId: DEFAULT_VOICE_ID })}>Default</button>}
      </Row>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.5 }}>Voice and sound effects generated with ElevenLabs. The generated voice (Voice · Profile Settings) still covers anything that isn’t recorded, such as names and lap times.</div>
    </Card>
  )
}
