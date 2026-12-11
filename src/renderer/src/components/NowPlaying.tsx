// 1.5.0-demo "Now playing" widget, in the career screen's top bar. It opens when a track starts, shows the
// animated artwork, the title and "Dj Ap3Xxx", then collapses to a compact chip after a few seconds (hover or focus
// opens it again). Reduced motion: no animation and the still poster instead of the looping artwork.
// The player itself lives in lib/soundtrack.ts. This widget does not own the audio: tray mode destroys the window,
// and the race tray's audio-stop hook calls stopSoundtrack() before that so the music goes silent.
import { AnimatePresence, motion } from 'framer-motion'
import { SkipForward } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SOUNDTRACK_ARTIST } from '@shared/soundtrack'
import { artUrl, posterUrl, skipTrack, useSoundtrack } from '../lib/soundtrack'
import { useCalm } from '../lib/motion'

/** How long the widget stays open after a track starts (ms). */
export const NOW_PLAYING_OPEN_MS = 6000

export function NowPlaying() {
  const { track, playing, startedSeq } = useSoundtrack()
  const calm = useCalm()
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  useEffect(() => {
    if (!startedSeq) return
    setOpen(true)
    const t = setTimeout(() => setOpen(false), NOW_PLAYING_OPEN_MS)
    return () => clearTimeout(t)
  }, [startedSeq])
  if (!track || !playing) return null
  const expanded = open || hover
  const art = artUrl(track.id), poster = posterUrl(track.id)
  const size = expanded ? 48 : 32
  const box: React.CSSProperties = { position: 'relative', zIndex: 2, flex: 'none', maxWidth: expanded ? 340 : 120 }
  const body = (
    <div data-testid="now-playing" data-expanded={expanded ? '1' : '0'} role="status" aria-live="polite" aria-label={`Now playing: ${track.title} by ${SOUNDTRACK_ARTIST}`}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, padding: expanded ? '8px 10px 8px 8px' : 5, borderRadius: 10, overflow: 'hidden', background: 'linear-gradient(100deg, rgba(8,10,16,0.94) 0%, rgba(18,22,34,0.94) 100%)', border: '1px solid var(--line-hi, rgba(255,255,255,0.14))', boxShadow: '0 18px 40px -18px rgba(0,0,0,0.9)', maxWidth: 330 }}>
      <span aria-hidden style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: 'var(--accent, #ff2d55)' }} />
      <div style={{ width: size, height: size, borderRadius: 6, overflow: 'hidden', flex: 'none', marginLeft: 4, background: '#000' }}>
        {calm || !art
          ? (poster ? <img src={poster} alt="" width={size} height={size} style={{ display: 'block', width: size, height: size, objectFit: 'cover' }} data-testid="now-playing-poster" /> : null)
          : <video src={art} poster={poster ?? undefined} autoPlay loop muted playsInline width={size} height={size} style={{ display: 'block', width: size, height: size, objectFit: 'cover' }} data-testid="now-playing-art" />}
      </div>
      {expanded && (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 9.5, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--accent, #ff2d55)', fontWeight: 800 }}>Now playing</div>
          <div style={{ fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', fontSize: 14, letterSpacing: '-0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }} data-testid="now-playing-title">{track.title}</div>
          <div className="dim" style={{ fontSize: 11.5, fontWeight: 700 }} data-testid="now-playing-artist">{SOUNDTRACK_ARTIST}</div>
        </div>
      )}
      <button className="btn ghost sm" onClick={() => skipTrack()} aria-label="Skip track" title="Skip track" data-testid="now-playing-skip" style={{ padding: expanded ? '4px 6px' : '2px 4px', flex: 'none' }}><SkipForward size={expanded ? 15 : 13} /></button>
    </div>
  )
  if (calm) return <div style={box} data-placement="career-bar">{body}</div>
  return (
    <div style={box} data-placement="career-bar">
      <AnimatePresence>
        <motion.div key={track.id} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>{body}</motion.div>
      </AnimatePresence>
    </div>
  )
}
