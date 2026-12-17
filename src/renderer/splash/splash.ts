// v1.5.38: cold-start intro splash. Plays Liam's intro (VP9/Opus WebM via apexmedia://) while the app starts in the
// background, then tells the main process when it ended / was skipped / failed. The main process closes this window and
// reveals the dashboard once start-up is also ready. Reduce motion (?mode=card) shows a static launch card instead.
import { INTRO_URL } from '@shared/startup'

type Reason = 'ended' | 'skip' | 'error'
const bridge = (window as unknown as { apexSplash?: { onStatus(cb: (t: string) => void): () => void; ended(r: Reason): void } }).apexSplash
const mode = new URLSearchParams(location.search).get('mode') === 'card' ? 'card' : 'video'
const video = document.getElementById('intro') as HTMLVideoElement
const card = document.getElementById('card') as HTMLDivElement
const status = document.getElementById('status') as HTMLSpanElement
const hint = document.getElementById('hint') as HTMLSpanElement

let finished = false
function finish(reason: Reason) {
  if (finished) return
  finished = true
  try { video.pause() } catch { /* already gone */ }
  video.classList.add('done')
  card.classList.add('on')
  hint.style.visibility = 'hidden'
  bridge?.ended(reason)
}

bridge?.onStatus((t) => { status.textContent = t; status.classList.toggle('ready', t === 'Ready') })

if (mode === 'card') {
  document.body.classList.add('card')
  video.remove()
  card.classList.add('on')
} else {
  video.addEventListener('ended', () => finish('ended'))
  video.addEventListener('error', () => finish('error'))
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') finish('skip') })
  window.addEventListener('click', () => finish('skip'))
  video.src = INTRO_URL
  video.volume = 1
  video.play().catch(() => {
    // autoplay with sound refused: play muted rather than not at all
    video.muted = true
    video.play().catch(() => finish('error'))
  })
}
