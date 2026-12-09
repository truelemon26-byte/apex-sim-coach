// Animated SVG diagrams for the Car Mechanics explainers. Each loops gently to show the effect
// of the setting (not physically exact — illustrative).
import { motion } from 'framer-motion'
import type { DiagramKind } from '@shared/mechanics/systems'

const A = '#ff2d55', C = '#22d3ee', G = '#35f29a', Y = '#ffc83d', D = 'rgba(255,255,255,0.14)', T = 'rgba(255,255,255,0.55)'
const loop = (duration = 3, delay = 0) => ({ duration, repeat: Infinity, repeatType: 'reverse' as const, ease: 'easeInOut' as const, delay })

function CarTop({ x = 110, y = 30 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={20} y={0} width={60} height={140} rx={24} fill="rgba(255,255,255,0.05)" stroke={D} strokeWidth={2} />
      <rect x={30} y={45} width={40} height={40} rx={8} fill="rgba(255,255,255,0.04)" stroke={D} />
      {[[2, 14], [80, 14], [2, 100], [80, 100]].map(([wx, wy], i) => <rect key={i} x={wx} y={wy} width={18} height={30} rx={5} fill="#1b1f2a" stroke={T} strokeWidth={1.5} />)}
    </g>
  )
}
function Label({ x, y, children, c = T, anchor = 'middle' }: { x: number; y: number; children: string; c?: string; anchor?: 'start' | 'middle' | 'end' }) {
  return <text x={x} y={y} fill={c} fontSize={11} fontWeight={700} textAnchor={anchor} style={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>{children}</text>
}
function Tyre({ x, y, w = 26, h = 70, children }: { x: number; y: number; w?: number; h?: number; children?: React.ReactNode }) {
  return <g transform={`translate(${x} ${y})`}><rect x={-w / 2} y={-h / 2} width={w} height={h} rx={7} fill="#1b1f2a" stroke={T} strokeWidth={2} />{children}</g>
}

export function Diagram({ kind, size = 320 }: { kind: DiagramKind; size?: number }) {
  return (
    <svg viewBox="0 0 320 200" width={size} height={(size * 200) / 320} style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="dg-hot" x1="0" x2="1"><stop offset="0" stopColor={C} /><stop offset="0.5" stopColor={Y} /><stop offset="1" stopColor={A} /></linearGradient>
        <filter id="dg-glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      {render(kind)}
    </svg>
  )
}

function render(kind: DiagramKind) {
  switch (kind) {
    case 'brake-bias': return (
      <g>
        <CarTop />
        <motion.rect x={112} y={44} width={18} height={30} rx={5} fill={A} filter="url(#dg-glow)" animate={{ opacity: [0.35, 1] }} transition={loop(1.6)} />
        <motion.rect x={190} y={44} width={18} height={30} rx={5} fill={A} filter="url(#dg-glow)" animate={{ opacity: [0.35, 1] }} transition={loop(1.6)} />
        <motion.rect x={112} y={130} width={18} height={30} rx={5} fill={A} animate={{ opacity: [0.15, 0.55] }} transition={loop(1.6)} />
        <motion.rect x={190} y={130} width={18} height={30} rx={5} fill={A} animate={{ opacity: [0.15, 0.55] }} transition={loop(1.6)} />
        <rect x={250} y={30} width={12} height={140} rx={6} fill={D} />
        <motion.rect x={250} width={12} rx={6} fill="url(#dg-hot)" animate={{ y: [72, 52, 72], height: [98, 118, 98] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }} />
        <Label x={256} y={22}>Front</Label><Label x={256} y={190}>Rear</Label>
        <Label x={60} y={60} c={A}>More bite</Label><Label x={60} y={150}>Less</Label>
        <motion.path d="M160 6 L160 24" stroke={Y} strokeWidth={3} markerEnd="" animate={{ y: [0, 6, 0] }} transition={{ duration: 1.2, repeat: Infinity }} />
        <Label x={160} y={198} c={Y}>Weight moves forward</Label>
      </g>
    )
    case 'brake-pressure': return (
      <g>
        <path d="M40 170 L40 40" stroke={D} strokeWidth={2} /><path d="M40 170 L290 170" stroke={D} strokeWidth={2} />
        <Label x={165} y={192}>Pedal travel</Label><Label x={30} y={30} anchor="start">Brake force</Label>
        <motion.path d="M40 170 Q140 150 280 60" fill="none" stroke={C} strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1 }} />
        <motion.path d="M40 170 Q110 110 220 40" fill="none" stroke={A} strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1, delay: 0.3 }} />
        <path d="M40 80 L290 80" stroke={Y} strokeDasharray="5 5" /><Label x={286} y={74} c={Y} anchor="end">Lock-up limit</Label>
        <Label x={276} y={52} c={C} anchor="end">Lower pressure</Label><Label x={160} y={46} c={A} anchor="end">Higher</Label>
      </g>
    )
    case 'brake-ducts': return (
      <g>
        <circle cx={200} cy={100} r={62} fill="#1b1f2a" stroke={T} strokeWidth={2} />
        <motion.circle cx={200} cy={100} r={40} fill="none" stroke={A} strokeWidth={10} animate={{ stroke: [A, Y, C, Y, A] }} transition={{ duration: 5, repeat: Infinity }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.path key={i} d={`M20 ${70 + i * 15} C80 ${70 + i * 15} 110 ${90 + i * 5} 150 ${92 + i * 4}`} fill="none" stroke={C} strokeWidth={2} strokeDasharray="8 10"
            animate={{ strokeDashoffset: [0, -36] }} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear', delay: i * 0.1 }} />
        ))}
        <rect x={10} y={62} width={30} height={76} rx={8} fill="rgba(34,211,238,0.12)" stroke={C} />
        <Label x={25} y={54} c={C}>Duct</Label><Label x={200} y={190}>Disc temperature</Label>
      </g>
    )
    case 'engine-map': case 'fuel-map': {
      const fuel = kind === 'fuel-map'
      return (
        <g>
          <path d="M40 170 L40 30 M40 170 L290 170" stroke={D} strokeWidth={2} />
          <Label x={165} y={192}>{fuel ? 'Laps' : 'Throttle'}</Label><Label x={30} y={22} anchor="start">{fuel ? 'Fuel left' : 'Torque'}</Label>
          {fuel ? <>
            <motion.path d="M40 40 L270 160" stroke={A} strokeWidth={3} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.8 }} />
            <motion.path d="M40 40 L290 125" stroke={G} strokeWidth={3} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.8, delay: 0.2 }} />
            <Label x={230} y={170} c={A}>Rich</Label><Label x={286} y={112} c={G} anchor="end">Lean</Label>
          </> : <>
            <motion.path d="M40 170 C70 60 120 45 290 40" stroke={A} strokeWidth={3} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1 }} />
            <motion.path d="M40 170 C140 160 200 70 290 52" stroke={C} strokeWidth={3} fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1, delay: 0.25 }} />
            <Label x={110} y={60} c={A}>Aggressive</Label><Label x={220} y={120} c={C}>Smooth</Label>
          </>}
        </g>
      )
    }
    case 'tc': case 'abs': {
      const tc = kind === 'tc'
      return (
        <g>
          <path d="M20 160 L300 160" stroke={D} strokeWidth={2} />
          <Label x={160} y={190}>{tc ? 'Wheel slip on exit' : 'Wheel lock under braking'}</Label>
          <motion.path d={tc ? 'M20 150 C80 150 100 60 140 70 C170 80 180 120 210 115 C240 110 260 140 300 140' : 'M20 70 C60 70 90 150 130 140 C160 130 170 80 200 90 C230 100 260 130 300 130'}
            fill="none" stroke={Y} strokeWidth={2.5} strokeDasharray="4 4" />
          <motion.path d={tc ? 'M20 150 C80 150 100 105 140 108 C170 110 180 118 210 116 C240 114 260 140 300 140' : 'M20 70 C60 70 90 108 130 106 C160 104 170 98 200 100 C230 102 260 130 300 130'}
            fill="none" stroke={G} strokeWidth={3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }} />
          <path d="M20 105 L300 105" stroke={A} strokeDasharray="6 5" /><Label x={296} y={98} c={A} anchor="end">{tc ? 'Slip threshold' : 'Lock threshold'}</Label>
          <Label x={70} y={40} c={Y}>Without</Label><Label x={70} y={56} c={G}>{tc ? "With TC" : "With ABS"}</Label>
          {[0, 1, 2].map((i) => <motion.circle key={i} cx={140 + i * 32} cy={104} r={4} fill={A} animate={{ scale: [0, 1.6, 0], opacity: [0, 1, 0] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.3 }} />)}
        </g>
      )
    }
    case 'diff': return (
      <g>
        <Tyre x={60} y={100} /><Tyre x={260} y={100} />
        <path d="M73 100 L247 100" stroke={T} strokeWidth={4} />
        <motion.circle cx={160} cy={100} r={26} fill="#1b1f2a" stroke={Y} strokeWidth={3} animate={{ rotate: 360 }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }} style={{ originX: '160px', originY: '100px' }} />
        {[0, 60, 120, 180, 240, 300].map((a) => <motion.rect key={a} x={157} y={70} width={6} height={10} fill={Y} animate={{ rotate: [a, a + 360] }} transition={{ duration: 3, repeat: Infinity, ease: 'linear' }} style={{ originX: '160px', originY: '100px' }} />)}
        <motion.path d="M60 40 L60 20" stroke={C} strokeWidth={4} animate={{ pathLength: [0.3, 1] }} transition={loop(1.5)} />
        <motion.path d="M260 40 L260 10" stroke={A} strokeWidth={4} animate={{ pathLength: [0.6, 1] }} transition={loop(1.5)} />
        <Label x={60} y={160} c={C}>Inside wheel</Label><Label x={260} y={160} c={A}>Outside wheel</Label>
        <Label x={160} y={150} c={Y}>Locking = shared torque</Label>
      </g>
    )
    case 'gearing': return (
      <g>
        <path d="M30 170 L300 170 M30 170 L30 30" stroke={D} strokeWidth={2} />
        <Label x={165} y={192}>Road speed</Label><Label x={22} y={22} anchor="start">RPM</Label>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <motion.path key={i} d={`M${30 + i * 40} ${i ? 110 : 170} L${80 + i * 40} 45`} stroke={i % 2 ? C : A} strokeWidth={3} fill="none"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: i * 0.45, repeat: Infinity, repeatDelay: 3.2 }} />
        ))}
        <path d="M30 45 L300 45" stroke={Y} strokeDasharray="6 5" /><Label x={296} y={38} c={Y} anchor="end">Limiter</Label>
      </g>
    )
    case 'tyre-pressure': return (
      <g>
        <path d="M20 160 L300 160" stroke={T} strokeWidth={2} />
        <motion.ellipse cx={95} cy={110} rx={52} fill="#1b1f2a" stroke={C} strokeWidth={3} animate={{ ry: [50, 46, 50] }} transition={{ duration: 2, repeat: Infinity }} />
        <motion.rect x={65} y={157} height={6} rx={3} fill={C} animate={{ width: [60, 64, 60] }} transition={{ duration: 2, repeat: Infinity }} />
        <motion.circle cx={225} cy={110} r={50} fill="#1b1f2a" stroke={A} strokeWidth={3} />
        <rect x={210} y={157} width={30} height={6} rx={3} fill={A} />
        <Label x={95} y={40} c={C}>Lower</Label><Label x={95} y={190}>Bigger patch · more flex</Label>
        <Label x={225} y={40} c={A}>Higher</Label><Label x={225} y={190}>Smaller · sharper</Label>
      </g>
    )
    case 'tyre-temp': return (
      <g>
        <Tyre x={160} y={95} w={150} h={110}>
          {[0, 1, 2].map((i) => <motion.rect key={i} x={-70 + i * 47} y={-50} width={44} height={100} rx={6}
            animate={{ fill: i === 0 ? [C, Y, A, Y] : i === 1 ? [C, Y, Y, C] : [C, C, Y, C] }} transition={{ duration: 6, repeat: Infinity }} opacity={0.8} />)}
        </Tyre>
        <Label x={113} y={170}>Inside</Label><Label x={160} y={170}>Middle</Label><Label x={207} y={170}>Outside</Label>
        <Label x={160} y={194} c={Y}>Read I / M / O after a timed lap</Label>
      </g>
    )
    case 'camber': return (
      <g>
        <path d="M20 170 L300 170" stroke={T} strokeWidth={2} />
        <rect x={110} y={40} width={100} height={30} rx={8} fill="rgba(255,255,255,0.05)" stroke={D} />
        {[[90, 1], [230, -1]].map(([x, s]) => (
          <motion.g key={x} animate={{ rotate: [0, (s as number) * -8, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: `${x}px`, originY: '168px' }}>
            <rect x={(x as number) - 15} y={98} width={30} height={70} rx={7} fill="#1b1f2a" stroke={C} strokeWidth={2.5} />
          </motion.g>
        ))}
        <path d="M90 100 L90 30 M230 100 L230 30" stroke={D} strokeDasharray="4 4" />
        <Label x={160} y={192} c={C}>Negative camber: tops lean in</Label>
      </g>
    )
    case 'toe': return (
      <g>
        <CarTop />
        <motion.g animate={{ rotate: [0, -7, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '121px', originY: '59px' }}><rect x={112} y={44} width={18} height={30} rx={5} fill="none" stroke={C} strokeWidth={2.5} /></motion.g>
        <motion.g animate={{ rotate: [0, 7, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '199px', originY: '59px' }}><rect x={190} y={44} width={18} height={30} rx={5} fill="none" stroke={C} strokeWidth={2.5} /></motion.g>
        <motion.g animate={{ rotate: [0, 5, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '121px', originY: '145px' }}><rect x={112} y={130} width={18} height={30} rx={5} fill="none" stroke={G} strokeWidth={2.5} /></motion.g>
        <motion.g animate={{ rotate: [0, -5, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '199px', originY: '145px' }}><rect x={190} y={130} width={18} height={30} rx={5} fill="none" stroke={G} strokeWidth={2.5} /></motion.g>
        <Label x={60} y={64} c={C}>Toe-out</Label><Label x={60} y={150} c={G}>Toe-in</Label>
        <Label x={260} y={64}>Turn-in</Label><Label x={260} y={150}>Stability</Label>
      </g>
    )
    case 'caster': return (
      <g>
        <path d="M20 170 L300 170" stroke={T} strokeWidth={2} />
        <circle cx={160} cy={130} r={40} fill="#1b1f2a" stroke={T} strokeWidth={2} />
        <motion.line x1={160} y1={130} x2={160} y2={20} stroke={Y} strokeWidth={4} animate={{ rotate: [0, -14, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '160px', originY: '130px' }} />
        <path d="M160 170 L160 20" stroke={D} strokeDasharray="4 4" />
        <Label x={230} y={60} c={Y}>Steering axis</Label><Label x={160} y={192}>More caster = more self-centring</Label>
      </g>
    )
    case 'springs': case 'dampers': {
      const damp = kind === 'dampers'
      return (
        <g>
          <path d="M20 180 L300 180" stroke={T} strokeWidth={2} />
          <motion.g animate={{ y: [0, 22, 0, 12, 0] }} transition={{ duration: damp ? 2.4 : 1.4, repeat: Infinity, ease: damp ? 'easeOut' : 'easeInOut' }}>
            <rect x={90} y={20} width={140} height={34} rx={10} fill="rgba(255,255,255,0.05)" stroke={D} strokeWidth={2} />
          </motion.g>
          <motion.path d="M140 60 l20 8 -40 12 40 12 -40 12 40 12 -40 12 40 12 -20 8" fill="none" stroke={damp ? T : C} strokeWidth={3}
            animate={{ scaleY: [1, 0.78, 1, 0.88, 1] }} transition={{ duration: damp ? 2.4 : 1.4, repeat: Infinity }} style={{ originY: '150px' }} />
          {damp && <motion.rect x={182} y={70} width={20} height={70} rx={4} fill="rgba(255,200,61,0.15)" stroke={Y} strokeWidth={2} animate={{ scaleY: [1, 0.78, 1, 0.88, 1] }} transition={{ duration: 2.4, repeat: Infinity }} style={{ originY: '140px' }} />}
          <circle cx={160} cy={160} r={20} fill="#1b1f2a" stroke={T} strokeWidth={2} />
          <Label x={260} y={110} c={damp ? Y : C}>{damp ? 'Damper' : 'Spring'}</Label>
          {damp && <><Label x={40} y={90} c={C}>Bump ↓</Label><Label x={40} y={110} c={A}>Rebound ↑</Label></>}
        </g>
      )
    }
    case 'arb': return (
      <g>
        <motion.g animate={{ rotate: [0, 6, 0, -6, 0] }} transition={{ duration: 4, repeat: Infinity }} style={{ originX: '160px', originY: '120px' }}>
          <rect x={70} y={40} width={180} height={50} rx={14} fill="rgba(255,255,255,0.05)" stroke={D} strokeWidth={2} />
        </motion.g>
        <Tyre x={60} y={140} w={24} h={60} /><Tyre x={260} y={140} w={24} h={60} />
        <motion.path d="M72 140 L110 140 L110 120 L210 120 L210 140 L248 140" fill="none" stroke={Y} strokeWidth={4} animate={{ d: ['M72 140 L110 140 L110 120 L210 120 L210 140 L248 140', 'M72 132 L110 132 L110 118 L210 122 L210 148 L248 148', 'M72 140 L110 140 L110 120 L210 120 L210 140 L248 140', 'M72 148 L110 148 L110 122 L210 118 L210 132 L248 132', 'M72 140 L110 140 L110 120 L210 120 L210 140 L248 140'] }} transition={{ duration: 4, repeat: Infinity }} />
        <Label x={160} y={190} c={Y}>Bar twists to resist roll</Label>
      </g>
    )
    case 'ride-height': return (
      <g>
        <path d="M10 170 L310 170" stroke={T} strokeWidth={2} />
        <motion.g animate={{ rotate: [0, -3, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '90px', originY: '140px' }}>
          <path d="M40 130 L270 110 L280 80 L200 70 L150 60 L60 100 Z" fill="rgba(255,255,255,0.05)" stroke={D} strokeWidth={2} />
          <motion.path d="M40 140 L280 120" stroke={C} strokeWidth={2} strokeDasharray="6 6" animate={{ strokeDashoffset: [0, -24] }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
        </motion.g>
        <circle cx={80} cy={148} r={22} fill="#1b1f2a" stroke={T} strokeWidth={2} /><circle cx={240} cy={148} r={22} fill="#1b1f2a" stroke={T} strokeWidth={2} />
        <Label x={60} y={40} c={C}>Front low</Label><Label x={260} y={40} c={A}>Rear high = rake</Label>
        <Label x={160} y={194}>Air under the floor makes downforce</Label>
      </g>
    )
    case 'wing': case 'splitter': {
      const front = kind === 'splitter'
      return (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.path key={i} d={front ? `M10 ${60 + i * 14} C100 ${60 + i * 14} 140 ${60 + i * 14 + (i < 3 ? -14 : 10)} 300 ${60 + i * 14 + (i < 3 ? -18 : 14)}` : `M10 ${50 + i * 14} C110 ${50 + i * 14} 170 ${50 + i * 14 - 26} 300 ${50 + i * 14 - 34}`}
              fill="none" stroke={C} strokeWidth={1.6} strokeDasharray="10 12" animate={{ strokeDashoffset: [0, -44] }} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear', delay: i * 0.08 }} />
          ))}
          {front ? <path d="M90 130 L230 130 L235 138 L85 138 Z" fill="#1b1f2a" stroke={Y} strokeWidth={2.5} />
            : <motion.path d="M110 90 Q170 70 230 80 L232 92 Q170 88 110 100 Z" fill="#1b1f2a" stroke={Y} strokeWidth={2.5} animate={{ rotate: [0, 6, 0] }} transition={{ duration: 3, repeat: Infinity }} style={{ originX: '170px', originY: '90px' }} />}
          <motion.path d={front ? 'M160 145 L160 185' : 'M170 108 L170 160'} stroke={A} strokeWidth={4} animate={{ pathLength: [0.4, 1] }} transition={loop(1.5)} />
          <Label x={170} y={196} c={A}>Downforce</Label><Label x={280} y={30} c={C} anchor="end">Drag</Label>
        </g>
      )
    }
    case 'fuel-load': return (
      <g>
        <rect x={100} y={30} width={120} height={140} rx={16} fill="rgba(255,255,255,0.04)" stroke={T} strokeWidth={2} />
        <motion.rect x={104} width={112} rx={12} fill="rgba(255,200,61,0.35)" animate={{ y: [40, 140, 40], height: [126, 26, 126] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} />
        <Label x={160} y={22}>Fuel = weight</Label><Label x={160} y={192} c={Y}>Lighter every lap</Label>
      </g>
    )
  }
}
