// Wires the recorded narration + effects to the career: watches the career store for real events (celebrations,
// results, toasts, the try-out, seasons, unlocks) and the tutorial, and ducks everything when AC launches.
// Read-only subscriptions, so the career code itself barely changes (merge-friendly).
import { useCareer, type Celebration } from './career'
import { useApp } from './store'
import { announce, duck, narrateEvent, noteFrame, playSfx, setLaunchProbe, playLicenceCeremony } from './voiceover'
import { stopSpeaking } from './voice'
import { useTutorial } from '../components/career/CareerTutorial'
import { TUTORIAL_STEPS } from '../components/career/tutorialSteps'
import { findRound, interviewFor, nightPlanFor, type CareerState } from '@shared/career'
import { resultMoments } from '@shared/voice/narratorLines'
import { narratorClips } from './narratorPick'

/** The round just entered runs at dusk or night (the season's night plan). */
function enteredRoundIsNight(st: CareerState): boolean {
  for (const s of st.seasons) for (const r of s.rounds) if (r.status === 'entered') { try { return nightPlanFor(s, r).timeOfDay !== 'day' } catch { return false } }
  return false
}
import { celebrationAnnouncement, positionClips, toastClip, tryoutResultClip } from '@shared/voice/voiceover'
import { playCue, type Cue } from './sfx'

/** Grid slot of the round just settled (for the subtle position gained/lost effect). */
function gridOfLastRound(): number | null {
  const s = useCareer.getState()
  const id = s.lastTable?.roundId
  if (!id) return null
  return findRound(s.st, id)?.round.qualifying?.position ?? null
}

/** v1.5.34 the facts of the round just settled (from the press-session facts: grid, night / wet, first win, title fight). */
function lastRoundFacts() {
  const s = useCareer.getState()
  const id = s.lastTable?.roundId
  const f = id ? findRound(s.st, id) : null
  if (!f) return null
  try { return interviewFor(s.st, f.season, f.round)?.facts ?? null } catch { return null }
}

/** Narration for a celebration; purchases are told apart by what the screens put in them. v1.5.34: rich, non-repeating variants. */
export function celebrationClips(c: Celebration): string[] {
  const base = celebrationAnnouncement(c).clips
  if ((c.kind === 'podium' || c.kind === 'result') && !c.fixture) {
    const frags = base.filter((id) => id.startsWith('frag.') || id.startsWith('pos.'))
    const generic = base.filter((id) => !frags.includes(id))
    if (/Clubman Cup/.test(c.sub ?? '')) return [...frags, ...narratorClips(resultMoments({ position: c.position, dnf: c.title === 'Did not finish' }).slice(0, 1).concat('cup.result'), generic)]
    const f = lastRoundFacts()
    const moments = resultMoments({ position: c.position, grid: f?.grid, field: f?.field, firstWin: f?.firstWin, timeOfDay: f?.timeOfDay, wet: f?.wet,
      titleFight: !!f && !!f.champPos && f.champPos <= 2 && (f.champGap ?? 0) <= 25 && (f.roundsLeft ?? 9) <= 3 })
    return [...frags, ...narratorClips(moments, generic)]
  }
  if (c.kind === 'garage' && /^Bigger premises/.test(c.sub ?? '')) return narratorClips(['garage.upgrade'], base)
  if (c.kind === 'car') return narratorClips(['car.delivered'], base)
  if (c.kind === 'licence') return narratorClips(['licence.granted'], base)
  if (c.kind === 'season') return narratorClips(['season.end'], base)
  if (c.kind === 'purchase') {
    if (c.sub === 'Looking sharp') return ['event.attire']
    if (/ upgrade$/.test(c.title)) return ['event.upgrade']
    if (c.sub === 'Fresh paint') return ['event.livery']
  }
  // v1.5.38 audit: a seat renewal (Team → Seat offers) is a team contract too, not a sponsor signing
  if (c.kind === 'sponsor' && (c.title.startsWith('Signed for ') || c.title.startsWith('Renewed with '))) return ['event.team']
  return celebrationAnnouncement(c).clips
}

/** Effect for the celebration overlay (components/career/parts.tsx): Liam's file for the slot, else the earlier synth cue. */
export function celebrationSfx(c: Celebration) {
  const a = celebrationAnnouncement(c, { grid: c.kind === 'result' ? gridOfLastRound() : null })
  // v1.5.37: licence ceremony clips (reveal, firework, celebrate) from resources/licences/sfx, when Liam supplied them
  if (c.kind === 'licence' && playLicenceCeremony()) return
  if (a.sfx && playSfx(a.sfx)) return // Liam's own file for this slot
  if (a.sfxFallback && playSfx(a.sfxFallback)) return // v1.5.36: new slot not recorded yet → the older slot's file
  // no file in the slot: the earlier synthesised cue, exactly as before (playCue respects the effects switch and AC)
  const legacy: Cue | null = c.kind === 'sponsor' ? 'sign' : c.kind === 'podium' || c.kind === 'season' ? 'trophy' : c.kind === 'licence' ? 'unlock' : null
  if (legacy) playCue(legacy)
}

