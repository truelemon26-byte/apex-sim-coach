// Visible garage theme wash and placed décor. Reads the saved cosmetics; nothing here is a photo.
import { garageLook, type CareerState } from '@shared/career'

export function GarageDressing({ st }: { st: Pick<CareerState, 'cosmetics'> }) {
  const look = garageLook(st)
  return (
    <div data-testid="garage-dressing" data-theme={look.theme?.id ?? 'default'} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
      {look.theme && <div data-testid="garage-theme-wash" style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${look.theme.wash}, ${look.theme.wall})`, mixBlendMode: 'multiply' }} />}
      {look.theme && <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 6, background: look.theme.light, boxShadow: `0 0 18px ${look.theme.light}` }} />}
      {look.decor.includes('dc-neon') && <div data-testid="garage-decor-dc-neon" style={{ position: 'absolute', top: 18, left: '50%', transform: 'translateX(-50%)', fontWeight: 900, letterSpacing: '0.28em', color: '#ff4d8d', textShadow: '0 0 8px #ff2d55, 0 0 22px #ff2d55', fontSize: 22 }}>APEX</div>}
      {look.decor.includes('dc-trophy-shelf') && (
        <div data-testid="garage-decor-dc-trophy-shelf" style={{ position: 'absolute', left: 16, top: 28, width: 92, height: 28, borderRadius: 4, background: 'linear-gradient(180deg, #3a3324, #1a160f)', border: '1px solid #ffd23f', boxShadow: '0 0 12px rgba(255,210,63,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: '0 6px 3px' }}>
          {[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 14 + i * 2, background: '#ffd23f', borderRadius: '4px 4px 1px 1px' }} />)}
        </div>
      )}
      {look.decor.includes('dc-tool-wall') && (
        <div data-testid="garage-decor-dc-tool-wall" style={{ position: 'absolute', right: 16, top: 36, width: 70, height: 54, borderRadius: 4, background: '#2a3038', border: '1px solid #9aa3b5', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: 6 }}>
          {Array.from({ length: 8 }).map((_, i) => <span key={i} style={{ background: i % 2 ? '#c5cdd8' : '#8b95a5', borderRadius: 2 }} />)}
        </div>
      )}
      {look.decor.includes('dc-chequer-floor') && <div data-testid="garage-decor-dc-chequer-floor" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 28, background: 'repeating-conic-gradient(#f2f2f2 0% 25%, #111 0% 50%) 0 0 / 16px 16px', opacity: 0.9 }} />}
    </div>
  )
}
