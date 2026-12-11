// Tray-mode measurements + end-to-end checks against the BUILT app (Electron under Xvfb, FIXTURE AC via src/main/trayHarness.ts).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/tray-measure.mjs
// Output: screenshots-tray/measurements.json (+ console). Numbers are what this Linux/Xvfb/SwiftShader box reports; they are not a Windows VR PC's.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { start, openPage, nav, fixtureSpec, raceOutFixture, memory, median, windows, waitWindows, root } from './lib-tray.mjs'

const out = join(root, 'screenshots-tray'); mkdirSync(out, { recursive: true })
const TAG = process.env.RUN_TAG ?? '1'
const { app, dataDir, harnessDir } = await start()
const page = await openPage(app)
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setBounds({ x: 120, y: 90, width: 1440, height: 880 }) })
await page.waitForTimeout(3000)
const R = { note: 'Linux/Xvfb/SwiftShader (software GL). PSS = proportional set size summed over the Electron process tree (shared pages counted once); workingSet/private = Electron app.getAppMetrics() (workingSet double-counts shared pages). FIXTURE AC: no real game ran.', platform: process.platform, electron: await app.evaluate(({ app }) => process.versions.electron + ' / chrome ' + process.versions.chrome), scenarios: {} }

// heavy-ish screen: Career → Race weekend (FIXTURE career)
await nav(page, 'career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()).catch(() => {})
await page.waitForTimeout(2500)
await page.evaluate(() => { window.__apexCareerTab('weekend'); window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }) })
await page.waitForTimeout(2500)
console.log('windows before:', JSON.stringify(await windows(app)))
R.before = await median(app, 5, 1500)
console.log('BEFORE (window open) total PSS KB', R.before.medianTotalPssKB, 'processes', R.before.medianRun.processes)

async function launchRace(tagId, kind) {
  await page.evaluate(({ tagId, kind }) => { window.__apexCareer.setState({ acLaunch: { tagId, label: 'FIXTURE race · Magione', method: 'cm', roundId: 'FIXTURE-round', kind: 'race', at: new Date().toISOString() } }) }, { tagId, kind })
  const spec = fixtureSpec(kind, tagId, 'FIXTURE race · Magione')
  return page.evaluate((spec) => window.apex.ac.launch(spec), spec)
}
const finish = (o) => writeFileSync(join(harnessDir, 'finish.json'), JSON.stringify(o))

// ---- scenario 1: race finishes normally
const t0 = Date.now()
console.log('launch →', JSON.stringify(await launchRace('harness-1', 'weekend')))
await waitWindows(app, 0, 20000)
R.scenarios.handOffMs = Date.now() - t0
console.log('window destroyed after', R.scenarios.handOffMs, 'ms; BrowserWindow count 0')
await new Promise((r) => setTimeout(r, 6000)) // settle
R.during = await median(app, 5, 1500)
R.during.windows = (await windows(app)).length
console.log('DURING (tray, no window) total PSS KB', R.during.medianTotalPssKB, 'processes', R.during.medianRun.processes)
R.reduction = { pssKB: R.before.medianTotalPssKB - R.during.medianTotalPssKB, pssPct: +(100 * (1 - R.during.medianTotalPssKB / R.before.medianTotalPssKB)).toFixed(1), privateKB: R.before.medianTotalPrivateKB - R.during.medianTotalPrivateKB, privatePct: +(100 * (1 - R.during.medianTotalPrivateKB / R.before.medianTotalPrivateKB)).toFixed(1), workingSetKB: R.before.medianTotalWorkingSetKB - R.during.medianTotalWorkingSetKB, workingSetPct: +(100 * (1 - R.during.medianTotalWorkingSetKB / R.before.medianTotalWorkingSetKB)).toFixed(1) }



// ---- the race ends
const t1 = Date.now()
finish({ mode: 'result', raceOut: raceOutFixture() })
const w1 = await waitWindows(app, 1, 40000)
R.scenarios.reopenMs = Date.now() - t1
const page2 = await app.firstWindow()
await page2.waitForSelector('.sidebar', { timeout: 60000 })
await page2.waitForTimeout(3500)
R.scenarios.finished = { windows: w1, bounds: w1[0].bounds, route: await page2.evaluate(() => window.__apexApp.getState().route), careerTab: await page2.evaluate(() => window.__apexTray.takeSnapshot().careerTab), careerSel: await page2.evaluate(() => window.__apexTray.takeSnapshot().careerSel), entryScreenSkipped: await page2.evaluate(() => window.__apexSlots === undefined ? null : window.__apexSlots.getState().entered), acLaunchCleared: await page2.evaluate(() => window.__apexCareer.getState().acLaunch === null), focused: w1[0].focused }
console.log('reopened in', R.scenarios.reopenMs, 'ms', JSON.stringify(R.scenarios.finished))
R.after = await median(app, 3, 1500)
console.log('AFTER reopen total PSS KB', R.after.medianTotalPssKB)

