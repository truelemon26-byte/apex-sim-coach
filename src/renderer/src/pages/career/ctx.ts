import { createContext, useContext } from 'react'
import { buildProfile, recommendSetup } from '@shared/mechanics/recommend'
import { cardForSession } from '@shared/legends'
import { GATE_TESTS, STAGES as CH_STAGES, type ChallengeState } from '@shared/challenges'
import { unlockedSystems, type CareerCar, type LicenceContext, type Round, type Stage } from '@shared/career'
import type { TrackEntry } from '@shared/tracklib/library'
import type { ConfirmReq } from '../../components/career/parts'

export type CareerTab = 'hub' | 'dealer' | 'garage' | 'driver' | 'helmets' | 'licences' | 'season' | 'weekend' | 'team' | 'ledger' | 'trophies' | 'trophyroom' | 'rivals' | 'about' | 'tryout' | 'saves' | 'cup' | 'freeroam' | 'press' | 'feed' | 'calendar' | 'story'
export const Ctx = createContext<{ ask: (r: ConfirmReq) => void; go: (t: CareerTab, sel?: string) => void; sel: string | null }>({ ask: () => {}, go: () => {}, sel: null })
export const useCtx = () => useContext(Ctx)

export function licenceCtx(ch: ChallengeState): LicenceContext {
  const programmeTests = GATE_TESTS.filter((g) => ch.passes[g.id]).length
  const passedStages = CH_STAGES.filter((s) => ch.passes[s.id])
  return { programmeTests, challenges: passedStages.length, passedTiers: [...new Set(passedStages.map((s) => s.tier))] }
}

/** Setup recommendations from the existing setup engine, filtered to what the car's upgrade stage has unlocked. */
export function stageSetup(car: CareerCar, stage: Stage, round: Pick<Round, 'track'> | null, entries: TrackEntry[], beginner: boolean) {
  const sim = round?.track.sim ?? car.sims[0]?.sim ?? 'ac'
  const card = round ? cardForSession({ sim, track: round.track.folder, trackKey: round.track.key }, entries) : null
  const adv = recommendSetup({ sim, car: { name: car.name, class: car.class, drivetrain: car.drivetrain }, trackName: round?.track.name ?? 'a typical club circuit', profile: buildProfile({ card }), beginner })
  const allowed = new Set(unlockedSystems(stage))
  return { items: adv.items.filter((i) => allowed.has(i.system)), locked: adv.items.filter((i) => !allowed.has(i.system)).length, caveat: adv.caveat }
}
