// Career Mode (Assetto Corsa): garage → cars → upgrades → seasons launched in AC and settled from AC's results.
import { PaddockFeed } from '../components/career/PaddockFeed'
import { PressRoom } from '../components/career/PressRoom'
import { pendingInterviews } from '@shared/career'
import { openCareerSettings } from '../lib/careerSettingsNav'
import { NowPlaying } from '../components/NowPlaying'
import { Storyline } from '../components/career/Storyline'
import { Settings as SettingsIcon } from 'lucide-react'
import { AnimatePresence, MotionConfig, motion, type Variants } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Page, PageHeader, swap } from '../components/ui'
import { Credits, useConfirm } from '../components/career/parts'
import { ContentNotice, RescanButton } from '../components/career/ContentNotice'
import { CareerModeBadge, CrashPrompt } from '../components/career/Hardcore'
import { api } from '../lib/api'
import { useCareer } from '../lib/career'
import { useChallenges } from '../lib/challenges'
import { useApp } from '../lib/store'
import { careerUi, takeInitialCareerTab } from '../lib/trayUi'
import { Ctx, type CareerTab } from './career/ctx'
import { Start } from './career/Start'
import { Hub } from './career/Hub'
import { Storyline, StoryBeatLayer } from '../components/career/Storyline'
import { Dealer } from './career/Dealer'
import { GarageTab } from './career/GarageTab'
import { Driver } from './career/Driver'
import { Helmets } from './career/Helmets'
import { Licences } from './career/Licences'
import { Season } from './career/Season'
import { Weekend } from './career/Weekend'
import { Team } from './career/Team'
import { Ledger } from './career/Ledger'
import { Trophies } from './career/Trophies'
import { TrophyRoom } from './career/TrophyRoom'
import { CollectiblesRoom } from './career/CollectiblesRoom'
import { Rivals } from './career/Rivals'
import { About } from './career/About'
import { TutorialButton } from '../components/career/CareerTutorial'
import { Tryout } from './career/Tryout'
import { CupPage } from './career/Cup'
import { FreeRoam } from './career/FreeRoam'
import { CalendarPage } from './career/CalendarPage'
import { CareerEntry, SavesPanel } from '../components/career/Saves'
import { useSlots } from '../lib/slots'
import { tryoutPending, SLOT_COUNT } from '@shared/career'
import { careerScreenClip } from '@shared/voice/voiceover'
import { narrateScreen } from '../lib/voiceover'
import { useTutorial } from '../components/career/CareerTutorial'
import { HallLink, HallOfFame } from './career/HallOfFame'
import { ModDependencies } from './career/ModDependencies'

// screen transition: slide + de-blur; variant names match the children's (rise/stagger) so they cascade
const PAGE: Variants = { hidden: { opacity: 0, x: 40, filter: 'blur(6px)' }, show: { opacity: 1, x: 0, filter: 'blur(0px)', transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const, staggerChildren: 0.05 } }, exit: { opacity: 0, x: -30, filter: 'blur(4px)', transition: { duration: 0.18 } } }

const TABS: { id: CareerTab; label: string }[] = [
  { id: 'hub', label: 'Hub' }, { id: 'story', label: 'Storyline' }, { id: 'dealer', label: 'Dealership' }, { id: 'garage', label: 'Garage' }, { id: 'driver', label: 'Driver & kit' }, { id: 'helmets', label: 'Helmets' }, { id: 'licences', label: 'Licence centre' },
  { id: 'calendar', label: 'Calendar' }, { id: 'season', label: 'Season planner & logistics' }, { id: 'weekend', label: 'Race weekend' }, { id: 'freeroam', label: 'Free Roam' }, { id: 'rivals', label: 'Rivals' }, { id: 'feed', label: 'Paddock Feed' }, { id: 'press', label: 'Press Room' }, { id: 'cup', label: 'Clubman Cup' }, { id: 'trophyroom', label: 'Trophy Room' }, { id: 'collectibles', label: 'Collectibles Room' }, { id: 'trophies', label: 'Trophies & unlocks' }, { id: 'team', label: 'Sponsors & teams' }, { id: 'ledger', label: 'Ledger' }, { id: 'mods', label: 'Mod dependencies' }, { id: 'halloffame', label: 'Hall of Fame' }, { id: 'saves', label: 'Saves' }, { id: 'tryout', label: 'Try-out & benchmark' }, { id: 'about', label: 'About & credits' }
]