// ---- scenario 2: AC crashes / closes early (no result) → reopens on the screen it came from
await page2.evaluate(() => { window.__apexCareerTab('garage') }); await page2.waitForTimeout(1500)
await page2.evaluate(() => { window.__apexCareer.setState({ acLaunch: { tagId: 'harness-2', label: 'FIXTURE race · Magione', method: 'cm', roundId: 'FIXTURE-round', kind: 'race', at: new Date().toISOString() } }) })
await page2.evaluate((spec) => window.apex.ac.launch(spec), fixtureSpec('weekend', 'harness-2', 'FIXTURE race · Magione'))
await waitWindows(app, 0, 20000)
await new Promise((r) => setTimeout(r, 2000))
finish({ mode: 'crash' })
const w2 = await waitWindows(app, 1, 40000)
const page3 = await app.firstWindow(); await page3.waitForSelector('.sidebar', { timeout: 60000 }); await page3.waitForTimeout(3500)
R.scenarios.crash = { windows: w2.length, route: await page3.evaluate(() => window.__apexApp.getState().route), careerTab: await page3.evaluate(() => window.__apexTray.takeSnapshot().careerTab), restoredTabHasContent: (await page3.locator('.page').first().innerText()).length > 50, acLaunchCleared: await page3.evaluate(() => window.__apexCareer.getState().acLaunch === null) }
console.log('crash scenario', JSON.stringify(R.scenarios.crash))

// ---- scenario 3: settings off → window stays
await page3.evaluate(async () => { const s = await window.apex.settings.get(); await window.apex.settings.set({ ...s, trayDuringRaces: false }) })
await page3.evaluate((spec) => window.apex.ac.launch(spec), fixtureSpec('weekend', 'harness-3', 'FIXTURE race · Magione'))
await page3.waitForTimeout(6000)
R.scenarios.settingOff = { windowsAfterLaunch: (await windows(app)).length }
finish({ mode: 'crash' }); await page3.waitForTimeout(1500)
console.log('setting off: windows after launch =', R.scenarios.settingOff.windowsAfterLaunch)


// ---- scenario 4: Show Apex Coach mid-race → light window (memory), closing it returns to tray mode
await page3.evaluate(async () => { const s = await window.apex.settings.get(); await window.apex.settings.set({ ...s, trayDuringRaces: true }) })
await page3.evaluate((spec) => window.apex.ac.launch(spec), fixtureSpec('weekend', 'harness-4', 'FIXTURE race · Magione'))
await waitWindows(app, 0, 20000); await new Promise((r) => setTimeout(r, 3000))
await app.evaluate(() => globalThis.__apexRaceTray.onShow())
const peekW = await waitWindows(app, 1, 20000)
const peekPage = await app.firstWindow(); await peekPage.waitForSelector('[data-testid="race-peek"]', { timeout: 30000 }); await peekPage.waitForTimeout(4000)
R.peek = await median(app, 3, 1500)
R.scenarios.peek = { url: peekW[0].url, size: peekW[0].bounds, memoryPssKB: R.peek.medianTotalPssKB, text: (await peekPage.locator('[data-testid="race-peek"]').innerText()).slice(0, 160) }
await peekPage.locator('[data-testid="race-peek-close"]').click()
await waitWindows(app, 0, 20000)
R.scenarios.peek.backToTray = await app.evaluate(() => globalThis.__apexRaceTray.phase)
console.log('peek', JSON.stringify(R.scenarios.peek), 'PSS', R.peek.medianTotalPssKB)
finish({ mode: 'crash' }); await waitWindows(app, 1, 40000)

// ---- scenario 5: quit from the tray mid-race, start Apex again: nothing lost, the result is settled on the next start
const pg = await app.firstWindow(); await pg.waitForSelector('.sidebar', { timeout: 60000 }); await pg.waitForTimeout(2500)
await pg.evaluate(() => { window.__apexCareerTab('weekend'); window.__apexCareer.setState({ acLaunch: { tagId: 'harness-5', label: 'FIXTURE race · Magione', method: 'cm', roundId: 'FIXTURE-round', kind: 'race', at: new Date().toISOString() } }) })
await pg.evaluate((spec) => window.apex.ac.launch(spec), fixtureSpec('weekend', 'harness-5', 'FIXTURE race · Magione'))
await waitWindows(app, 0, 20000); await new Promise((r) => setTimeout(r, 1500))
const closed = app.waitForEvent('close')
await app.evaluate(() => globalThis.__apexRaceTray.onQuit()).catch(() => {})
await closed
const persisted = existsSync(join(dataDir, 'tray-race.json'))
finish({ mode: 'result', raceOut: raceOutFixture() }) // AC finishes while Apex is not running
const again = await start({ keepDirs: { dataDir, harnessDir } })
const p5 = await openPage(again.app); await p5.waitForTimeout(3500)
R.scenarios.quitAndRestart = { handOffRecordWrittenOnQuit: persisted, windows: (await windows(again.app)).length, route: await p5.evaluate(() => window.__apexApp.getState().route), careerTab: await p5.evaluate(() => window.__apexTray.takeSnapshot().careerTab), acLaunchSettled: await p5.evaluate(() => window.__apexCareer.getState().acLaunch === null), recordRemoved: !existsSync(join(dataDir, 'tray-race.json')) }
console.log('quit + restart', JSON.stringify(R.scenarios.quitAndRestart))
await again.app.close()

writeFileSync(join(out, `measurements-run${TAG}.json`), JSON.stringify(R, null, 2))
console.log('wrote', join(out, `measurements-run${TAG}.json`))
