// Race and championship cards use the bundled 1st, 2nd or 3rd podium model. No photo, no install step.
import { bundledTrophyUrl, podiumModelForSavedTrophy, type Trophy } from '@shared/career'
import { TrophyViewer } from './TrophyViewer'
import { useCalm } from '../../lib/motion'

export function RaceTrophyModel({ trophy, size = 96 }: { trophy: Pick<Trophy, 'title' | 'tier'>; size?: number }) {
  const model = podiumModelForSavedTrophy(trophy)
  const reduce = useCalm()
  return (
    <div data-testid="race-trophy-model" data-place={model.id} style={{ height: size, display: 'grid', placeItems: 'center' }}>
      <TrophyViewer file={model.file} full={{ url: bundledTrophyUrl(model.file) }} earned still={model.still} name={model.name} reduce={reduce} view="hero" compact />
    </div>
  )
}
