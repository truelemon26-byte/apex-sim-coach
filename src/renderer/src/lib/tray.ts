// v1.5.2 renderer side of "tray during races" (main: src/main/raceTray.ts, docs/TRAY-MODE.md).
//  1. Just before the window is destroyed the main process asks where we are → reply with a snapshot (route, Career tab, the "waiting for AC" marker).
//  2. When a window is recreated after the race it asks once for that snapshot + landing screen, applies it, and says it is ready;
//     the main process then replays the laps / restart signals / AC result it held back, through the normal listeners.
import type { RendererSnapshot } from '@shared/trayMode'
import { api } from './api'
import { resolveRoute, useApp } from './store'
import { useCareer, flushCareerSaves } from './career'
import { useSlots } from './slots'
import { careerUi } from './trayUi'
import { useCup } from './cup'
import { markTrayReopen, stopVoiceover } from './voiceover'
import { stopSoundtrack } from './soundtrack'

const NEEDS_LAUNCH_MARKER = new Set(['weekend', 'stage', 'rival', 'challenge', 'tryout', 'bench', 'cup', 'freeroam'])

export function takeSnapshot(): RendererSnapshot {
  const app = useApp.getState(), career = useCareer.getState()
  const onCareer = app.route === 'career'
  return {
    route: app.route, trackKey: app.trackKey, selectedSessionId: app.selectedSessionId,
    careerTab: onCareer ? careerUi.tab : null, careerSel: onCareer ? careerUi.sel : null,
    careerEntered: useSlots.getState().entered,
    acLaunch: career.acLaunch, gridPlans: career.gridPlans as Record<string, unknown>,
    cupLaunch: useCup.getState().launch ?? null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function waitForMarker(tagId: string, kind: string) {
  if (!NEEDS_LAUNCH_MARKER.has(kind)) return
  const t0 = Date.now()
  const marked = () => (kind === 'cup' ? useCup.getState().launch?.tagId : useCareer.getState().acLaunch?.tagId) === tagId
  while (Date.now() - t0 < 2500 && !marked()) await sleep(40)
}

export async function applyRestore(r: NonNullable<Awaited<ReturnType<typeof api.tray.restore>>>) {
  markTrayReopen() // the screen we land on was already announced before the race: don't say it again (results still play)
  const s = r.snapshot as RendererSnapshot | null
  if (s) {
    useCareer.setState({ acLaunch: (s.acLaunch ?? null) as never, gridPlans: (s.gridPlans ?? {}) as never })
    if (s.cupLaunch) useCup.setState({ launch: s.cupLaunch as never })
    useSlots.setState({ entered: !!s.careerEntered }) // don't show "Continue / Load / New career" again mid-session
    useApp.setState({ trackKey: s.trackKey ?? null, ...(s.selectedSessionId ? { selectedSessionId: s.selectedSessionId } : {}) })
  }
  careerUi.initial = r.landing.route === 'career' ? { tab: r.landing.careerTab, sel: r.landing.careerSel } : null
  useApp.setState(resolveRoute(r.landing.route)) // v1.5.35: an old 'garage' snapshot lands on Settings → Wheel & Hardware
}

export function installTray(): () => void {
  if (!api.tray) return () => {}
  if (api.screenshotMode) (window as unknown as Record<string, unknown>).__apexTray = { takeSnapshot } // test/screenshot hook only
  const off = api.tray.onSnapshotRequest(async (req) => {
    await waitForMarker(req.tagId, req.kind)
    await flushCareerSaves() // a save started a moment ago must reach disk before this renderer is destroyed
    api.tray.reply(req.id, takeSnapshot())
  })
  const offStop = api.tray.onAudioStop?.(() => { stopVoiceover(); stopSoundtrack() }) ?? (() => {})
  let done = false
  const tryRestore = async () => {
    if (done || !useApp.getState().ready || !useCareer.getState().loaded) return
    done = true
    try { const r = await api.tray.restore(); if (r) await applyRestore(r) } catch { /* normal start */ }
    await api.tray.ready().catch(() => {}) // replay held-back events (also resolves a plain start: nothing queued)
  }
  const u1 = useApp.subscribe(() => { void tryRestore() }), u2 = useCareer.subscribe(() => { void tryRestore() })
  void tryRestore()
  return () => { off(); offStop(); u1(); u2() }
}
