import { AnimatePresence, motion } from 'framer-motion'
import { Award, Calculator, Flag as FlagIcon, Lock, Medal, Trophy, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Card, CardHead, Page, PageHeader, swap } from '../components/ui'
import { GATE_TESTS, STAGES, TIERS, TIER_FACTOR, CLASS_PACE, LEVEL_FACTOR, BASELINE_STRETCH, MAX_EASE, currentTitle, stageStatus, unlockedMonth, xpLevel, challengeById } from '@shared/challenges'
import { useChallenges } from '../lib/challenges'
import { StageDetail, TierMap, targetText } from '../components/challenges'
import { useApp } from '../lib/store'
import { ChallengeAcLaunch } from '../components/career/acChallengeLaunch'

export default function Challenges() {
  const { st, focus, setFocus } = useChallenges()
  const { profile } = useApp()
  const firstOpen = STAGES.find((s) => stageStatus(s, st) === 'unlocked') ?? STAGES[0]
  const [sel, setSel] = useState<string>(focus ?? firstOpen.id)
  const selC = challengeById(sel) ?? firstOpen
  const [tier, setTier] = useState<string>(selC.kind === 'gate' ? firstOpen.tier : selC.tier)
  useEffect(() => { if (focus) { setSel(focus); const c = challengeById(focus); if (c && c.kind !== 'gate') setTier(c.tier); setFocus(null) } }, [focus])
  const lv = xpLevel(st.xp)
  const passed = STAGES.filter((s) => st.passes[s.id]).length
  const gatesPassed = GATE_TESTS.filter((g) => st.passes[g.id]).length
  const title = currentTitle(st)
  const open = unlockedMonth(st)

  return (
    <Page>
      <PageHeader eyebrow={`Challenge ladder · ${STAGES.length} stages · 12 programme tests`} title="Challenge" accent="ladder"
        subtitle="Timed, rule-checked stages from your first clean laps to a Nordschleife hour. Pass a stage to unlock the next. Targets come with their working shown."
        right={
          <div className="row" style={{ gap: 18 }}>
            <div style={{ textAlign: 'right' }}><div className="stat-label">Level</div><div className="mono" style={{ fontSize: 28, fontWeight: 800 }}>{lv.level}</div></div>
            <div style={{ width: 170 }}>
              <div className="row spread" style={{ fontSize: 11 }}><span className="dim">{st.xp} XP</span><span className="dim">{lv.into}/{lv.need}</span></div>
              <div style={{ height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.07)', marginTop: 6, overflow: 'hidden' }}><motion.div initial={{ width: 0 }} animate={{ width: `${(lv.into / lv.need) * 100}%` }} transition={{ duration: 1.1 }} style={{ height: '100%', background: 'linear-gradient(90deg,#ffc83d,#ff2d55)' }} /></div>
              <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>{title ?? 'No title yet'}</div>
            </div>
          </div>
        } />

      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        {[{ i: Trophy, l: 'Stages passed', v: `${passed}/${STAGES.length}` }, { i: FlagIcon, l: 'Programme tests', v: `${gatesPassed}/12` }, { i: Award, l: 'Badges', v: st.badges.length }, { i: Zap, l: 'Programme open to', v: `Month ${open}` }].map((s, k) => (
          <Card key={s.l} style={{ padding: 14 }} transition={{ delay: k * 0.05 }}>
            <div className="row" style={{ gap: 10 }}><s.i size={18} color="var(--accent)" /><div><div className="stat-label">{s.l}</div><div className="mono" style={{ fontSize: 20, fontWeight: 800 }}>{s.v}</div></div></div>
          </Card>
        ))}
      </div>

      <Card hover={false} style={{ marginTop: 18, padding: '16px 18px 34px' }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {TIERS.map((t) => {
            const list = STAGES.filter((s) => s.tier === t.id)
            const done = list.filter((s) => st.passes[s.id]).length
            const lockedTier = stageStatus(list[0], st) === 'locked'
            const active = tier === t.id
            return (
              <motion.button key={t.id} onClick={() => { setTier(t.id); setSel((list.find((s) => stageStatus(s, st) === 'unlocked') ?? list[0]).id) }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} data-narrate={`${t.label} tier`}
                style={{ position: 'relative', padding: '9px 14px', borderRadius: 12, border: `1px solid ${active ? t.colour : 'var(--line)'}`, background: active ? `${t.colour}22` : 'rgba(255,255,255,0.02)', color: '#fff', cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}>
                {lockedTier ? <Lock size={13} color="var(--text-3)" /> : <Medal size={14} color={t.colour} />}
                <span style={{ fontWeight: 700 }}>{t.label}</span><span className="mono dim" style={{ fontSize: 11 }}>{done}/{list.length}</span>
              </motion.button>
            )
          })}
          <span className="dim" style={{ marginLeft: 'auto', fontSize: 12, maxWidth: 360 }}>{TIERS.find((t) => t.id === tier)?.blurb}</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tier} variants={swap} initial="hidden" animate="show" exit="exit" style={{ marginTop: 10 }}>
            <TierMap tier={tier} selected={sel} onSelect={setSel} />
          </motion.div>
        </AnimatePresence>
      </Card>

      <AnimatePresence mode="wait">
        <motion.div key={sel} variants={swap} initial="hidden" animate="show" exit="exit" style={{ marginTop: 18 }}>
          <StageDetail c={selC} />
          {selC.sims.includes('ac') && <ChallengeAcLaunch c={selC} />}
        </motion.div>
      </AnimatePresence>

      <Card hover={false} style={{ marginTop: 18 }}>
        <CardHead icon={<FlagIcon size={16} color="#a78bfa" />} title="12-month programme tests" right={<span className="dim" style={{ fontSize: 12 }}>One per month · passing opens the next month · {profile.level === 'casual' ? 'Casual' : profile.level === 'pro' ? 'Pro' : 'Semi-Pro'} time scaling</span>} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>
          {GATE_TESTS.map((g, i) => {
            const s = stageStatus(g, st)
            return (
              <motion.button key={g.id} onClick={() => setSel(g.id)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
                style={{ textAlign: 'left', padding: 12, borderRadius: 12, cursor: 'pointer', color: '#fff', border: `1px solid ${sel === g.id ? '#a78bfa' : s === 'passed' ? 'rgba(53,242,154,0.4)' : 'var(--line)'}`, background: sel === g.id ? 'rgba(167,139,250,0.14)' : 'rgba(255,255,255,0.02)', opacity: s === 'locked' ? 0.55 : 1 }}>
                <div className="row spread"><span className="mono" style={{ fontSize: 11, color: '#a78bfa' }}>M{String(g.month).padStart(2, '0')}</span>{s === 'locked' ? <Lock size={12} /> : s === 'passed' ? <Trophy size={12} color="var(--green)" /> : <span className="dot pulse" style={{ color: '#a78bfa' }} />}</div>
                <div style={{ fontSize: 12, fontWeight: 650, marginTop: 6, lineHeight: 1.25, minHeight: 30 }}>{g.title.replace(/^Month \d+ test: /, '')}</div>
                <div className="mono dim" style={{ fontSize: 10.5, marginTop: 4 }}>{targetText(g, st)}</div>
              </motion.button>
            )
          })}
        </div>
      </Card>

      <Card hover={false} style={{ marginTop: 18 }}>
        <CardHead icon={<Calculator size={16} />} title="How targets are set" />
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 18, fontSize: 12.5, lineHeight: 1.6 }}>
          <div className="muted">
            <p style={{ marginTop: 0 }}><b>Record method:</b> the published lap record for that exact layout (from the Legends cards) is converted to your car class with a class pace factor, then a tier allowance is added. Records set in classes we can’t convert reliably aren’t used.</p>
            <p><b>Baseline method:</b> once you have a session of 3+ laps on the layout in the right class, your best lap improved by a tier stretch ({Object.values(BASELINE_STRETCH).map((b) => `${(b * 100).toFixed(1)}%`).join(' / ')} by tier) becomes the target — but a baseline can ease a record target by at most {Math.round((MAX_EASE - 1) * 100)}%.</p>
            <p><b>Fairness:</b> once you pass a stage its target is frozen. Unpassed targets only move when your data changes, and every change is logged on the stage.</p>
          </div>
          <div>
            <div className="stat-label">Tier allowance</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{Object.entries(TIER_FACTOR).map(([k, v]) => <span key={k} className="chip mono">{k} ×{v}</span>)}</div>
            <div className="stat-label" style={{ marginTop: 10 }}>Programme test level scaling</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{Object.entries(LEVEL_FACTOR).map(([k, v]) => <span key={k} className="chip mono">{k} ×{v}</span>)}</div>
            <div className="stat-label" style={{ marginTop: 10 }}>Class pace (vs modern F1 = 1.00) — estimates</div>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>{Object.entries(CLASS_PACE).map(([k, v]) => <span key={k} className="chip mono" style={{ fontSize: 10.5 }}>{k} {v}</span>)}</div>
          </div>
        </div>
      </Card>
    </Page>
  )
}
