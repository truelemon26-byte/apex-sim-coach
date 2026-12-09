import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, Search, Volume2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Card, Page, PageHeader, Tabs, swap } from '../components/ui'
import { TIPS, TIP_CATEGORIES } from '@shared/programme/tips'
import { speak } from '../lib/voice'
import { VideoList, videosForTip } from '../components/YouTube'

const LEVEL_COL = { Beginner: 'green', Intermediate: 'amber', Advanced: 'red' } as const

export default function Tips() {
  const [cat, setCat] = useState<string>('All')
  const [level, setLevel] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All')
  const [q, setQ] = useState('')
  const list = useMemo(() => TIPS.filter((t) => (cat === 'All' || t.category === cat) && (level === 'All' || t.level === level) && `${t.title} ${t.body}`.toLowerCase().includes(q.toLowerCase())), [cat, level, q])
  return (
    <Page>
      <PageHeader eyebrow={`${TIPS.length} tips · ${TIP_CATEGORIES.length} categories`} title="Tips" accent="library" subtitle="Everything a coach would tell you in the paddock — rig, technique, racecraft, setup, data and the mental game."
        right={<>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: 11, color: 'var(--text-3)' }} />
            <input className="input" style={{ paddingLeft: 34, width: 260 }} placeholder="Search tips…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Tabs id="level" value={level} onChange={setLevel} options={['All', 'Beginner', 'Intermediate', 'Advanced'].map((v) => ({ value: v as typeof level, label: v }))} />
        </>} />
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {['All', ...TIP_CATEGORIES].map((c) => (
          <motion.button key={c} whileTap={{ scale: 0.95 }} onClick={() => setCat(c)} className="chip" data-narrate={`${c} tips`}
            style={{ cursor: 'pointer', padding: '7px 14px', fontSize: 12, position: 'relative', background: cat === c ? 'transparent' : undefined, color: cat === c ? '#fff' : undefined, border: cat === c ? '1px solid transparent' : undefined, zIndex: 0 }}>
            {cat === c && <motion.span layoutId="tipcat" style={{ position: 'absolute', inset: 0, borderRadius: 30, background: 'var(--grad)', zIndex: -1 }} />}
            {c}
          </motion.button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        {cat !== 'All' && videosForTip(cat).length > 0 && (
          <motion.div key={cat} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} style={{ marginBottom: 18 }}>
            <Card hover={false} variants={swap} initial="hidden" animate="show"><VideoList videos={videosForTip(cat)} title={`Watch · ${cat}`} /></Card>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div layout className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <AnimatePresence mode="popLayout">
          {list.map((t, i) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, scale: 0.94, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.025 }}>
              <Card style={{ height: '100%' }} variants={undefined}>
                <div className="spread">
                  <span className="chip"><BookOpen size={11} /> {t.category}</span>
                  <span className={`chip ${LEVEL_COL[t.level]}`}>{t.level}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 16, marginTop: 14, lineHeight: 1.35 }}>{t.title}</div>
                <p className="muted" style={{ lineHeight: 1.65, fontSize: 13, marginBottom: 6 }}>{t.body}</p>
                <button className="btn ghost sm" style={{ paddingLeft: 0 }} onClick={() => speak(`${t.title}. ${t.body}`, { priority: 'coach' })} data-narrate="Read tip aloud"><Volume2 size={14} /> Listen</button>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!list.length && <div className="empty">No tips match.</div>}
    </Page>
  )
}
