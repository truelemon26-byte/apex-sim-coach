// Themed garage room: walls, floor, lights, signage and placed décor. The animated door stays on top and is not tinted.
import { garageLook, type CareerState } from '@shared/career'

export function GarageRoom({ st }: { st: Pick<CareerState, 'cosmetics'> }) {
  const look = garageLook(st)
  const theme = look.theme
  if (!theme) return null
  return (
    <div data-testid="garage-room" data-theme={theme.id} aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: `linear-gradient(180deg, ${theme.wall} 0%, ${theme.wallDeep} 62%, ${theme.floor} 100%)` }}>
      <style>{`
        @keyframes apex-sweep { 0% { transform: translateX(-30%); opacity: .25 } 50% { opacity: .7 } 100% { transform: translateX(40%); opacity: .25 } }
        @keyframes apex-flicker { 0%, 100% { opacity: .85 } 40% { opacity: .55 } 55% { opacity: .95 } }
        @keyframes apex-pulse { 0%, 100% { opacity: .45 } 50% { opacity: .9 } }
        @keyframes apex-dust { 0% { transform: translateY(0); opacity: .15 } 100% { transform: translateY(-18px); opacity: 0 } }
      `}</style>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '58%', background: `repeating-linear-gradient(90deg, ${theme.wallDeep} 0 18px, transparent 18px 46px)`, opacity: 0.35 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%', background: look.decor.includes('dc-chequer-floor') ? 'repeating-conic-gradient(#f2f2f2 0% 25%, #111 0% 50%) 0 0 / 22px 22px' : `linear-gradient(180deg, ${theme.floor}, #05060a)` }} />
      <div data-testid="garage-ambient" style={{ position: 'absolute', top: 10, left: '8%', width: '40%', height: 8, borderRadius: 8, background: theme.light, boxShadow: `0 0 24px ${theme.light}`, animation: theme.anim === 'sweep' ? 'apex-sweep 5.5s ease-in-out infinite' : theme.anim === 'flicker' ? 'apex-flicker 2.4s ease-in-out infinite' : 'apex-pulse 3.2s ease-in-out infinite' }} />
      <div style={{ position: 'absolute', top: 28, right: 18, fontWeight: 900, letterSpacing: '0.22em', color: theme.accent, fontSize: 13 }}>{theme.sign}</div>
      {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ position: 'absolute', left: `${12 + i * 16}%`, bottom: 36, width: 3, height: 3, borderRadius: '50%', background: theme.light, animation: `apex-dust ${3 + i * 0.4}s linear infinite` }} />)}
      {look.decor.includes('dc-neon') && <div data-testid="garage-decor-dc-neon" style={{ position: 'absolute', top: 22, left: '50%', transform: 'translateX(-50%)', fontWeight: 900, letterSpacing: '0.28em', color: '#ff4d8d', textShadow: '0 0 8px #ff2d55, 0 0 22px #ff2d55', fontSize: 22, animation: 'apex-pulse 2.6s ease-in-out infinite' }}>APEX</div>}
      {look.decor.includes('dc-trophy-shelf') && (
        <div data-testid="garage-decor-dc-trophy-shelf" style={{ position: 'absolute', left: 16, top: 48, width: 92, height: 28, borderRadius: 4, background: 'linear-gradient(180deg, #3a3324, #1a160f)', border: `1px solid ${theme.light}`, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: '0 6px 3px' }}>
          {[0, 1, 2].map((i) => <span key={i} style={{ width: 10, height: 14 + i * 2, background: '#ffd23f', borderRadius: '4px 4px 1px 1px' }} />)}
        </div>
      )}
      {look.decor.includes('dc-tool-wall') && (
        <div data-testid="garage-decor-dc-tool-wall" style={{ position: 'absolute', right: 16, top: 52, width: 70, height: 54, borderRadius: 4, background: '#2a3038', border: '1px solid #9aa3b5', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: 6 }}>
          {Array.from({ length: 8 }).map((_, i) => <span key={i} style={{ background: i % 2 ? '#c5cdd8' : '#8b95a5', borderRadius: 2 }} />)}
        </div>
      )}
    </div>
  )
}
