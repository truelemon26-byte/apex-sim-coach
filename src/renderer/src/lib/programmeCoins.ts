import { programmeRewards } from '@shared/programme/rewards'
import { tx } from '@shared/career/engine'
import type { Progress } from '@shared/types'
import { useApp } from './store'
import { useCareer } from './career'

/** Pay any newly earned programme coins into the active career. Each reward pays once. */
export function grantProgrammeCoins(progress: Progress): Progress {
  const career = useCareer.getState()
  if (!career.st.started) return progress
  const earned = programmeRewards(progress, progress.watchedVideos ?? [])
  const paid = new Set(progress.programmePaid ?? [])
  const fresh = earned.filter((r) => !paid.has(r.id))
  if (!fresh.length) return progress
  const total = fresh.reduce((a, r) => a + r.amount, 0)
  career.act((st) => fresh.reduce((s, r) => tx(s, r.amount, 'bonus', r.label, r.id), st), { ok: `+${total} Apex coins from the programme` })
  return { ...progress, programmePaid: [...paid, ...fresh.map((r) => r.id)] }
}
