// Race and championship cards use the bundled 1st, 2nd or 3rd podium model. No photo, no install step.
import { bundledTrophyUrl, podiumModelForSavedTrophy, type Trophy } from '@shared/career'
import { TrophyViewer } from './TrophyViewer'
import { useCalm } from '../../lib/motion'

export function RaceTrophyModel({ trophy, size = 96 }: { trophy: Pick<Trophy, 'title' | 'tier'>; size?: number }) {
  const model = podiumModelForSavedTrophy(trophy)
  const reduce = useCalm()
  // The viewer and its still are absolutely positioned, so a shrink-to-fit parent collapses to width 0
  // and the card shows empty space. Give the card a real box before the canvas measures itself.
  return (
    <div data-testid="race-trophy-model" data-place={model.id} style={{ width: '100%', height: size, display: 'grid', placeItems: 'center' }}>
      <TrophyViewer file={model.file} full={{ url: bundledTrophyUrl(model.file) }} earned still={model.still} name={model.name} reduce={reduce} view="hero" compact />
    </div>
  )
}
