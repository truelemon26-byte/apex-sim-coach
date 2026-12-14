// YouTube embed for lessons, tips and tracks. Only IDs verified through YouTube's oEmbed endpoint
// (tools/youtube/verify.py -> shared/programme/videos.json) are ever shown.
// Click-to-play: the thumbnail loads first (fast, private); the player only loads when you press play.
// The main process supplies an HTTP Referer for YouTube requests so embedding works from file://
// (fixes YouTube player error 153). "Open on YouTube" is always available as a fallback.
import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, Play, MonitorPlay as Youtube } from 'lucide-react'
import { useState } from 'react'
import videos from '@shared/programme/videos.json'
import { stopSpeaking } from '../lib/voice'
import { useApp } from '../lib/store'
import { grantProgrammeCoins } from '../lib/programmeCoins'

export interface Video { id: string; title: string; author: string }
const V = videos as unknown as { weeks: Record<string, Video[]>; tips: Record<string, Video[]>; tracks: Record<string, Video[]>; verifiedAt: string }

export const videosForWeek = (title: string): Video[] => V.weeks[title] ?? []
export const videosForTip = (category: string): Video[] => V.tips[category] ?? []
export function videosForTrack(name: string, circuit?: string): Video[] {
  const n = `${name} ${circuit ?? ''}`.toLowerCase()
  for (const [k, list] of Object.entries(V.tracks)) if (n.includes(k)) return list
  return []
}
export const videosVerifiedAt = V.verifiedAt

const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`

export function YouTubeEmbed({ video, compact }: { video: Video; compact?: boolean }) {
  const [playing, setPlaying] = useState(false)
  const [thumbOk, setThumbOk] = useState(true)
  return (
    <div className="yt" style={{ borderRadius: 14, overflow: 'hidden', border: '1px solid var(--line-hi)', background: '#000' }}>
      <div style={{ position: 'relative', aspectRatio: '16 / 9' }}>
        <AnimatePresence mode="wait">
          {playing ? (
            <motion.iframe key="player" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title={video.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
          ) : (
            <motion.button key="thumb" className="yt-thumb" onClick={() => { stopSpeaking(); setPlaying(true); const { progress, saveProgress } = useApp.getState(); if (!(progress.watchedVideos ?? []).includes(video.id)) saveProgress(grantProgrammeCoins({ ...progress, watchedVideos: [...(progress.watchedVideos ?? []), video.id] })) }} data-narrate={`Play video: ${video.title}`}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} whileHover="hover"
              style={{ position: 'absolute', inset: 0, border: 0, padding: 0, cursor: 'pointer', background: '#07080c' }}>
              {thumbOk && <motion.img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" onError={() => setThumbOk(false)} variants={{ hover: { scale: 1.04 } }} transition={{ duration: 0.5 }}
                style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.8 }} />}
              {!thumbOk && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><Youtube size={48} color="#ff2d55" /></div>}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.05) 40%, rgba(0,0,0,0.85))' }} />
              <motion.div variants={{ hover: { scale: 1.12 } }} style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -30, marginTop: -30, width: 60, height: 60, borderRadius: '50%', background: 'var(--grad)', display: 'grid', placeItems: 'center', boxShadow: '0 0 40px -6px var(--accent-glow)' }}>
                <Play size={24} fill="#fff" color="#fff" style={{ marginLeft: 3 }} />
              </motion.div>
              <div style={{ position: 'absolute', left: 14, right: 14, bottom: 12, textAlign: 'left' }}>
                <div style={{ fontWeight: 600, fontSize: compact ? 12.5 : 14, lineHeight: 1.3, color: '#fff', textShadow: '0 1px 8px #000' }}>{video.title}</div>
                <div className="dim" style={{ fontSize: 11.5, marginTop: 3 }}>{video.author}</div>
              </div>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <div className="spread" style={{ padding: '8px 12px', background: 'rgba(14,16,24,0.9)' }}>
        <span className="row dim" style={{ gap: 6, fontSize: 11 }}><Youtube size={13} /> {playing ? 'If the player shows an error, open it on YouTube →' : 'YouTube · verified link'}</span>
        <a className="btn ghost sm" href={watchUrl(video.id)} target="_blank" rel="noreferrer" data-narrate="Open on YouTube" style={{ textDecoration: 'none' }}><ExternalLink size={13} /> Open on YouTube</a>
      </div>
    </div>
  )
}

export function VideoList({ videos, title = 'Watch', columns = 2 }: { videos: Video[]; title?: string; columns?: number }) {
  if (!videos.length) return null
  return (
    <div>
      <div className="stat-label row" style={{ gap: 6, marginBottom: 10 }}><Youtube size={13} /> {title}</div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 14 }}>
        {videos.map((v) => <YouTubeEmbed key={v.id} video={v} compact={columns > 1} />)}
      </div>
    </div>
  )
}
