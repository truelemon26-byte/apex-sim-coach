// Parc fermé notice. Repairs, a service and the engine map stay on the existing upgrade cards.
import { parcFermeLock } from '@shared/career'

export function ParcFermePanel({ st }: { st: Parameters<typeof parcFermeLock>[0] }) {
  const lock = parcFermeLock(st)
  if (!lock.locked) return null
  return (
    <div data-testid="parc-ferme-panel" style={{ marginTop: 14, padding: 14, borderRadius: 14, border: '1px solid rgba(245,196,81,0.45)', background: 'rgba(245,196,81,0.1)' }}>
      <div data-testid="parc-ferme-message" style={{ fontSize: 12.5, lineHeight: 1.45 }}>{lock.message}</div>
    </div>
  )
}
