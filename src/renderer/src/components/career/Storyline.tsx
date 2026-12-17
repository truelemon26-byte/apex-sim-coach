// v1.5.36 Storyline: five acts driven by the real career (races, results, licences, rivals, sponsors). The Storyline tab
// shows the current act and chapter, the cast, the relationship meters, story flags and the story emails (dilemmas) with
// 2–3 choices that carry real consequences (credits through the ledger, reputation, rivalry, sponsor morale, team trust,
// storyline sponsor deals). StoryBeatLayer shows each new chapter as a beat card. Nothing here is invented: the nemesis is
// a real roster rival and every number comes from the save.
import { motion } from 'framer-motion'
import { betStatus } from '@shared/career/nemesisBet'
import { BookOpen, Mail, Flag } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { SPONSORS, actDef, dismissStoryBeat, fmtCr, resolveDilemma, storyFacts, storySummary, tx, type CareerState, type DilemmaView } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { playSfxEvent } from '../../lib/voiceover'
import { BeatBackdrop, RivalFaceOff, StoryBeatCard, useCeremonyCalm } from './ceremonies'

const sponsorNameOf = (st: CareerState) => SPONSORS.find((s) => s.id === st.sponsors[0]?.id)?.name
const METER_LABEL: Record<string, string> = { teamTrust: 'Team trust', sponsorMorale: 'Sponsor morale', rivalIntensity: 'Rival intensity', pressRep: 'Press reputation' }
const effectText = (e: Record<string, number | undefined>) => Object.entries(e).filter(([, v]) => v).map(([k, v]) => (k === 'credits' ? (v! > 0 ? '+' : '−') + fmtCr(Math.abs(v!)) : k === 'reputation' ? (v! > 0 ? '+' : '') + v + ' reputation' : (v! > 0 ? '+' : '') + v + ' ' + (METER_LABEL[k] ?? k).toLowerCase())).join(' · ')

export function useStory() {
  const st = useCareer((s) => s.st)
  return useMemo(() => storySummary(st, sponsorNameOf(st)), [st])
}

