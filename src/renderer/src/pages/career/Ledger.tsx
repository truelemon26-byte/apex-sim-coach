import { motion } from 'framer-motion'
import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fmtCr, verifyLedger, type LedgerKind } from '@shared/career'
import { AnimatedNumber, Card, CardHead } from '../../components/ui'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'

export function Ledger() {
  const { st } = useCareer()
  const [kind, setKind] = useState<LedgerKind | 'all'>('all')
  const check = useMemo(() => verifyLedger(st), [st.ledger])
  const kinds = [...new Set(st.ledger.map((e) => e.kind))]
  const income = st.ledger.filter((e) => e.amount > 0 && e.kind !== 'start' && e.kind !== 'refund').reduce((a, e) => a + e.amount, 0)
  const spend = st.ledger.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0)
  const rows = [...st.ledger].reverse().filter((e) => kind === 'all' || e.kind === kind)
  const byKind = kinds.map((k) => ({ k, v: st.ledger.filter((e) => e.kind === k).reduce((a, e) => a + e.amount, 0) })).sort((a, b) => a.v - b.v)
  return (
    <div data-tour="ledger-summary">
      <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr 1fr 1fr', gap: 14 }}>
        <Card style={{ padding: 16 }}><Credits value={st.credits} big /></Card>
        <Card style={{ padding: 16 }}><div className="stat-label">Earned</div><div className="mono" style={{ fontSize: 24, fontWeight: 900, color: 'var(--green)' }}>+<AnimatedNumber value={income} format={(v) => Math.round(v).toLocaleString('en-GB')} /></div></Card>
        <Card style={{ padding: 16 }}><div className="stat-label">Spent</div><div className="mono" style={{ fontSize: 24, fontWeight: 900, color: '#ff6f8a' }}>−<AnimatedNumber value={spend} format={(v) => Math.round(v).toLocaleString('en-GB')} /></div></Card>
        <Card style={{ padding: 16 }}>
          <div className="stat-label">Integrity</div>
          <div className="row" style={{ gap: 8, marginTop: 6 }}>{check.ok ? <><ShieldCheck color="var(--green)" /> <b>Ledger balances</b></> : <><ShieldAlert color="#ff6f8a" /> <b>{check.problems[0]}</b></>}</div>
          <div className="dim" style={{ fontSize: 11 }}>{st.ledger.length} entries, each with a running balance</div>
        </Card>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 2fr', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead title="By category" />
          {byKind.map((x, i) => (
            <button key={x.k} onClick={() => setKind(kind === x.k ? 'all' : x.k)} className="row spread" style={{ width: '100%', fontSize: 12.5, padding: '6px 8px', borderRadius: 8, border: 0, color: 'inherit', cursor: 'pointer', background: kind === x.k ? 'rgba(255,45,85,0.12)' : 'transparent' }}>
              <span style={{ textTransform: 'capitalize' }}>{x.k}</span>
              <motion.span className="mono" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} style={{ color: x.v >= 0 ? 'var(--green)' : '#ff6f8a' }}>{x.v >= 0 ? '+' : ''}{fmtCr(x.v)}</motion.span>
            </button>
          ))}
        </Card>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead title={kind === 'all' ? 'All transactions' : `${kind} transactions`} />
          <div style={{ maxHeight: 520, overflow: 'auto' }}>
            {rows.slice(0, 200).map((e, i) => (
              <motion.div key={e.id} layout initial={{ opacity: 0, x: e.amount >= 0 ? 60 : -60, backgroundColor: e.amount >= 0 ? 'rgba(53,242,154,0.18)' : 'rgba(255,45,85,0.18)' }} animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(0,0,0,0)' }} transition={{ delay: Math.min(i, 20) * 0.035, type: 'spring', stiffness: 160, damping: 20, backgroundColor: { duration: 1.4, delay: Math.min(i, 20) * 0.035 + 0.3 } }} className="row spread" style={{ padding: '7px 4px', borderBottom: '1px solid var(--line)', fontSize: 12.5 }}>
                <div><div>{e.label}</div><div className="dim" style={{ fontSize: 10.5 }}>{new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {e.kind}</div></div>
                <div style={{ textAlign: 'right' }}>
                  <div className="mono" style={{ fontWeight: 800, color: e.amount >= 0 ? 'var(--green)' : '#ff6f8a' }}>{e.amount >= 0 ? '+' : '−'}<AnimatedNumber value={Math.abs(e.amount)} format={(v) => Math.round(v).toLocaleString('en-GB')} duration={0.8} /></div>
                  <div className="dim mono" style={{ fontSize: 10.5 }}>bal {fmtCr(e.balanceAfter)}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
