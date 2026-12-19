// @vitest-environment jsdom
// v1.5.36 Phase 1 · Apex Motorsport Academy: 12 modules (incl. Wet Weather), authored questions with explanations,
// pre-drive checklists, Module Exams tied to licence progression, graduation, Skill Radar, and the reduced-motion-safe
// diagrams / quiz UI. Progress objects below are FIXTURE data built in the test.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// silent audio stub (jsdom has no media playback)
class FakeAudio { src: string; volume = 1; onended: (() => void) | null = null; onerror: (() => void) | null = null; constructor(src: string) { this.src = src } play() { return Promise.resolve() } pause() {} }
;(globalThis as unknown as { Audio: unknown }).Audio = FakeAudio
HTMLMediaElement.prototype.play = function () { return Promise.resolve() }

const A = await import('../src/shared/programme/academy')
const { ALL_WEEKS, PROGRAMME } = await import('../src/shared/programme/curriculum')
const { programmeRewards } = await import('../src/shared/programme/rewards')
const { licenceCtx } = await import('../src/renderer/src/pages/career/ctx')
const { useApp } = await import('../src/renderer/src/lib/store')
const UI = await import('../src/renderer/src/components/academy/Academy')
import type { Progress } from '../src/shared/types'

const base = (): Progress => ({ completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] })
const allRight = (month: number) => Object.fromEntries(A.moduleExam(month).map((q) => [q.id, q.correct]))

describe('academy content', () => {
  it('has 12 modules mapped onto the 12 programme months, including Wet Weather', () => {
    expect(A.ACADEMY_MODULES.length).toBe(12)
    expect(A.ACADEMY_MODULES.some((m) => /wet weather/i.test(m.title))).toBe(true)
    A.ACADEMY_MODULES.forEach((m, i) => {
      expect(m.month).toBe(i + 1)
      expect(m.code).toBe('AMA-' + String(i + 1).padStart(2, '0'))
      expect(m.objectives.length).toBeGreaterThanOrEqual(3)
      expect(m.weeks.map((w) => w.weekId)).toEqual(PROGRAMME[i].weeks.map((w) => w.id))
    })
    expect(new Set(A.ACADEMY_MODULES.map((m) => m.diagram)).size).toBe(12)
  })
  it('every week has a 4-item pre-drive checklist and 2 authored questions; every module 2 exam-only questions', () => {
    const qs = A.ACADEMY_MODULES.flatMap((m) => m.weeks.flatMap((w) => w.questions))
    const exam = A.ACADEMY_MODULES.flatMap((m) => m.examOnly)
    expect(qs.length).toBe(96)
    expect(exam.length).toBe(24)
    for (const m of A.ACADEMY_MODULES) for (const w of m.weeks) expect(w.checklist.length).toBe(4)
    const all = [...qs, ...exam]
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length)
    for (const q of all) {
      expect(q.options.length).toBe(3)
      expect(new Set(q.options).size).toBe(3)
      expect(q.correct).toBeGreaterThanOrEqual(0)
      expect(q.correct).toBeLessThan(3)
      expect(q.explanation.length).toBeGreaterThan(20)
    }
    // the right answer is not always in the same place
    expect(new Set(all.map((q) => q.correct)).size).toBe(3)
    expect(A.weekQuiz(ALL_WEEKS[0]).length).toBe(2)
  })
})