export default function Career() {
  const { st, loaded, claim } = useCareer()
  const progress = useApp((s) => s.progress)
  const reduce = useApp((s) => s.settings?.reducedMotion ?? false)
  const ch = useChallenges((s) => s.st)
  // v1.5.2: after a reopen from the tray the Career opens on the saved / results tab
  const [restored] = useState(() => takeInitialCareerTab())
  const [tab, setTab] = useState<CareerTab>((restored?.tab as CareerTab | null) ?? 'hub')
  const [sel, setSel] = useState<string | null>(restored?.sel ?? null)
  useEffect(() => { careerUi.tab = tab; careerUi.sel = sel }, [tab, sel])
  const { ask, modal } = useConfirm()
  useEffect(() => { if (loaded) claim(progress, ch) }, [loaded, progress, ch.passes])
  // v1.4.4: rescan AC content every time Career opens (diffed against what the career last saw)
  const scanContent = useCareer((s) => s.scanContent)
  useEffect(() => { if (loaded && !api.screenshotMode) scanContent({ reason: 'Career opened' }).catch(() => {}) }, [loaded])
  useEffect(() => { const w = window as unknown as Record<string, unknown>; w.__apexCareerTab = (t: CareerTab, s?: string) => { setTab(t); setSel(s ?? null) } }, [])
  const go = (t: CareerTab, s?: string) => { setTab(t); setSel(s ?? null) }
  // v1.5.1: entry screen (Continue / Load / New career) once per app run when there is anything to continue
  const slots = useSlots()
  useEffect(() => { if (loaded) slots.refresh() }, [loaded])
  const hasSaves = !!slots.list && (slots.list.slots.some(Boolean) || slots.list.autosaves.length > 0 || !!slots.list.working)
  // decided once per app run, on the first slot listing: nothing to continue → straight in (no entry screen later)
  useEffect(() => { if (slots.list && !slots.entered && !hasSaves) slots.setEntered(true) }, [!!slots.list])
  const showEntry = loaded && !slots.entered && hasSaves
  const pending = tryoutPending(st)
  const resultId = st.tryout?.result?.id
  const [seenResult, setSeenResult] = useState(resultId)
  useEffect(() => { if (resultId && resultId !== seenResult) { setSeenResult(resultId); setTab('tryout') } }, [resultId])
  const gated = !st.started || !st.garage
  // v1.5.2 recorded narration for the screen in view (the guided tour narrates its own steps)
  const touring = useTutorial((s) => s.active)
  useEffect(() => { if (loaded && !touring) narrateScreen(careerScreenClip({ entry: showEntry, gated, tryoutPending: !!pending, tab, activeRound: !!st.active || st.seasons.some((x) => x.rounds.some((r) => r.status === 'entered')) })) }, [loaded, showEntry, gated, !!pending, tab])
  const newCareer = async () => { const empty = (slots.list?.slots ?? []).findIndex((x) => !x); if (await slots.newCareer(empty >= 0 && empty < SLOT_COUNT ? `slot-${empty + 1}` : null)) { slots.setEntered(true); setTab('hub') } }
  const body = showEntry ? <CareerEntry onContinue={() => { slots.setEntered(true); setTab('hub') }} onNew={newCareer} />
    : tab === 'saves' ? <SavesPanel onLoaded={() => setTab('hub')} />
    : tab === 'halloffame' ? <HallOfFame />
    : gated ? (pending || (st.started && tab === 'tryout') ? <Tryout /> : <Start />)
    : tab === 'tryout' ? <Tryout /> : tab === 'hub' ? <Hub /> : tab === 'mods' ? <ModDependencies /> : tab === 'story' ? <Storyline /> : tab === 'dealer' ? <Dealer /> : tab === 'garage' ? <GarageTab /> : tab === 'driver' ? <Driver /> : tab === 'helmets' ? <Helmets /> : tab === 'licences' ? <Licences /> : tab === 'season' ? <Season /> : tab === 'calendar' ? <CalendarPage /> : tab === 'weekend' ? <Weekend /> : tab === 'freeroam' ? <FreeRoam /> : tab === 'team' ? <Team /> : tab === 'trophies' ? <Trophies /> : tab === 'trophyroom' ? <TrophyRoom /> : tab === 'collectibles' ? <CollectiblesRoom /> : tab === 'cup' ? <CupPage /> : tab === 'rivals' ? <Rivals /> : tab === 'feed' ? <PaddockFeed /> : tab === 'press' ? <PressRoom /> : tab === 'about' ? <About /> : <Ledger />
  return (
    <Ctx.Provider value={{ ask, go, sel }}>
      <MotionConfig reducedMotion={reduce ? 'always' : 'user'}>
      <Page>
        <PageHeader eyebrow="Career mode · Apex Credits (fictional)" title="Racing" accent="career"
          subtitle="Assetto Corsa career: buy a garage and a car, launch every session in AC with one click, and work up from hot hatches, karts, VW club racing and rally to GT and prototypes."
          right={<div className="row" data-testid="career-topbar" style={{ gap: 14, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}><NowPlaying /><CareerModeBadge /><TutorialButton /><RescanButton /><button className="btn sm ghost" data-testid="career-settings-cog" onClick={() => openCareerSettings()} title="Career settings (Settings → Career)" aria-label="Career settings" data-narrate="Career settings"><SettingsIcon size={15} /></button>{st.started ? <Credits value={st.credits} /> : null}</div>} />
        <CrashPrompt />
        <ContentNotice />
        {!showEntry && gated && st.started && (
          <div className="row" style={{ gap: 6, marginBottom: 16 }}>
            <button className="btn sm career-tab" data-tab={pending ? 'tryout' : 'hub'} onClick={() => go(pending ? 'tryout' : 'hub')} style={{ borderColor: tab !== 'saves' ? 'var(--accent)' : undefined }}>{pending ? 'Sponsor try-out' : st.tryout?.result && tab === 'tryout' ? 'Try-out result' : 'Garage'}</button>
            {!pending && st.tryout?.result && <button className="btn sm career-tab" onClick={() => go('tryout')} style={{ borderColor: tab === 'tryout' ? 'var(--accent)' : undefined }}>Try-out & benchmark</button>}
            <button className="btn sm career-tab" data-tab="saves" onClick={() => go('saves')} style={{ borderColor: tab === 'saves' ? 'var(--accent)' : undefined }}>Saves</button>
            <button className="btn sm career-tab" data-tab="halloffame" onClick={() => go('halloffame')} style={{ borderColor: tab === 'halloffame' ? 'var(--accent)' : undefined }}>Hall of Fame</button>
          </div>
        )}
        {!showEntry && gated && !st.started && <HallLink active={tab === 'halloffame'} onOpen={() => go('halloffame')} />}
        {!showEntry && !gated && (
          <div className="row" data-tour="career-tabs" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
            {TABS.map((t) => (
              <motion.button key={t.id} className="btn sm career-tab" data-tab={t.id} whileTap={{ scale: 0.95 }} onClick={() => go(t.id)}
                style={{ borderColor: tab === t.id ? 'var(--accent)' : undefined, background: tab === t.id ? 'rgba(255,45,85,0.14)' : undefined }}>
                {t.label}{t.id === 'weekend' && st.active ? ' ●' : ''}{t.id === 'press' && pendingInterviews(st).length ? ` (${pendingInterviews(st).length})` : ''}{t.id === 'rivals' && st.challenges.some((c) => c.status === 'open') ? ` (${st.challenges.filter((c) => c.status === 'open').length})` : ''}
              </motion.button>
            ))}
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div key={showEntry ? 'entry' : gated ? `start-${tab}` : tab} variants={PAGE} initial="hidden" animate="show" exit="exit">{body}</motion.div>
        </AnimatePresence>
        {modal}
        {!showEntry && !gated && <StoryBeatLayer />}
      </Page>
      </MotionConfig>
    </Ctx.Provider>
  )
}
