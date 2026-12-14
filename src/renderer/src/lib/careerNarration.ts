// Wires the recorded narration + effects to the career: watches the career store for real events (celebrations,
// results, toasts, the try-out, seasons, unlocks) and the tutorial, and ducks everything when AC launches.
// Read-only subscriptions, so the career code itself barely changes (merge-friendly).
import { useCareer, type Celebration } from './career'
import { useApp } from './store'
import { announce, duck, narrateEvent, noteFrame, playSfx, setLaunchProbe } from './voiceover'
import { stopSpeaking } from './voice'
import { useTutorial } from '../components/career/CareerTutorial'
import { TUTORIAL_STEPS } from '../components/career/tutorialSteps'
import { findRound } from '@shared/career'
import { celebrationAnnouncement, positionClips, toastClip, tryoutResultClip } from '@shared/voice/voiceover'
import { playCue, type Cue } from './sfx'

/** Grid slot of the round just settled (for the subtle position gained/lost effect). */
function gridOfLastRound(): number | null {
  const s = useCareer.getState()
  const id = s.lastTable?.roundId
  if (!id) return null
  return findRound(s.st, id)?.round.qualifying?.position ?? null
}

/** Narration for a celebration; purchases are told apart by what the screens put in them. */
export function celebrationClips(c: Celebration): string[] {
  if (c.kind === 'purchase') {
    if (c.sub === 'Looking sharp') return ['event.attire']
    if (/ upgrade$/.test(c.title)) return ['event.upgrade']
    if (c.sub === 'Fresh paint') return ['event.livery']
  }
  if (c.kind === 'sponsor' && c.title.startsWith('Signed for ')) return ['event.team']
  return celebrationAnnouncement(c).clips
}

/** Effect for the celebration overlay (components/career/parts.tsx): Liam's file for the slot, else the earlier synth cue. */
export function celebrationSfx(c: Celebration) {
  const a = celebrationAnnouncement(c, { grid: c.kind === 'result' ? gridOfLastRound() : null })
  if (a.sfx && playSfx(a.sfx)) return // Liam's own file for this slot
  // no file in the slot: the earlier synthesised cue, exactly as before (playCue respects the effects switch and AC)
  const legacy: Cue | null = c.kind === 'sponsor' ? 'sign' : c.kind === 'podium' || c.kind === 'season' ? 'trophy' : c.kind === 'licence' ? 'unlock' : null
  if (legacy) playCue(legacy)
}

/** Clubman Cup invite (cup branch: call when the invite card first shows). */
export function announceCupInvite() { playSfx('sfx.invite'); narrateReview('cup.invite') }
const CUP_INVITE_KEY = 'apex.cupInviteAnnounced'
let cupInviteMem: string | null = null
/** True the first time a given invitation (series:season) is seen; remembered in localStorage so a reopened window stays quiet. */
export function claimCupInviteAnnouncement(key: string): boolean {
  let last: string | null = cupInviteMem
  try { last = localStorage.getItem(CUP_INVITE_KEY) ?? last } catch { /* no storage */ }
  if (last === key) return false
  cupInviteMem = key
  try { localStorage.setItem(CUP_INVITE_KEY, key) } catch { /* no storage */ }
  return true
}
/** Free-roam mileage milestone (free-roam branch: call when a milestone trophy is earned). */
export function announceFreeRoamMilestone() { playSfx('sfx.trophy'); narrateReview('freeroam.milestone') }

const narrateReview = (...ids: string[]) => { stopSpeaking(); return narrateEvent(...ids) }

export function installCareerNarration(): () => void {
  setLaunchProbe(() => useCareer.getState().acLaunch)
  const offs: (() => void)[] = []
  offs.push(useCareer.subscribe((n, p) => {
    // 1. race launch first: duck, and nothing else this tick
    if (n.acLaunch && !p.acLaunch) { duck(); return }
    if (!n.loaded || !p.loaded) return
    // try-out result (the sponsor line follows from its celebration)
    const r = n.st.tryout?.result
    if (r && r.id !== p.st.tryout?.result?.id) { playSfx('sfx.tryout'); narrateReview(tryoutResultClip(r.band, r.reassess)) }
    const fail = n.st.tryout?.lastFail
    if (fail && fail !== p.st.tryout?.lastFail) narrateReview('tryout.failed')
    // celebrations: purchases, results, licences, sponsors, season end
    if (n.celebration && n.celebration !== p.celebration) narrateReview(...celebrationClips(n.celebration))
    // qualifying classification
    if (n.lastTable && n.lastTable !== p.lastTable && n.lastTable.kind.startsWith('qualifying')) {
      const me = n.lastTable.rows.find((x) => x.me)
      if (me) narrateReview(...positionClips('frag.qualified', me.position))
    }
    // session ends without a table: practice, forfeited qualifying
    const was = p.st.active
    if (was && !n.st.active) {
      if (was.kind === 'practice') narrateReview('session.practice')
      else if (was.kind === 'qualifying' && findRound(n.st, was.roundId)?.round.qualiForfeit) narrateReview('session.forfeit')
    }
    // a new season, AC closing mid-session
    if (n.st.seasons.length > p.st.seasons.length) narrateReview('season.start')
    if (n.st.pendingCrash && !p.st.pendingCrash) narrateReview('race.crash')
    // championship silverware (season end)
    const fresh = n.st.trophies.filter((t) => !p.st.trophies.some((x) => x.id === t.id))
    if (fresh.some((t) => t.tier === 'championship' && t.seasonId)) { playSfx('sfx.championship'); narrateReview('season.champion') }
    else if (fresh.some((t) => t.seasonId && t.title.startsWith('Championship P'))) narrateReview('season.podium')
    // Free Roam mileage milestone (release-demo): a drive just recorded added a milestone (a loaded save never counts)
    const nf = n.st.freeRoam?.stats, pf = p.st.freeRoam?.stats
    if (nf && (nf.awarded.length > (pf?.awarded.length ?? 0)) && nf.sessions === (pf?.sessions ?? 0) + 1) announceFreeRoamMilestone()
    // unlock reveals
    if (n.unlockQueue.length > p.unlockQueue.length && !n.unlockQueue.at(-1)?.preview) narrateReview(n.unlockQueue.slice(p.unlockQueue.length).some((u) => u.def.kind === 'trophy') ? 'trophy.award' : 'event.unlock')
    // events that only surface as a toast (saves, loan, bailout, entry, benchmark, rival challenge, sale)
    if (n.toast && n.toast !== p.toast) {
      const t = n.toast.text
      const id = /^Sold for /.test(t) ? 'event.sale' : toastClip(t)
      if (id) narrateReview(id)
    }
  }))
  offs.push(useTutorial.subscribe((n, p) => {
    if (n.active && (n.step !== p.step || !p.active)) { const s = TUTORIAL_STEPS[n.step]; if (s) announce([`tutorial.${s.id}`], { kind: 'screen', key: `tutorial.${s.id}` }) }
  }))
  offs.push(useApp.subscribe((n, p) => { if (n.frame && n.frame !== p.frame) noteFrame() }))
  return () => offs.forEach((o) => o())
}
