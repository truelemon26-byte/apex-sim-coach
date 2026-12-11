// v1.5.2 fair grids: Liam's upgrade stage and the performance index. The index is read from the AC car folder he
// actually launches. Stage 1/2/Race have their own Kunos "Step"/race folders for some cars (ui_car.json carries the
// tuned bhp); where a stage has no folder of its own the base car runs and the upgrade can't be rated, because
// inventing a power gain would break "never invent specs". The briefing says so.
import { allCareerCars } from './mapping'
import { STAGE_LABEL, type Stage } from './catalog'
import type { CareerState, Season } from './engine'

export function stageNoteFor(st: Pick<CareerState, 'cars' | 'modList' | 'links'>, season: Pick<Season, 'carUid'>, stage: Stage, model: string): string | undefined {
  if (stage === 'street') return undefined
  const own = st.cars.find((c) => c.uid === season.carUid)
  const car = own && allCareerCars(st.modList).find((c) => c.id === own.carId)
  const m = car?.sims.find((s) => s.sim === 'ac')
  const variants = Object.values(m?.variants ?? {}).map((v) => v?.toLowerCase())
  if (variants.includes(model.toLowerCase())) return undefined
  return `${STAGE_LABEL[stage]} spec has no separate Assetto Corsa car here, so ${model} is rated as it stands: the upgrade isn’t added to its index.`
}