describe('academy progress', () => {
  it('module exam: 10 questions, pass mark 8, a pass is never overwritten by a later fail', () => {
    expect(A.moduleExam(3).length).toBe(10)
    expect(A.scoreExam(3, allRight(3))).toMatchObject({ score: 10, passed: true })
    const seven = Object.fromEntries(A.moduleExam(3).map((q, i) => [q.id, i < 7 ? q.correct : (q.correct + 1) % 3]))
    expect(A.scoreExam(3, seven).passed).toBe(false)
    const passed = A.recordExam(base(), 3, allRight(3), '2026-12-17T10:00:00Z')
    const after = A.recordExam(passed, 3, seven)
    expect(A.academyOf(after).exams['3']).toMatchObject({ score: 10, passed: true })
    expect(A.examPassedMonths(after)).toEqual([3])
  })
  it('checklists toggle and complete', () => {
    const w = ALL_WEEKS[0].id
    let p = base()
    for (let i = 0; i < 4; i++) p = A.toggleChecklist(p, w, i)
    expect(A.checklistDone(p, w)).toBe(true)
    expect(A.checklistDone(A.toggleChecklist(p, w, 0), w)).toBe(false)
  })
  it('graduation needs all 12 exams and the final drill on telemetry, and stamps a date once', () => {
    let p = base()
    for (let m = 1; m <= 12; m++) p = A.recordExam(p, m, allRight(m), '2026-12-17T10:00:00Z')
    expect(A.graduationStatus(p).graduated).toBe(false)
    expect(A.academyOf(p).graduatedAt).toBeUndefined()
    p = A.markGraduation({ ...p, drillResults: [{ drillId: A.FINAL_DRILL_ID, sessionId: 'FIXTURE', date: '2026-12-17', passed: true, value: 1, target: 1, detail: 'FIXTURE' } as never] }, '2026-12-18T10:00:00Z')
    expect(A.graduationStatus(p).graduated).toBe(true)
    expect(A.academyOf(p).graduatedAt).toBe('2026-12-18T10:00:00Z')
    expect(A.markGraduation(p, '2027-01-01T00:00:00Z')).toBe(p)
  })
  it('skill radar has 9 axes in 0..1 and grows from real answers', () => {
    expect(A.skillRadar(base()).every((a) => a.value === 0)).toBe(true)
    expect(A.skillRadar(base()).length).toBe(9)
    const p = A.recordExam(base(), 10, allRight(10))
    const wet = A.skillRadar(p).find((a) => a.id === 'wet')!
    expect(wet.value).toBeGreaterThan(0)
    expect(wet.value).toBeLessThanOrEqual(1)
  })
  it('authored answers pay the week exam reward; a module exam pays once; old auto-quiz answers do not count', () => {
    const w = ALL_WEEKS[0]
    const old = { ...base(), quizzes: { [w.id + '-q1']: true, [w.id + '-q2']: true, [w.id + '-q3']: true } }
    expect(programmeRewards(old).some((r) => r.id === 'exam:' + w.lesson.id)).toBe(false)
    const quizzes = Object.fromEntries(A.weekQuizIds(w).map((id) => [id, true]))
    expect(programmeRewards({ ...base(), quizzes }).some((r) => r.id === 'exam:' + w.lesson.id)).toBe(true)
    expect(programmeRewards(A.recordExam(base(), 1, allRight(1))).filter((r) => r.id === 'academy-exam:1').length).toBe(1)
  })
  it('module exams count as programme tests in the licence centre (each month once)', () => {
    const ch = { passes: { 'gate-m1': { at: 'x' } } } as never
    expect(licenceCtx(ch).programmeTests).toBe(1)
    let p = A.recordExam(base(), 1, allRight(1))
    p = A.recordExam(p, 2, allRight(2))
    expect(licenceCtx(ch, p).programmeTests).toBe(2)
  })
})

function render(node: React.ReactNode) {
  const el = document.createElement('div'); document.body.appendChild(el)
  const root = createRoot(el)
  act(() => root.render(node))
  return { el, unmount: () => act(() => root.unmount()) }
}

describe('academy UI', () => {
  it('diagrams render with labels in both modes; reduced motion draws a static path', () => {
    for (const m of A.ACADEMY_MODULES) {
      const calm = render(<UI.AcademyDiagram kind={m.diagram} calm />)
      const fig = calm.el.querySelector('[data-testid="academy-diagram-' + m.diagram + '"]')!
      expect(fig.getAttribute('data-calm')).toBe('true')
      expect(calm.el.querySelector('title')?.textContent?.length).toBeGreaterThan(10)
      expect(calm.el.querySelector('[data-testid="diagram-path"]')?.getAttribute('d')).toBeTruthy()
      calm.unmount()
      const moving = render(<UI.AcademyDiagram kind={m.diagram} calm={false} />)
      expect(moving.el.querySelector('[data-calm="false"]')).toBeTruthy()
      moving.unmount()
    }
  })
  it('the app-wide reduce-motion setting makes the diagram static', () => {
    useApp.setState({ settings: { ...useApp.getState().settings, reducedMotion: true } })
    const r = render(<UI.AcademyDiagram kind="wet" />)
    expect(r.el.querySelector('[data-calm="true"]')).toBeTruthy()
    r.unmount()
    useApp.setState({ settings: { ...useApp.getState().settings, reducedMotion: false } })
  })
  it('the authored quiz shows the explanation after an answer and records it', () => {
    let saved: Progress | null = null
    useApp.setState({ progress: base(), saveProgress: async (p: Progress) => { saved = p; useApp.setState({ progress: p }) } } as never)
    const w = ALL_WEEKS[4]
    const q = A.weekQuiz(w)[0]
    const r = render(<UI.AcademyQuiz week={w} />)
    expect(r.el.textContent).toContain(q.prompt)
    act(() => { (r.el.querySelector('[data-testid="opt-' + q.id + '-' + q.correct + '"]') as HTMLButtonElement).click() })
    expect(r.el.querySelector('[data-testid="explain-' + q.id + '"]')?.textContent).toContain(q.explanation)
    expect(saved!.quizzes?.[q.id]).toBe(true)
    r.unmount()
  })
  it('the skill radar and graduation panel render without a certificate until graduation', () => {
    useApp.setState({ progress: base() } as never)
    const r = render(<UI.GraduationPanel />)
    expect(r.el.querySelector('[data-testid="skill-radar"]')).toBeTruthy()
    expect(r.el.querySelector('[data-testid="graduation-certificate"]')).toBeNull()
    expect(r.el.textContent).toMatch(/0\/12/)
    r.unmount()
  })
})