/** Clubman Cup invite (cup branch: call when the invite card first shows). */
export function announceCupInvite() { playSfx('sfx.invite'); narrateReview(...narratorClips(['cup.invite'], ['cup.invite'])) }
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
export function announceFreeRoamMilestone() { playSfx('sfx.trophy'); narrateReview(...narratorClips(['freeroam.milestone'], ['freeroam.milestone'])) }
/** v1.5.34 Press Room opened with journalists waiting. */
export function announcePressRoom() { narrateReview(...narratorClips(['press.intro'])) }
/** v1.5.34 Free Roam drive launched from the Free Roam tab (said before AC takes over, then everything ducks). */
export function announceFreeRoamStart() { narrateReview(...narratorClips(['freeroam.start'])) }
export const FREE_ROAM_NARRATOR_TEXT: Record<'freeroam.job' | 'freeroam.record' | 'freeroam.rival' | 'freeroam.localhero' | 'freeroam.drivetotrack', string> = {
  'freeroam.job': 'Sponsor job complete. Clean driving on the open road pays off.',
  'freeroam.record': 'New Free Roam personal best! Telemetry logged and bonus paid.',
  'freeroam.rival': 'Rival road run conquered! Faster than their benchmark and the purse is yours.',
  'freeroam.localhero': 'Map fully explored! You have earned a Local Hero race invite.',
  'freeroam.drivetotrack': 'Clean drive to the circuit complete. Your pre-weekend bonus is ready.'
}
export function announceFreeRoamEvent(clip: keyof typeof FREE_ROAM_NARRATOR_TEXT) { playSfx('sfx.trophy'); narrateReview(...narratorClips(['freeroam.milestone'], ['freeroam.milestone'])); return FREE_ROAM_NARRATOR_TEXT[clip] }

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
    if (n.st.seasons.length > p.st.seasons.length) narrateReview(...narratorClips(['season.start'], ['season.start']))
    if (n.st.pendingCrash && !p.st.pendingCrash) narrateReview('race.crash')
    // championship silverware (season end)
    const fresh = n.st.trophies.filter((t) => !p.st.trophies.some((x) => x.id === t.id))
    if (fresh.some((t) => t.tier === 'championship' && t.seasonId)) { playSfx('sfx.championship'); narrateReview(...narratorClips(['season.champion'], ['season.champion'])) }
    else if (fresh.some((t) => t.seasonId && t.title.startsWith('Championship P'))) narrateReview('season.podium')
    // Free Roam mileage milestone (release-demo): a drive just recorded added a milestone (a loaded save never counts)
    const nf = n.st.freeRoam?.stats, pf = p.st.freeRoam?.stats
    if (nf && (nf.awarded.length > (pf?.awarded.length ?? 0)) && nf.sessions === (pf?.sessions ?? 0) + 1) announceFreeRoamMilestone()
    // unlock reveals
    if (n.unlockQueue.length > p.unlockQueue.length && !n.unlockQueue.at(-1)?.preview) { const trophy = n.unlockQueue.slice(p.unlockQueue.length).some((u) => u.def.kind === 'trophy'); narrateReview(...(trophy ? narratorClips(['trophy.award'], ['trophy.award']) : ['event.unlock'])) }
    // events that only surface as a toast (saves, loan, bailout, entry, benchmark, rival challenge, sale)
    if (n.toast && n.toast !== p.toast) {
      const t = n.toast.text
      const id = /^Sold for /.test(t) ? 'event.sale' : toastClip(t)
      // v1.5.34 richer variants for a few toast events (the original clip stays the fallback)
      if (id === 'weekend.entered') { const night = enteredRoundIsNight(n.st); narrateReview(...narratorClips([night ? 'weekend.night' : 'weekend.buildup'], [id])) }
      else if (id === 'event.challenge') narrateReview(...narratorClips(['rival.challenge'], [id]))
      else if (/^New bay marked out/.test(t)) narrateReview(...narratorClips(['garage.bay']))
      else if (id) narrateReview(id)
    }
  }))
  offs.push(useTutorial.subscribe((n, p) => {
    if (n.active && (n.step !== p.step || !p.active)) { const s = TUTORIAL_STEPS[n.step]; if (s) announce([`tutorial.${s.id}`], { kind: 'screen', key: `tutorial.${s.id}` }) }
  }))
  offs.push(useApp.subscribe((n, p) => { if (n.frame && n.frame !== p.frame) noteFrame() }))
  return () => offs.forEach((o) => o())
}
