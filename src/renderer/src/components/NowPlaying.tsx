// 1.5.0-demo "Now playing" widget, in the career screen's top bar. It opens when a track starts, shows the
// artwork, the title, the artist and the album, then collapses to a compact chip after a few seconds (hover or focus
// opens it again). Dj Ap3Xxx clips loop a silent video. Supplied tracks use the still cover from soundtrackCovers.ts,
// with a slow Ken Burns pan. Reduced motion: no animation, and a still poster instead of the looping video.
// The player itself lives in lib/soundtrack.ts. This widget does not own the audio: tray mode destroys the window,
// and the race tray's audio-stop hook calls stopSoundtrack() before that so the music goes silent.
import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play, SkipForward } from 'lucide-react'
import { useEffect, useState } from 'react'
import { trackArtist, type SoundtrackTrack } from '@shared/soundtrack'
import { artUrl, coverUrl, posterUrl, skipTrack, toggleSoundtrack, useSoundtrack } from '../lib/soundtrack'
import { useCalm } from '../lib/motion'

/** How long the widget stays open after a track starts (ms). */
export const NOW_PLAYING_OPEN_MS = 6000

function AlbumArt({ track, size, calm }: { track: SoundtrackTrack; size: number; calm: boolean }) {
  const poster = posterUrl(track.id)
  const webm = artUrl(track.id)
  const cover = track.cover ? coverUrl(track.cover) : null
  const box = { width: size, height: size, borderRadius: 6, overflow: 'hidden', flex: 'none' as const, marginLeft: 4, background: '#000' }
  if (cover) {
    return (
      <div style={box}>
        <img src={cover} alt="" width={size} height={size} data-testid="now-playing-cover" data-motion={calm ? 'still' : 'kenburns'}
          style={{ display: 'block', width: calm ? '100%' : '118%', height: calm ? '100%' : '118%', maxWidth: 'none', objectFit: 'cover', transformOrigin: '42% 38%' }} />
      </div>
    )
  }
  return (
    <div style={box}>
      {calm || !webm
        ? (poster ? <img src={poster} alt="" width={size} height={size} style={{ display: 'block', width: size, height: size, objectFit: 'cover' }} data-testid="now-playing-poster" /> : null)
        : <video src={webm} poster={poster ?? undefined} autoPlay loop muted playsInline width={size} height={size} style={{ display: 'block', width: size, height: size, objectFit: 'cover' }} data-testid="now-playing-art" />}
    </div>
  )
}

export function NowPlaying() {
  const { track, playing, startedSeq, spotify } = useSoundtrack()
  const calm = useCalm()
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (!startedSeq) return
    setOpen(true)
    const t = setTimeout(() => setOpen(false), NOW_PLAYING_OPEN_MS)
    return () => clearTimeout(t)
  }, [startedSeq])
  if (spotify && (spotify.status === 'playing' || spotify.status === 'paused')) {
    return (
      <div data-testid="now-playing" data-source="spotify" role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 10, border: '1px solid var(--line)', maxWidth: 320 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 9.5, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 800 }}>Spotify · {spotify.status}</div>
          <div style={{ fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} data-testid="now-playing-title">{spotify.title || 'Spotify'}</div>
          {spotify.artist && <div className="dim" style={{ fontSize: 11.5 }} data-testid="now-playing-artist">{spotify.artist}</div>}
        </div>
      </div>
    )
  }
  if (!track) return null
  const expanded = open || hover
  const size = expanded ? 48 : 32
  const artist = trackArtist(track)
  const credit = [artist, track.album].filter(Boolean).join(', ')
  const box: React.CSSProperties = { position: 'relative', zIndex: 2, flex: 'none', maxWidth: 120 }
  const body = (
      <div data-testid="now-playing" data-expanded={expanded ? '1' : '0'} role="status" aria-live="polite" aria-label={credit ? `Now playing: ${track.title} by ${credit}` : `Now playing: ${track.title}`}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{ ...(expanded ? { position: 'absolute' as const, left: 0, top: 0, width: 'max-content' } : { position: 'relative' as const }), display: 'flex', alignItems: 'center', gap: 10, padding: expanded ? '8px 10px 8px 8px' : 5, borderRadius: 10, overflow: 'hidden', background: 'linear-gradient(100deg, rgba(8,10,16,0.94) 0%, rgba(18,22,34,0.94) 100%)', border: '1px solid var(--line-hi, rgba(255,255,255,0.14))', boxShadow: '0 18px 40px -18px rgba(0,0,0,0.9)', maxWidth: 360 }}>
      <style>{`@keyframes apex-kenburns { from { transform: scale(1) translate3d(0,0,0); } to { transform: scale(1.06) translate3d(-3%, -2%, 0); } } [data-motion="kenburns"] { animation: apex-kenburns 18s ease-in-out infinite alternate; } @media (prefers-reduced-motion: reduce) { [data-motion="kenburns"] { animation: none; } }`}</style>
      <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: 'var(--accent, #ff2d55)' }} />
      <AlbumArt track={track} size={size} calm={calm} />
      {expanded && (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 9.5, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--accent, #ff2d55)', fontWeight: 800 }}>Now playing</div>
          <div style={{ fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', fontSize: 14, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }} data-testid="now-playing-title">{track.title}</div>
          {artist && <div className="dim" style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }} data-testid="now-playing-artist">{artist}</div>}
          {track.album && <div className="dim" style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }} data-testid="now-playing-album">{track.album}</div>}
        </div>
      )}
      <button className="btn ghost sm" onClick={() => toggleSoundtrack()} aria-label={playing ? 'Pause music' : 'Play music'} title={playing ? 'Pause' : 'Play'} data-testid="now-playing-toggle" style={{ padding: expanded ? '4px 6px' : '2px 4px', flex: 'none' }}>{playing ? <Pause size={expanded ? 15 : 13} /> : <Play size={expanded ? 15 : 13} />}</button>
      <button className="btn ghost sm" onClick={() => skipTrack()} aria-label="Skip track" title="Skip track" data-testid="now-playing-skip" style={{ padding: expanded ? '4px 6px' : '2px 4px', flex: 'none' }}><SkipForward size={expanded ? 15 : 13} /></button>
    </div>
  )
  // Keep the compact footprint in the wrapping top bar. Expanding as an overlay prevents the player
  // from moving out from under the pointer and switching repeatedly between expanded and collapsed.
  const content = (
    <>
      {expanded && (
        <div aria-hidden="true" data-testid="now-playing-space" style={{ visibility: 'hidden', pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: 5, border: '1px solid transparent', overflow: 'hidden', maxWidth: 360 }}>
          <div style={{ width: 32, height: 32, flex: 'none', marginLeft: 4 }} />
          <button className="btn ghost sm" tabIndex={-1} style={{ padding: '2px 4px', flex: 'none' }}><Pause size={13} /></button>
          <button className="btn ghost sm" tabIndex={-1} style={{ padding: '2px 4px', flex: 'none' }}><SkipForward size={13} /></button>
        </div>
      )}
      {body}
    </>
  )
  if (calm) return <div style={box} data-placement="career-bar">{content}</div>
  return (
    <div style={box} data-placement="career-bar">
      <AnimatePresence>
        <motion.div key={track.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>{content}</motion.div>
      </AnimatePresence>
    </div>
  )
}
