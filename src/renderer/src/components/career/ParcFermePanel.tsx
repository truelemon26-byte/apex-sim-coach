// Garage actions covered by parc fermé: philosophy, rebuild, dyno, service and the engine map.
import {
  ENGINE_MAPS, ENGINE_MAP_LABEL, PHILOSOPHY_LABEL, buildPhilosophy, dynoCalibrate, dynoCalibrationCost, engineHealth, fmtCr,
  parcFermeLock, parcFermeMessage, rebuildCost, rebuildEngine, serviceCost, serviceEngine, setEngineMap,
  type CareerCar, type OwnedCar
} from '@shared/career'
import { useCareer } from '../../lib/career'
import { useCtx } from '../../pages/career/ctx'

export function ParcFermePanel({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const lock = parcFermeLock(st)
  const philosophy = buildPhilosophy(own)
  const health = engineHealth(own)
  const rebuild = rebuildCost(own, def)
  const service = serviceCost(own, def)
  const dyno = dynoCalibrationCost(own, def)
  const philosophyLock = parcFermeMessage(st, 'philosophy')
  const rebuildLock = parcFermeMessage(st, 'rebuild')
  const dynoLock = parcFermeMessage(st, 'dyno')
  const upgradeLock = parcFermeMessage(st, 'upgrade')

  return (
    <div data-testid="parc-ferme-panel" style={{ marginTop: 14, padding: 14, borderRadius: 14, border: '1px solid var(--line)', display: 'grid', gap: 10 }}>
      {lock.locked && <div data-testid="parc-ferme-message" style={{ fontSize: 12.5, lineHeight: 1.45, padding: '8px 10px', borderRadius: 8, background: 'rgba(245,196,81,0.1)', border: '1px solid rgba(245,196,81,0.45)' }}>{lock.message}</div>}
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <b>Build philosophy</b>
        <span className="chip" data-testid="philosophy-chip">{PHILOSOPHY_LABEL[philosophy]}</span>
      </div>
      <div className="dim" style={{ fontSize: 12, lineHeight: 1.45 }}>
        {philosophyLock ?? 'The philosophy follows the parts, cooling and engine map on the car. Parts and cooling stay fixed once the weekend has started.'}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} data-testid="engine-map">
        {ENGINE_MAPS.map((map) => (
          <button key={map} className={'btn sm' + (health.map === map ? ' primary' : '')} data-testid={`engine-map-${map}`} onClick={() => health.map !== map && act((x) => setEngineMap(x, own.uid, map), { ok: `${ENGINE_MAP_LABEL[map]} map selected.` })}>
            {map === 'eco' ? 'Eco' : map === 'standard' ? 'Standard' : 'Aggressive'}
          </button>
        ))}
      </div>
      <div className="dim" style={{ fontSize: 11.5 }}>Engine wear {Math.round(health.wear)}%. A service counts as a repair and stays available during parc fermé.</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button className="btn sm" data-testid="engine-service" disabled={!service || st.credits < service} onClick={() => ask({ title: `Engine service: ${def.name}`, price: service, balance: st.credits, detail: `Takes up to 25 points of wear off (now ${Math.round(health.wear)}%). A service counts as a repair, so it stays available during parc fermé.`, onConfirm: () => act((x) => serviceEngine(x, own.uid, def), { ok: 'Engine serviced.' }) })}>
          Service{service ? ` · ${fmtCr(service)}` : ''}
        </button>
        <button className="btn sm" data-testid="engine-rebuild" disabled={!!rebuildLock || !rebuild || st.credits < rebuild} title={rebuildLock ?? ''} onClick={() => !rebuildLock && ask({ title: `Engine rebuild: ${def.name}`, price: rebuild, balance: st.credits, detail: `Full rebuild: wear ${Math.round(health.wear)}% → 0%.`, onConfirm: () => act((x) => rebuildEngine(x, own.uid, def), { ok: 'Engine rebuilt.' }) })}>
          Rebuild{rebuild ? ` · ${fmtCr(rebuild)}` : ''}
        </button>
        <button className="btn sm" data-testid="dyno-calibrate" disabled={!!dynoLock || !dyno || st.credits < dyno} title={dynoLock ?? ''} onClick={() => !dynoLock && ask({ title: `Dyno calibration: ${def.name}`, price: dyno, balance: st.credits, detail: 'Calibrates every fitted part to 100% now.', onConfirm: () => act((x) => dynoCalibrate(x, own.uid, def), { ok: 'Parts calibrated on the dyno.' }) })}>
          Dyno{dyno ? ` · ${fmtCr(dyno)}` : ''}
        </button>
      </div>
      {rebuildLock && <div className="dim" data-testid="rebuild-lock" style={{ fontSize: 11.5 }}>{rebuildLock}</div>}
      {dynoLock && <div className="dim" data-testid="dyno-lock" style={{ fontSize: 11.5 }}>{dynoLock}</div>}
      {upgradeLock && <div className="dim" data-testid="upgrade-lock" style={{ fontSize: 11.5 }}>{upgradeLock}</div>}
    </div>
  )
}