export function DilemmaCard({ d }: { d: DilemmaView }) {
  const { act } = useCareer()
  const choose = (choiceId: string, label: string) => act((s) => resolveDilemma(s, d.id, choiceId, (x, a, l, r) => tx(x, a, 'bonus', l, r)), { ok: 'You chose: ' + label + '.' })
  const picked = d.choices.find((c) => c.id === d.choice)
  return (
    <div data-testid={'dilemma-' + d.id} data-answered={!!d.choice} className="card" style={{ padding: 16, borderColor: d.choice ? 'var(--line)' : d.from.colour }}>
      <div className="row spread" style={{ gap: 8 }}><span className="eyebrow" style={{ color: d.from.colour }}><Mail size={11} /> {d.from.name} · {d.from.role}</span><span className="chip">Act {d.act}</span></div>
      <b style={{ display: 'block', fontSize: 15, margin: '6px 0' }}>{d.subject}</b>
      <p className="dim" style={{ fontSize: 13, lineHeight: 1.55, margin: '0 0 10px' }}>{d.body}</p>
      {picked ? <div className="chip green" data-testid="dilemma-choice">You chose: {picked.label}{effectText(picked.effects as Record<string, number>) ? ' · ' + effectText(picked.effects as Record<string, number>) : ''}</div> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {d.choices.map((c) => (
            <button key={c.id} className="btn" data-testid={'choice-' + c.id} onClick={() => choose(c.id, c.label)} style={{ textAlign: 'left', display: 'block', padding: '10px 12px' }}>
              <b>{c.label}</b><span className="dim" style={{ display: 'block', fontSize: 12, marginTop: 2 }}>{c.detail}</span>
              {effectText(c.effects as Record<string, number>) && <span className="mono" style={{ display: 'block', fontSize: 11, marginTop: 4, color: 'var(--amber)' }}>{effectText(c.effects as Record<string, number>)}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Compact act / chapter strip for the Career Hub. */
export function StoryHubCard({ onOpen }: { onOpen?: () => void }) {
  const s = useStory()
  return (
    <Card style={{ padding: 16, marginBottom: 16 }} data-testid="story-hub-card">
      <CardHead icon={<BookOpen size={16} />} title={'Act ' + s.act.act + ' · ' + s.act.title} right={onOpen && <button className="btn sm" data-testid="story-open" onClick={onOpen}>Storyline{s.open.length ? ' (' + s.open.length + ')' : ''}</button>} />
      <div className="dim" style={{ fontSize: 12.5 }}>{s.act.strap} · Chapter {s.chapter} of {s.chapters}. {s.nextHint}</div>
      <div className="row" style={{ gap: 4, marginTop: 8 }} aria-label="Story progress">{s.acts.map((a) => <div key={a.act.act} title={'Act ' + a.act.act + ': ' + a.act.title} style={{ flex: 1, height: 6, borderRadius: 3, background: a.reached ? a.act.colour : 'var(--line)', opacity: a.reached ? 0.35 + 0.65 * (a.seen / Math.max(1, a.total)) : 1 }} />)}</div>
    </Card>
  )
}

/** The Storyline tab. */
export function Storyline() {
  const st = useCareer((x) => x.st)
  const s = useStory()
  const calm = useCeremonyCalm()
  const f = useMemo(() => storyFacts(st), [st])
  const name = useApp((x) => x.profile?.name) || 'You'
  return (
    <div data-testid="storyline">
      <div className="card" style={{ padding: '22px 26px', marginBottom: 16, background: 'linear-gradient(120deg, ' + s.act.colour + '22, rgba(10,12,20,0.6) 60%)' }}>
        <div className="eyebrow">Storyline · Act {s.act.act} of 5 · Chapter {s.chapter} of {s.chapters}</div>
        <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }} data-testid="story-act-title">{s.act.title}</div>
        <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>{s.act.strap}. {s.nextHint}</div>
        <div className="row" style={{ gap: 6, marginTop: 12 }}>{s.acts.map((a) => (
          <div key={a.act.act} data-testid={'story-act-' + a.act.act} data-reached={a.reached} style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid ' + (a.reached ? a.act.colour : 'var(--line)'), opacity: a.reached ? 1 : 0.5, fontSize: 11 }}>
            <b>Act {a.act.act}</b> · {a.act.title}<div className="mono dim">{a.seen}/{a.total} chapters</div>
          </div>))}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 16 }}>
        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div className="eyebrow">Story emails{s.open.length ? ' · ' + s.open.length + ' waiting for your answer' : ''}</div>
          {s.open.length === 0 && s.answered.length === 0 && <div className="dim" style={{ fontSize: 13 }}>No story emails yet. They arrive as the career moves on: races, results, licences and rivals.</div>}
          {s.open.map((d) => <DilemmaCard key={d.id} d={d} />)}
          {s.recent.length > 0 && <div className="eyebrow" style={{ marginTop: 8 }}>Chapters so far</div>}
          {s.recent.map((b) => (
            <motion.div key={b.id} initial={calm ? false : { opacity: 0, y: 6 }} animate={calm ? undefined : { opacity: 1, y: 0 }} className="card" style={{ padding: 12 }} data-testid={'beat-' + b.id}>
              <div className="eyebrow" style={{ color: actDef(b.act).colour }}>Act {b.act} · Chapter {b.chapter}</div>
              <b>{b.title}</b><div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}><b>{b.speaker.name}:</b> "{b.line}"</div>
            </motion.div>
          ))}
          {s.answered.length > 0 && <div className="eyebrow" style={{ marginTop: 8 }}>Answered</div>}
          {s.answered.map((d) => <DilemmaCard key={d.id} d={d} />)}
        </div>
        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <Card style={{ padding: 16 }}>
            <CardHead icon={<BookOpen size={16} />} title="Cast" />
            <div style={{ display: 'grid', gap: 8 }}>{s.cast.map((c) => (
              <div key={c.id} className="row" style={{ gap: 10 }}><span aria-hidden style={{ width: 30, height: 30, borderRadius: '50%', background: c.colour, flex: '0 0 30px' }} /><div><b>{c.name}</b> <span className="dim" style={{ fontSize: 11.5 }}>· {c.role}</span><div className="dim" style={{ fontSize: 11.5 }}>{c.bio}</div></div></div>
            ))}</div>
          </Card>
          {f.nemesis && <Card style={{ padding: 16 }}><CardHead icon={<Flag size={16} />} title="Your nemesis" /><RivalFaceOff me={{ name, colour: '#ffffff', sub: 'Reputation ' + (st.reputation ?? 0) }} rival={{ name: f.nemesis.name, colour: '#ff2d55', won: f.nemesis.won, lost: f.nemesis.lost, rivalry: f.nemesis.rivalry }} calm={calm} sound={false} /></Card>}
          {(() => { const b = betStatus(st); return b.state !== 'none' ? <Card style={{ padding: 16 }} data-testid="story-bet" data-state={b.state}><CardHead icon={<Flag size={16} />} title="Private bet" /><p style={{ margin: 0, fontSize: 13 }}>{b.text}</p></Card> : null })()}
          <Card style={{ padding: 16 }} data-testid="story-meters">
            <CardHead icon={<BookOpen size={16} />} title="Relationships" />
            {Object.entries(s.meters).map(([k, v]) => (
              <div key={k} style={{ marginBottom: 8 }}><div className="row spread" style={{ fontSize: 12 }}><span>{METER_LABEL[k] ?? k}</span><span className="mono">{v}/100</span></div>
                <div style={{ height: 6, borderRadius: 3, background: 'var(--line)' }}><div style={{ width: v + '%', height: '100%', borderRadius: 3, background: 'var(--accent)' }} /></div></div>
            ))}
            <div className="dim" style={{ fontSize: 11 }}>Sponsor morale of 75+ pays 10% extra on retainers. Team trust helps seat negotiations.</div>
          </Card>
          {s.flags.length > 0 && <Card style={{ padding: 16 }} data-testid="story-flags"><CardHead icon={<Flag size={16} />} title="Story flags" /><div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{s.flags.map((x) => <span key={x.id} className="chip">{x.label}</span>)}</div></Card>}
        </div>
      </div>
    </div>
  )
}

/** Shows the next pending chapter as a beat card (never over a celebration or a running AC session) and pings new story mail. */
export function StoryBeatLayer() {
  const { st, act, celebration, acLaunch, loaded } = useCareer()
  const s = useStory()
  const name = useApp((x) => x.profile?.name) || 'You'
  const beat = s.pending[0]
  const show = !!beat && !celebration && !acLaunch && !st.active
  const played = useRef<string | null>(null)
  const openCount = useRef<number | null>(null)
  // v1.5.38 audit: the rival alert is for rival-flavoured chapters only; every other chapter card plays the chapter chime
  useEffect(() => { if (show && beat && played.current !== beat.id) { played.current = beat.id; playSfxEvent(beat.rival ? 'story.beat' : 'story.chapter') } }, [show, beat?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // v1.5.38 audit: start counting only once the save has loaded. Counting from the empty pre-load state made every app
    // launch announce "New story email" (toast + mail ping) for dilemmas that were already waiting.
    if (!loaded) return
    const n = s.open.length
    if (openCount.current != null && n > openCount.current) { playSfxEvent('inbox.mail'); useCareer.setState({ toast: { text: 'New story email: ' + s.open[s.open.length - 1].subject + ' (Storyline tab).', tone: 'info' } }) }
    openCount.current = n
  }, [s.open.length, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  const f = useMemo(() => storyFacts(st), [st])
  const close = () => { if (beat) act((x) => dismissStoryBeat(x, beat.id)) }
  return (
    <BeatBackdrop open={show} onClose={close}>
      {beat && <StoryBeatCard beat={beat} actTitle={actDef(beat.act).title} actColour={actDef(beat.act).colour} onClose={close}>
        {beat.rival && f.nemesis && <div style={{ marginTop: 14 }}><RivalFaceOff me={{ name, colour: '#ffffff' }} rival={{ name: f.nemesis.name, colour: '#ff2d55', won: f.nemesis.won, lost: f.nemesis.lost, rivalry: f.nemesis.rivalry }} sound={false} /></div>}
      </StoryBeatCard>}
    </BeatBackdrop>
  )
}
