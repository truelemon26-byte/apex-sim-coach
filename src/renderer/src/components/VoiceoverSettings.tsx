// Settings → Career · Audio: the pre-recorded ElevenLabs narration and sound effects (v1.5.2).
// Lives in Settings only (never on career screens). Playback is offline: the clips ship with the app.
import { AudioLines, Music, Play, SkipForward } from 'lucide-react'
import { Card, CardHead, Toggle } from './ui'
import type { Settings } from '@shared/types'
import { DEFAULT_VOICE_ID, voiceoverSettings, type VoiceoverSettings } from '@shared/voice/voiceover'
import { clipCount, narrateEvent, playSfx, recordedVoices, stopVoiceover } from '../lib/voiceover'
import { SOUNDTRACK, SOUNDTRACK_CREDIT, soundtrackSettings, trackArtist, type SoundtrackSettings } from '@shared/soundtrack'
import { skipTrack, stopSoundtrack, useSoundtrack } from '../lib/soundtrack'
import { paddockAmbientSettings } from '@shared/voice/paddockAmbient'
import { paddockAmbientFile } from '../lib/paddockAmbient'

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
  const st = soundtrackSettings(settings)
  const amb = paddockAmbientSettings(settings)
  const setSt = (p: Partial<SoundtrackSettings>) => save({ ...settings, soundtrack: { ...st, ...p } })
  const now = useSoundtrack((x) => (x.playing ? x.track : null))
  return (
    <Card hover={false} data-testid="settings-voiceover">
      <CardHead icon={<AudioLines size={16} />} title="Career · Audio (voice-over, effects & music)" right={voiceReady ? <span className="chip green">{clipCount()} clips recorded</span> : <span className="chip amber">Voice not recorded</span>} />
      <Row label="Narration" hint="Pre-recorded commentary for the career (and the app’s main screens). Recorded once with ElevenLabs and installed with the app, so playing it is offline and free.">
        <Toggle on={vo.enabled} onChange={(x) => { if (!x) stopVoiceover(); set({ enabled: x }) }} label="Narration" />
      </Row>
      <Row label={`Narrator volume · ${Math.round(vo.volume * 100)}%`} hint="Recorded narration and the live coach voice. Default is full volume.">
        <input type="range" min={0} max={1} step={0.05} value={vo.volume} data-testid="narrator-volume" onChange={(e) => { const volume = +e.target.value; save({ ...settings, voiceover: { ...vo, volume }, voice: { ...settings.voice, volume } }) }} style={{ width: 180 }} aria-label="Narrator volume" />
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
      <Row label="Paddock ambience" hint={paddockAmbientFile() ? 'A quiet paddock bed under the menus. Pauses while Assetto Corsa runs and during the start-up intro. Sound by Liam.' : 'A quiet paddock bed under the menus, silent until Liam\'s file (sfx.paddock_ambient) is added to resources/voiceover/sfx/. Pauses while Assetto Corsa runs and during the start-up intro.'}>
        <Toggle on={amb.enabled} onChange={(x) => save({ ...settings, paddockAmbient: { ...amb, enabled: x } })} label="Paddock ambience" />
      </Row>
      <Row label={`Ambience volume · ${Math.round(amb.volume * 100)}%`}>
        <input type="range" min={0} max={1} step={0.05} value={amb.volume} disabled={!amb.enabled} data-testid="ambient-volume" onChange={(e) => save({ ...settings, paddockAmbient: { ...amb, volume: +e.target.value } })} style={{ width: 180 }} aria-label="Paddock ambience volume" />
      </Row>
      <div style={{ paddingTop: 14, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase' }}><Music size={14} /> Soundtrack</div>
      <Row label="Soundtrack" hint={`${SOUNDTRACK.length} tracks in menus and career screens. Six are by Dj Ap3Xxx (three added in 1.5.37). The other twenty-three use the artist and album printed on their cover. Music dips under narration and voice lines, fades out when a race launches and never plays while Assetto Corsa is running; it comes back after the race.`}>
        <Toggle on={st.enabled} onChange={(x) => { if (!x) stopSoundtrack(); setSt({ enabled: x }) }} label="Soundtrack" />
      </Row>
      <Row label={`Music volume · ${Math.round(st.volume * 100)}%`}>
        <input type="range" min={0} max={1} step={0.05} value={st.volume} data-testid="music-volume" onChange={(e) => setSt({ volume: +e.target.value })} style={{ width: 180 }} aria-label="Music volume" />
      </Row>
      <Row label={`Music boost · ${Math.round(st.boost * 100)}%`} hint="Raises music above the normal 100% ceiling, up to 200%. A limiter keeps the boost from clipping hard. Saved with the other audio settings.">
        <input type="range" min={1} max={2} step={0.05} value={st.boost} data-testid="music-boost-settings" onChange={(e) => setSt({ boost: +e.target.value })} style={{ width: 180 }} aria-label="Music boost" />
      </Row>
      <Row label={`Music while the narrator speaks · ${Math.round(st.duck * 100)}%`} hint="The soundtrack eases down to this level while narration or the coach voice is speaking, then comes back. Default 5%. Both levels are saved in Settings.">
        <input type="range" min={0} max={1} step={0.05} value={st.duck} data-testid="music-duck" onChange={(e) => setSt({ duck: +e.target.value })} style={{ width: 180 }} aria-label="Music level while the narrator speaks" />
      </Row>
      <Row label="Shuffle" hint="On: a new random order each time round (never the same track twice in a row). Off: the tracks play in order and repeat.">
        <Toggle on={st.shuffle} onChange={(x) => setSt({ shuffle: x })} label="Shuffle" />
      </Row>
      <Row label="Skip track" hint={now ? `Now playing: ${now.title}${trackArtist(now) ? ` — ${trackArtist(now)}` : ''}${now.album ? ` (${now.album})` : ''}` : st.enabled ? 'Nothing playing right now.' : 'The soundtrack is off.'}>
        <button className="btn sm" disabled={!st.enabled} onClick={() => skipTrack()} data-testid="st-skip"><SkipForward size={13} /> Skip track</button>
      </Row>
      <Row label="Voice ID" hint={`ElevenLabs voice for the recorded clips (default ${DEFAULT_VOICE_ID}). A different voice has to be re-recorded at build time (tools/voiceover/generate.mjs --voice <id>); until then narration stays silent.`}>
        <input className="input mono" style={{ width: 230 }} value={vo.voiceId} onChange={(e) => set({ voiceId: e.target.value.trim() || DEFAULT_VOICE_ID })} aria-label="Voice ID" spellCheck={false} />
        {vo.voiceId !== DEFAULT_VOICE_ID && <button className="btn sm ghost" onClick={() => set({ voiceId: DEFAULT_VOICE_ID })}>Default</button>}
      </Row>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.5 }}>Voice generated with ElevenLabs. All 22 sound effects and the licence ceremony sounds supplied by Liam. {SOUNDTRACK_CREDIT}. The generated voice (Voice · Profile Settings) still covers anything that isn’t recorded, such as names and lap times.</div>
    </Card>
  )
}
