// v1.4.3 depth parity: "how it works" step cards (same pattern as the Car Mechanics explainer) so empty
// or early career tabs explain what happens there and always offer a way forward.
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { Card, CardHead } from '../ui'

export function StepGuide({ icon, title, intro, steps, actions, testid }: { icon: ReactNode; title: string; intro?: ReactNode; steps: ReactNode[]; actions?: ReactNode; testid?: string }) {
  return (
    <Card hover={false} style={{ padding: 18 }} data-testid={testid ?? 'step-guide'}>
      <CardHead icon={icon} title={title} />
      {intro && <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.6, marginBottom: 6 }}>{intro}</div>}
      {steps.map((h, i) => (
        <motion.div key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.06 }} className="row"
          style={{ gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: i < steps.length - 1 ? '1px solid var(--line)' : undefined, fontSize: 13.5, lineHeight: 1.5 }}>
          <span style={{ width: 20, height: 20, borderRadius: 6, background: 'rgba(255,45,85,0.18)', color: 'var(--accent)', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, flex: 'none' }}>{i + 1}</span>
          <span>{h}</span>
        </motion.div>
      ))}
      {actions && <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{actions}</div>}
    </Card>
  )
}
