import { app, BrowserWindow, dialog, ipcMain, net, Notification, protocol, safeStorage, screen, session as eSession, shell, systemPreferences } from 'electron'
import { checkForUpdates } from './updates'
import { APP_TITLE } from '../shared/appVersion'
import { ElevenKeyStore, ElevenVoiceCache, elevenQuota } from './elevenlabs'
import { elevenSettings, elevenUsable, type ElevenKind } from '../shared/voice/eleven'
import { ContentWatcher } from './contentWatch'
import { contentFingerprint, fingerprintMatches, type ContentFingerprint } from './contentCache'
import { contentSessionActive, setContentSessionActive } from './contentGate'
import { scanAcContent } from './modScan'
import { crashHint } from './ac/crash'
import { flushLogs, installCrashHandlers, log } from './log'
import { installGlobalFetchGuard, installSessionGuard } from './netGuard'
import { basename, join } from 'path'
import { spawn } from 'child_process'
import { homedir } from 'os'
import { existsSync, readdirSync } from 'fs'
import { pathToFileURL } from 'url'
import { readFileSync } from 'fs'
import { dataDir, setTrackResolver, store } from './storage'
import { registerPhase23Ipc } from './phase23Ipc'
import { SlotStore, atomicWrite } from './careerSlots'
import { applyGraphics, detectHardware, listGraphicsBackups, readGraphics, revertGraphics, startBench, type BenchHandle } from './bench'
import { steamLibraries } from './tracks/scanner'
import { recommendGraphics, type BenchResult } from '../shared/bench'
import { emptyCareer } from '../shared/career/engine'
import { COLLECTIBLE_FILES } from '../shared/career/collectibles'
import { BUNDLED_TROPHY_FILES } from '../shared/career/bundledTrophies'
import { chat, ChatMessage } from './llm'
import { TelemetryManager } from './telemetry/manager'
import { captureEvents } from './telemetry/wiring'
import { parseIbt } from './telemetry/decoders/iracing'
import { LapRecorder } from '../shared/recorder'
import type { DriverProfile, Session, Settings, SimId, TelemetryFrame } from '../shared/types'
import { clearVoiceCache, installKokoro, installPiper, KOKORO_VOICES, KokoroVoice, kokoroSpeak, kokoroStatus, listPacks, packClip, packsDir, PIPER_VOICES, piperSpeak, piperStatus, PiperVoiceId, stopKokoro, warmKokoro, writeExamplePack } from './voice'
import { ensurePiperVoice } from './tts'
import { TrackLibraryService } from './tracks/service'
import { CarLibraryService } from './cars/service'
import { rememberT300Fans, setT300Fans, t300Status } from './t300'
import { applyCrewChiefBoost, calibrateCrewChief, crewChiefStatus, ensureCrewChief, syncCrewChiefNames } from './crewchief'
import { SessionAudioMix, fileMixStore, windowsSessionBackend } from './sessionAudio'
import { clampEngineVolume } from '../shared/sessionAudio'
import { SpotifyBridge, spotifyWatchScript } from './spotifyBridge'
import type { NowPlaying } from '../shared/spotifyMusic'
import { crewChiefGame } from '../shared/crewchief'
import { testSimHub } from './telemetry/simhub'
import { applyAc, previewAc } from './wheel'
import { allowUserImage, carBio, carMedia, isAllowedImage, trackMedia } from './cars/media'
import { loadShowroomModel, loadShowroomPhoto, listSkins, skinPlateInfo, backupSkin, restoreSkin, createSkinFolder, listSkinFiles } from './cars/showroom'
import { writeCustomSkin, type CustomSkinSpec } from './cars/customSkin'
import { isolatePlayerSkin, restoreFactorySkins, PLAYER_SKIN } from './cars/playerOnlySkin'
import { pinSkin } from '../shared/career/engine'
import { acModelFor } from '../shared/career/careerLaunch'
import { allCareerCars, type CarLink } from '../shared/career/mapping'
import { careerCarById } from '../shared/career/catalog'
import { acRootFrom, cacheWeathers, closeAcGracefully, detectEnv, ensureContentManager, launchAc, processRunning, processState, readRaceOut, readRaceOutSettled, scanWeathers, waitForResult, type AcEnv, type LaunchHandle } from './ac/launcher'
import { LiveRaceTracker, buildLatch, parseLatch, type FinishLatch } from '../shared/career/finishLatch'
import { OdoCheckpointer, parseCheckpoint, settleMetres, type OdoCheckpoint } from '../shared/career/freeRoamCheckpoint'
import { JumpStartWatch, SessionEndMonitor, endKindFor, sessionFrameLog, type JumpBanner } from '../shared/career/sessionEnd'
import { DamageTracker, type Zones } from '../shared/career/damage'
import { SharedMemory } from './telemetry/shm'
import { RaceTray, type ActiveRace, type Persisted, type WinLike } from './raceTray'
import { makeTrayUi } from './trayUi'
import { fitBounds, type Rect } from '../shared/trayMode'
import { normaliseDisplayMode, type DisplayMode } from '../shared/displayMode'
import { applyDisplayMode, captureWindowedBounds, fillsDisplay, windowedTarget } from './displayMode'
import { readCarSetupProfile } from './ac/carSetupPhysics'
import { importWardrobeSource, listLibraryZips, listSavedModels, readCatalog, saveWardrobePiece } from './wardrobeStudio'
import { carAllowsAlloyCustomisation } from './cars/alloyEligibility'
import { randomUUID } from 'crypto'
import { defaultPacksFolder, installPacks, scanPacks } from './tracks/packInstaller'
import type { PackInstallItem } from '../shared/tracklib/packs'
import type { LaunchSpec } from '../shared/career/acLaunch'
import { promises as fsp, existsSync as fexists } from 'fs'
import { listAcSkins } from './cars/skins'
import { fixtureDataAllowed } from '../shared/profile/provenance'
import { isAudioFile, isPlainObject, isSafeExternalUrl, isSafeId } from '../shared/safety'
import { isCmInstallUri } from '../shared/career/cmInstall'
import { recoverRaceIni } from './ac/launcher'
import { applyEnduranceRejoin, detectBotMate, installBotMateFrom, prepareBotMatePhysicsAccess, restoreBotMatePhysicsAccess, restoreEnduranceRejoin } from './ac/botmate'
import { botMateLaunchMessage } from '../shared/career/botmate'
import { EnduranceHourlyCollector, type EnduranceReportFile } from '../shared/career/enduranceReports'
import type { Lap } from '../shared/types'
import { applyTwoReal, detectTwoReal, recoverTwoReal, restoreTwoReal } from './ac/twoReal'
import { disableCspDamageState, prepareCspDamage, readFieldDamage, syncCspDamageAfterSave } from './ac/cspDamageApp'
import { clearStewardLog, ensureStewardsApp, readStewardLog } from './ac/cspStewardsApp'
import { disableCspFreeRoamState, prepareCspFreeRoam, readCspFreeRoamTelemetry } from './ac/cspFreeRoamApp'
import { openSplash, type SplashHandle } from './splash'
import { INTRO_FILE, INTRO_RESOURCE_DIR, STARTUP_STATUS, StartupCoordinator, introMode, parseRange, splashCloseDelay, type RevealReason } from '../shared/startup'
import { preparePureWeather, pureStatus } from './ac/pureWeather'
import { NO_TWO_REAL } from '../shared/career/twoReal'
import { newOdo, stepOdo, type OdoState } from '../shared/career/freeRoam'
import { detectHrlApp } from './ac/freeRoam'
import { resolve as resolvePath } from 'path'
import { scanTrophyFolders, installTrophyModels, verifyInstalled, trophyStatus, trophyFolderCandidates } from './trophies/installer'
import { workerConvert } from './trophies/workerConvert'
import type { TrophyScan } from '../shared/career/trophyInstall'

// v1.4.3: apexaudio:// only serves clips the app produced this run (voice:speak) — before, any local file path was readable.
const allowedAudio = new Set<string>()
const allowAudio = (f: string) => { allowedAudio.add(resolvePath(f)); return f }
const bad = (what: string) => { throw new Error(`Invalid ${what}`) }

const tracks = new TrackLibraryService()
const cars = new CarLibraryService()

/**
 * YouTube embeds refuse to play (error 153) when the embedding page sends no HTTP Referer, which is
 * what happens for a file:// page in Electron. We give requests to YouTube's embed hosts a
 * referrer + origin so the player initialises; everything else is untouched.
 */
export const YT_REFERER = 'https://apex-sim-coach.app/'
function installYouTubeReferer() {
  const filter = { urls: ['https://www.youtube-nocookie.com/*', 'https://www.youtube.com/*', 'https://*.youtube.com/*', 'https://*.googlevideo.com/*', 'https://*.ytimg.com/*'] }
  eSession.defaultSession.webRequest.onBeforeSendHeaders(filter, (details, cb) => {
    const h = details.requestHeaders
    if (!h.Referer || h.Referer.startsWith('file:') || h.Referer === 'null') h.Referer = YT_REFERER
    if (h.Origin === 'null' || h.Origin?.startsWith('file:')) h.Origin = YT_REFERER.replace(/\/$/, '')
    cb({ requestHeaders: h })
  })
}

protocol.registerSchemesAsPrivileged([{ scheme: 'apexaudio', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apeximg', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true } }, { scheme: 'apextrophy', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apexwardrobe', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apexlicence', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apexcollectible', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apexaward', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }, { scheme: 'apexmedia', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true } }])

/** Where the full-detail trophy models live: <userData>\\trophies (APEX_TROPHY_DIR overrides it for screenshots and tests). */
const trophyDir = () => process.env.APEX_TROPHY_DIR || join(app.getPath('userData'), 'trophies')
/** Sent-from-wardrobe pieces: <userData>\\wardrobe\\<slot>_<name>.glb. Overrides the bundled attire of the same name. */
const wardrobeDir = () => process.env.APEX_WARDROBE_DIR || join(app.getPath('userData'), 'wardrobe')

let win: BrowserWindow | null = null
// ── v1.5.38 cold-start intro: the splash plays while start-up runs; the dashboard waits hidden until both are done ──
let startup: StartupCoordinator | null = null
let splash: SplashHandle | null = null
/** True while the hidden main window is waiting for the intro hand-off (cold start only; never on a tray reopen). */
let startupHeld = false
/** False until the dashboard has been revealed; the renderer keeps the soundtrack and greeting gated until then. */
let startupRevealed = true
let mainWindowRendered = false
/** v1.5.38 audit: the splash kept open because the reveal came before the dashboard window existed (closed once it does). */
let splashAwaitingWindow: SplashHandle | null = null
let mainInitDone = false
const startupStatus = (text: string) => splash?.setStatus(text)
function maybeAppReady() {
  if (!mainWindowRendered || !mainInitDone || !startup || startup.appIsReady) return
  if (!startup.revealed) startupStatus(STARTUP_STATUS.ready) // the intro keeps playing; the dashboard is ready behind it
  startup.appReady()
}
/** Close the splash and show the dashboard in borderless windowed fullscreen, then let the renderer start its audio. */
function revealMainWindow(reason: RevealReason) {
  startupHeld = false
  startupRevealed = true
  log.info('startup', { reveal: reason, video: startup?.videoEnd ?? null, appReady: startup?.appIsReady ?? null })
  startupStatus(STARTUP_STATUS.ready)
  const w = win && !win.isDestroyed() ? win : null
  if (w) revealWindowed(w)
  const s = splash
  splash = null
  // the dashboard paints first, then the splash goes: no flash of desktop. With no window yet, the splash stays until
  // createWindow finishes (closing the only window here used to quit the app via 'window-all-closed').
  const delay = splashCloseDelay(!!w)
  if (delay == null) splashAwaitingWindow = s
  else setTimeout(() => s?.close(), delay)
  send('startup:revealed', { reason })
}
/** Windowed fullscreen on the cold-start reveal: a normal (non-kiosk) window filling the display, focused, on top. */
function revealWindowed(w: BrowserWindow) {
  if (w.isDestroyed()) return
  if (w.isMinimized()) w.restore()
  w.show()
  pinWindowed(w)
  w.focus()
  app.focus({ steal: true })
}
let manager: TelemetryManager | null = null
let settings: Settings
let sessionAudio: SessionAudioMix | null = null
let spotify: SpotifyBridge | null = null

function launchSpotWheel() {
  const candidates = [
    join(process.resourcesPath, 'spotwheel', 'SpotWheel.exe'),
    join(process.env.ProgramFiles || 'C:\\Program Files', 'SpotWheel', 'SpotWheel.exe'),
    join(process.env.LOCALAPPDATA || '', 'SpotWheel', 'SpotWheel.exe')
  ]
  const exe = candidates.find((p) => p && existsSync(p))
  if (!exe) return
  try { spawn(exe, ['--background'], { detached: true, stdio: 'ignore', windowsHide: true }).unref() } catch { /* SpotWheel is optional */ }
}
let slotStore: SlotStore

/** Stop the sampler, read hardware + cfg, store bench.json (latest + last 10). */
async function finishBench(h: BenchHandle, docs: string, fixture: boolean): Promise<BenchResult> {
  const hardware = await detectHardware({ acDocs: docs, steamRoots: await steamLibraries().catch(() => []) })
  const refreshHz = hardware.vr ? hardware.vrHz ?? settings.vrRefreshHz ?? null : hardware.monitorHz ?? null
  const r = { ...(await h.stop({ refreshHz, hardware, current: await readGraphics(docs) })), ...(fixture ? { fixture: true } : {}) }
  const file = join(dataDir(), 'bench', 'bench.json')
  let prev: { latest: BenchResult | null; history: BenchResult[] } = { latest: null, history: [] }
  try { prev = JSON.parse(await fsp.readFile(file, 'utf8')) } catch { /* first run */ }
  await fsp.mkdir(join(dataDir(), 'bench'), { recursive: true })
  await atomicWrite(file, JSON.stringify({ latest: r, history: [r, ...(prev.history ?? [])].slice(0, 10) }))
  return r
}

/** v1.5.2: while the race tray holds the app (no full window) renderer-bound events are queued/dropped there; capture itself never goes through here. */
// release-demo: Free Roam miles are integrated here too (main process), so a drive counts even while the window is in the tray
// and its renderer (which normally counts from the same frames) is gone. The result carries freeRoamMetres.
let freeRoamOdo: { tagId: string; odo: OdoState; damage: DamageTracker } | null = null
// v1.5.33: the live odometer is checkpointed to disk every 30 s and on quit (freeRoamCheckpoint.ts)
const odoFile = () => join(dataDir(), 'telemetry', 'freeroam-odometer.json')
const writeOdo = (cp: OdoCheckpoint | null) => {
  const run = async () => {
    if (!cp) { await fsp.rm(odoFile(), { force: true }); return }
    await fsp.mkdir(join(dataDir(), 'telemetry'), { recursive: true })
    const tmp = odoFile() + '.tmp'
    await fsp.writeFile(tmp, JSON.stringify(cp))
    await fsp.rename(tmp, odoFile()).catch(async () => { await fsp.rm(odoFile(), { force: true }); await fsp.rename(tmp, odoFile()) })
  }
  return run().catch((e) => { log.telem('free roam checkpoint write failed', { message: (e as Error).message }) })
}
const readOdo = async (): Promise<OdoCheckpoint | null> => { try { return parseCheckpoint(JSON.parse(await fsp.readFile(odoFile(), 'utf8'))) } catch { return null } }
const odoCheckpoint = new OdoCheckpointer({ write: writeOdo })
/** A checkpoint from a drive whose result can never arrive (app quit or crashed mid-drive): claimed once by the renderer. */
let orphanOdo: OdoCheckpoint | null = null
// v1.5.4: during a career launch the main process records the car's damage (peak carDamage per zone) and ends the session
// once the player is back in the pits after the last lap (sessionEnd.ts) — tray or not, window or not.
// v1.5.5: `frames` counts every AC frame seen for the session, so the career can say when no telemetry arrived at all
// v1.5.33: tracker follows laps, times and position from every frame; latch is the finish record written to disk
// the moment the session is finished, so a later hang, crash or manual quit can never turn it into a DNF.
let sessionWatch: { tagId: string; kind: string; track: string; car: string; targetLaps: number | null; monitor: SessionEndMonitor | null; damage: DamageTracker; autoEnded: string | null; finishedReason: string | null; closing: boolean; frames: number; loggedAt: number; jump: JumpStartWatch | null; jumpPhase: JumpBanner['phase'] | null; jumpShown: string | null; tracker: LiveRaceTracker; latch: FinishLatch | null; latchVersion: number; latchSavedAt: number } | null = null
const latchFile = () => join(dataDir(), 'telemetry', 'finish-latch.json')
async function writeLatch(l: FinishLatch | null) {
  try {
    if (!l) { await fsp.rm(latchFile(), { force: true }); return }
    await fsp.mkdir(join(dataDir(), 'telemetry'), { recursive: true })
    await atomicWrite(latchFile(), JSON.stringify(l))
  } catch (e) { log.telem('finish latch write failed', { message: (e as Error).message }) }
}
async function readLatch(tagId: string): Promise<FinishLatch | null> {
  try { return parseLatch(JSON.parse(await fsp.readFile(latchFile(), 'utf8')), tagId) } catch { return null }
}
/** Every validated frame (unthrottled), main process, window or not. Never throws. */
// Endurance hourly reports: one collector per endurance launch, saved to <data>/endurance-reports/<roundId>.json
let enduranceHourly: EnduranceHourlyCollector | null = null
const enduranceReportFile = (roundId: string) => join(dataDir(), 'endurance-reports', roundId.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json')
let enduranceSaveAt = 0
async function saveEnduranceReport(c: EnduranceHourlyCollector) {
  try {
    const file = enduranceReportFile(c.roundId)
    await fsp.mkdir(join(dataDir(), 'endurance-reports'), { recursive: true })
    await fsp.writeFile(file + '.tmp', JSON.stringify(c.file()))
    await fsp.rename(file + '.tmp', file)
  } catch (e) { log.telem('endurance report save failed', { message: (e as Error).message }) }
}
function onEnduranceLap(lap: Lap): boolean {
  const c = enduranceHourly
  if (!c) return !!lap.aiDriven
  c.lap(lap)
  if (lap.aiDriven) { lap.aiDriven = true; saveEnduranceReport(c).catch(() => {}); return true }
  return false
}

function onRawFrame(f: TelemetryFrame) {
  try {
    const c = enduranceHourly
    if (c && !c.finished) {
      c.frame(f)
      if (Date.now() - enduranceSaveAt > 30000) { enduranceSaveAt = Date.now(); saveEnduranceReport(c).catch(() => {}) }
    }
  } catch (e) { log.telem('endurance hourly report failed', { message: (e as Error).message }) }
  try {
    if (freeRoamOdo && f.sim === 'ac') { freeRoamOdo.odo = stepOdo(freeRoamOdo.odo, f as { time: number; speed: number }); odoCheckpoint.update(freeRoamOdo.odo.metres); if (Array.isArray((f as { carDamage?: number[] }).carDamage)) freeRoamOdo.damage.push((f as { carDamage: number[] }).carDamage) }
  } catch (e) { log.telem('free roam odometer failed', { message: (e as Error).message }) }
  try { if (sessionWatch) watchFrame(f as unknown as Record<string, unknown>) } catch (e) { log.telem('session watch failed', { message: (e as Error).message, stack: (e as Error).stack?.split('\n').slice(0, 4).join(' | ') }) }
}
function watchFrame(f: Record<string, unknown>) {
  const w = sessionWatch
  if (!w || f.sim !== 'ac') return
  if (typeof f.track === 'string' && f.track && !f.track.toLowerCase().startsWith(w.track.toLowerCase())) return
  w.frames++
  if (Array.isArray(f.carDamage)) w.damage.push(f.carDamage as number[])
  w.tracker.push(f as never)
  const why = w.monitor?.push(f as never)
  for (const note of w.monitor?.drainChanges() ?? []) log.telem('session end check', { note, tag: w.tagId, ...sessionFrameLog(f as never, w.monitor?.waiting() ?? null) })
  // Remember the finish as soon as the flag, the laps or the clock says so. A quit
  // after that is a finish, not a Hardcore DNF, even if the car has not reached the pits yet.
  const fin = w.monitor?.state.finishedReason
  if (fin && !w.finishedReason) {
    w.finishedReason = fin
    manager?.markFinished() // the results screen and the cool-down lap are not a Hardcore restart
    w.latch = buildLatch({ tagId: w.tagId, kind: w.kind, reason: fin, track: w.track, car: w.car, targetLaps: w.targetLaps }, w.tracker)
    w.latchVersion = w.tracker.version
    w.latchSavedAt = Date.now()
    writeLatch(w.latch).catch(() => {})
    log.telem('session finished', { reason: fin, tag: w.tagId, latch: { laps: w.latch.completedLaps, position: w.latch.position, total: w.latch.totalTime, best: w.latch.bestLap }, ...sessionFrameLog(f as never, w.monitor?.waiting() ?? null) })
  } else if (w.latch && w.tracker.version !== w.latchVersion && Date.now() - w.latchSavedAt > 1000) {
    // the final lap's official time arrives a few frames after the line: keep the record up to date
    w.latch = { ...w.latch, ...w.tracker.snapshot() }
    w.latchVersion = w.tracker.version
    w.latchSavedAt = Date.now()
    writeLatch(w.latch).catch(() => {})
  }
  const now = Date.now()
  if (now - w.loggedAt > 30000) {
    w.loggedAt = now
    log.telem('session watch', { tag: w.tagId, frames: w.frames, ...sessionFrameLog(f as never, w.monitor?.waiting() ?? 'no end check') })
  }
  if (w.jump) {
    const num = (k: string) => (typeof f[k] === 'number' && Number.isFinite(f[k] as number) ? f[k] as number : undefined)
    const banner = w.jump.push({
      time: typeof f.time === 'number' ? f.time : 0,
      speed: typeof f.speed === 'number' ? f.speed : 0,
      lap: num('lap'),
      inPit: f.inPit === true,
      inPitLane: f.inPitLane === true,
      penaltyTime: num('penaltyTime'),
      rpm: num('rpm')
    })
    if (banner && banner.message !== w.jumpShown) {
      const phaseChanged = banner.phase !== w.jumpPhase
      w.jumpPhase = banner.phase
      w.jumpShown = banner.message
      // The tray queues renderer events. A once-a-second countdown must not pile up there.
      // The light window reads the live line from peekInfo. Phase changes still get through.
      if (phaseChanged || !raceTray?.holding()) send('ac:jump', banner)
      if (phaseChanged && Notification.isSupported()) {
        try { new Notification({ title: 'Apex', body: banner.phase === 'clear' ? 'Clear to go.' : 'Jump start: held in pits.' }).show() } catch { /* a missing notification service must not stop the session */ }
      }
    }
  }
  if (why && !w.closing) {
    w.autoEnded = why; w.closing = true
    log.telem('session end: closing Assetto Corsa', { reason: why, tag: w.tagId, ...sessionFrameLog(f as never, w.monitor?.waiting() ?? null) })
    console.log(`[apex] session finished (${why}): closing Assetto Corsa so the result is written`)
    closeAcGracefully().catch(() => false)
  }
}
/**
 * Renderer-bound events. v1.5.33: never throws. A window destroyed by tray mode, a renderer that crashed, or a
 * webContents torn down mid-send ("Object has been destroyed") is skipped. Capture never goes through here.
 */
function send(channel: string, payload: unknown) {
  // a restart signal after the session is finished is the results screen or the cool-down lap, not a restart
  if (channel === 'telemetry:restart' && sessionWatch?.finishedReason) { log.telem('restart signal ignored: session already finished', { tag: sessionWatch.tagId }); return }
  try { if (raceTray?.route(channel, payload)) return } catch (e) { log.telem('tray route failed', { channel, message: (e as Error).message }); return }
  const w = win
  if (!w || w.isDestroyed()) return
  try {
    const wc = w.webContents
    if (!wc || wc.isDestroyed() || wc.isCrashed()) return
    wc.send(channel, payload)
  } catch { /* the window went away between the check and the send */ }
}

let raceTray: RaceTray | null = null
const snapWaiters = new Map<string, (s: unknown) => void>()

/** Full window, or (peek) the light mid-race window. A full window is remembered in `win`; the peek window never receives app events. */
async function createWindow(o: { bounds?: Rect | null; maximised?: boolean; peek?: boolean; reopen?: boolean; holdForIntro?: boolean; onClosed?: () => void } = {}): Promise<BrowserWindow> {
  const peek = !!o.peek
  const fit = peek ? null : fitBounds(o.bounds, screen.getAllDisplays().map((d) => d.workArea))
  const w = new BrowserWindow({
    width: peek ? 640 : fit?.width ?? 1560,
    height: peek ? 420 : fit?.height ?? 960,
    ...(fit ? { x: fit.x, y: fit.y } : {}),
    minWidth: peek ? 480 : 1200,
    minHeight: peek ? 320 : 760,
    backgroundColor: '#06070b',
    show: false,
    alwaysOnTop: !peek,
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden' as const, titleBarOverlay: { color: '#06070b', symbolColor: '#cfd3dc', height: 40 } } : {}),
    autoHideMenuBar: true,
    title: APP_TITLE,
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: { preload: join(__dirname, '../preload/index.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true }
  })
  if (!peek) win = w
  w.on('closed', () => { if (win === w) win = null; o.onClosed?.() })
  if (!peek) {
    const pin = () => pinWindowed(w)
    wireDisplayMode(w)
    // v1.5.38: on a cold start with the intro playing, stay hidden until the hand-off (revealMainWindow) shows it
    w.once('ready-to-show', () => { if (o.holdForIntro && startupHeld) return; w.show(); pin() })
    w.on('unmaximize', pin)
    w.on('restore', pin)
  } else {
    w.once('ready-to-show', () => { w.show(); if (o.maximised) w.maximize() })
  }
  // v1.4.3: only http(s) links open in the browser; the app window itself never navigates away.
  w.webContents.setWindowOpenHandler(({ url }) => { if (isSafeExternalUrl(url)) shell.openExternal(url).catch(() => {}); return { action: 'deny' } })
  w.webContents.on('will-navigate', (e, url) => { const dev = process.env.ELECTRON_RENDERER_URL; if (dev && url.startsWith(dev)) return; e.preventDefault(); if (isSafeExternalUrl(url)) shell.openExternal(url).catch(() => {}) })
  w.webContents.on('render-process-gone', (_e, d) => { console.error('[apex] renderer gone:', d.reason); if (d.reason !== 'clean-exit' && !w.isDestroyed()) w.reload() })
  const dev = process.env.ELECTRON_RENDERER_URL
  // release-demo: the window recreated after a tray race carries ?reopen=tray so narration doesn't re-announce the screen
  const query: Record<string, string> | null = peek ? { mode: 'peek' } : o.reopen ? { reopen: 'tray' } : o.holdForIntro && startupHeld ? { intro: '1' } : null
  if (dev) await w.loadURL(query ? `${dev}?${new URLSearchParams(query)}` : dev)
  else await w.loadFile(join(__dirname, '../renderer/index.html'), query ? { query } : undefined)
  return w
}

/** Mode currently applied to the main window (null until first shown). */
let appliedDisplayMode: DisplayMode | null = null
/** Mode to return to when leaving Fullscreen via F11 / Alt+Enter / the OS. */
let lastNonFullscreenMode: DisplayMode = 'borderless'
/** Ignore enter/leave-full-screen events caused by our own mode changes. */
let suppressFullscreenSync = false
let boundsSaveTimer: ReturnType<typeof setTimeout> | null = null
const currentDisplayMode = () => normaliseDisplayMode(settings?.displayMode)
function saveDisplaySettings() {
  if (settings) store.saveSettings(settings).catch((e) => log.warn('display mode save failed', { message: e instanceof Error ? e.message : String(e) }))
}
function rememberWindowedBounds(w: BrowserWindow) {
  if (!settings || appliedDisplayMode !== 'windowed' || w.isDestroyed()) return
  const b = captureWindowedBounds(w, screen)
  if (!b || JSON.stringify(b) === JSON.stringify(settings.windowedBounds)) return
  settings = { ...settings, windowedBounds: b }
  saveDisplaySettings()
}
function applyModeToWindow(w: BrowserWindow, mode: DisplayMode, previous: DisplayMode | null) {
  suppressFullscreenSync = true
  const r = applyDisplayMode(w, mode, screen, { savedBounds: settings?.windowedBounds ?? null, previousMode: previous })
  appliedDisplayMode = mode
  if (mode !== 'fullscreen') lastNonFullscreenMode = mode
  setTimeout(() => { suppressFullscreenSync = false }, 1200)
  if (mode !== 'fullscreen') setTimeout(() => {
    if (w.isDestroyed() || appliedDisplayMode !== mode || w.isFullScreen()) return
    if (mode === 'borderless') w.setBounds(screen.getDisplayMatching(w.getBounds()).bounds)
    else if (mode === 'windowed' && fillsDisplay(w.getBounds(), screen.getAllDisplays())) w.setBounds(windowedTarget(settings?.windowedBounds, screen))
  }, 350)
  if (r.windowedBounds && settings && JSON.stringify(r.windowedBounds) !== JSON.stringify(settings.windowedBounds)) {
    settings = { ...settings, windowedBounds: r.windowedBounds }
    saveDisplaySettings()
  }
}
/** Persist a mode chosen outside Settings (shortcut / OS fullscreen change), apply it and tell the renderer. */
function commitDisplayMode(mode: DisplayMode, apply: boolean) {
  const w = win && !win.isDestroyed() ? win : null
  if (apply && w) applyModeToWindow(w, mode, appliedDisplayMode ?? currentDisplayMode())
  else {
    appliedDisplayMode = mode
    if (mode !== 'fullscreen') lastNonFullscreenMode = mode
  }
  if (!settings) return
  settings = { ...settings, displayMode: mode }
  saveDisplaySettings()
  log.info('display mode', { mode, source: apply ? 'shortcut' : 'os' })
  send('display:changed', { displayMode: mode, windowedBounds: settings.windowedBounds })
}
function wireDisplayMode(w: BrowserWindow) {
  const soon = () => {
    if (appliedDisplayMode !== 'windowed') return
    if (boundsSaveTimer) clearTimeout(boundsSaveTimer)
    boundsSaveTimer = setTimeout(() => { boundsSaveTimer = null; rememberWindowedBounds(w) }, 400)
  }
  w.on('resize', soon)
  w.on('move', soon)
  w.on('close', () => rememberWindowedBounds(w))
  w.on('enter-full-screen', () => {
    if (suppressFullscreenSync || currentDisplayMode() === 'fullscreen') return
    commitDisplayMode('fullscreen', false)
  })
  w.on('leave-full-screen', () => {
    if (suppressFullscreenSync || currentDisplayMode() !== 'fullscreen') return
    commitDisplayMode(lastNonFullscreenMode === 'fullscreen' ? 'borderless' : lastNonFullscreenMode, true)
  })
  w.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || input.isAutoRepeat) return
    if (!(input.key === 'F11' || (input.alt && input.key === 'Enter'))) return
    event.preventDefault()
    commitDisplayMode(currentDisplayMode() === 'fullscreen' ? (lastNonFullscreenMode === 'fullscreen' ? 'borderless' : lastNonFullscreenMode) : 'fullscreen', true)
  })
}
/** Borderless windowed fullscreen: fills the screen, stays a normal window, stays on top. Also re-applies the saved display mode. */
function pinWindowed(w: BrowserWindow) {
  if (w.isDestroyed()) return
  const mode = currentDisplayMode()
  if (mode !== 'borderless') {
    applyModeToWindow(w, mode, appliedDisplayMode)
    if (mode !== 'windowed') w.focus()
    return
  }
  if (w.isFullScreen()) w.setFullScreen(false)
  const area = screen.getDisplayMatching(w.getBounds()).bounds
  w.setResizable(true)
  w.setMaximizable(false)
  w.setBounds(area)
  w.setResizable(false)
  w.setAlwaysOnTop(true, 'screen-saver')
  w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  appliedDisplayMode = 'borderless'
  lastNonFullscreenMode = 'borderless'
  w.focus()
  w.moveTop()
}

/** Windows won't always let a background app take the foreground. */
function bringToFront(w: BrowserWindow) {
  if (w.isDestroyed()) return
  if (w.isMinimized()) w.restore()
  w.show()
  pinWindowed(w)
  app.focus({ steal: true })
}

// The app was renamed, so old saves live in "Apex Sim Coach" and new ones in "Apex Career Sim".
// Import the old ones into this folder once. A slot that is already taken is never overwritten:
// the old save goes into the next free slot and is named so the two cannot be confused.
function importOldSaves() {
  if (process.env.APEX_DATA_DIR) return
  const { readFileSync, writeFileSync, mkdirSync } = require('fs') as typeof import('fs')
  const oldRoot = join(app.getPath('appData'), 'Apex Sim Coach', 'apex-data', 'careers')
  const dest = join(app.getPath('userData'), 'apex-data', 'careers')
  const marker = join(dest, '.imported-from-apex-sim-coach')
  if (existsSync(marker) || !existsSync(oldRoot)) return
  mkdirSync(dest, { recursive: true })
  const taken = new Set(readdirSync(dest).filter((f) => /^slot-\d+\.json$/.test(f)))
  const free = () => { for (let n = 1; n <= 5; n++) { const k = `slot-${n}.json`; if (!taken.has(k)) { taken.add(k); return k } } return null }
  let imported = 0
  for (const name of readdirSync(oldRoot).filter((f) => /^(slot|autosave)-\d+\.json$/.test(f))) {
    let target = name.startsWith('slot-') && !taken.has(name) ? name : free()
    if (!target) { log.info('saves', { skipped: name, reason: 'no free slot' }); continue }
    if (target === name) taken.add(name)
    try {
      const file = JSON.parse(readFileSync(join(oldRoot, name), 'utf8'))
      if (!file?.meta || !file?.career) continue
      const renamed = target !== name
      file.meta.key = target.replace('.json', '')
      file.meta.name = renamed || name.startsWith('autosave') ? `Apex Sim Coach · ${file.meta.name || name}` : file.meta.name
      file.meta.kind = 'manual'
      writeFileSync(join(dest, target), JSON.stringify(file))
      imported++
    } catch (err) { log.info('saves', { failed: name, err: String(err) }) }
  }
  writeFileSync(marker, new Date().toISOString())
  log.info('saves', { imported, from: oldRoot })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()
app.on('second-instance', () => { if (splash && startupHeld) { splash.focus(); return } if (win) bringToFront(win) })

const shotsDir = () => join(homedir(), 'Images', 'ApexCareerScreenshots')

// Beta 1.0: productName changed to "Apex Career Sim". Keep saves, settings, trophies and wardrobe in the existing
// %APPDATA%\Apex Sim Coach folder (the folder Electron derives from the old productName) so nothing is lost on upgrade.
app.setPath('userData', join(app.getPath('appData'), 'Apex Sim Coach'))

app.whenReady().then(async () => {
  // v1.5.36: no runtime ElevenLabs requests, from any process, under any setting (netGuard.ts)
  const blocked = (url: string) => log.warn('Blocked a runtime ElevenLabs request (narration is pre-recorded)', { url: url.replace(/[?#].*$/, '') })
  installGlobalFetchGuard(globalThis as never, blocked)
  try { installSessionGuard(eSession.defaultSession, blocked) } catch (e) { log.warn('session network guard failed', { message: (e as Error).message }) }
  await fsp.mkdir(shotsDir(), { recursive: true }).catch(() => {})
  importOldSaves()
  protocol.handle('apexaudio', (req) => {
    const file = decodeURIComponent(new URL(req.url).searchParams.get('f') ?? '')
    if (!file || !isAudioFile(file) || !allowedAudio.has(resolvePath(file))) return new Response('not found', { status: 404 })
    // v1.4.4: CORS header so the renderer can route the clip through Web Audio (room reverb) without tainting it
    return net.fetch(pathToFileURL(file).toString()).then((r) => { const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); return new Response(r.body, { status: r.status, headers: h }) })
  })
  // career imagery: only previews/outlines resolved by career:media from the user's AC install
  protocol.handle('apeximg', (req) => {
    const file = decodeURIComponent(new URL(req.url).searchParams.get('f') ?? '')
    if (!isAllowedImage(file)) return new Response('not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
  // v1.5 full-detail trophy models: only <userData>\trophies\<name>.glb, nothing else
  protocol.handle('apextrophy', async (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''))
    if (!/^[a-z0-9][a-z0-9_-]{0,80}\.glb$/i.test(name)) return new Response('not found', { status: 404 })
    const file = join(trophyDir(), name)
    if (!fexists(file)) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); h.set('Content-Type', 'model/gltf-binary')
    return new Response(r.body, { status: r.status, headers: h })
  })
  // grok/apex-sim-coach-FIX: clothing sent from the wardrobe tool
  protocol.handle('apexwardrobe', async (req) => {
    const name = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''))
    if (!/^(suit|gloves|boots)_[a-z0-9][a-z0-9_-]{0,60}\.glb$/i.test(name)) return new Response('not found', { status: 404 })
    const file = join(wardrobeDir(), name)
    if (!fexists(file)) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); h.set('Content-Type', 'model/gltf-binary')
    return new Response(r.body, { status: r.status, headers: h })
  })
  // v1.5.37: Liam's full-detail 3D licence models (meshopt GLB), shipped as extraResources in <resources>/licences/models.
  // Only the six known model names are served: apexlicence://models/<name>.glb
  protocol.handle('apexlicence', async (req) => {
    const u = new URL(req.url)
    const name = decodeURIComponent(u.pathname.replace(/^\//, ''))
    if (u.hostname !== 'models' || !/^(rookie|class-d|class-c|class-b|class-a|pro)\.glb$/.test(name)) return new Response('not found', { status: 404 })
    const roots = app.isPackaged ? [join(process.resourcesPath, 'licences', 'models')] : [join(app.getAppPath(), 'resources', 'licences', 'models'), join(process.cwd(), 'resources', 'licences', 'models')]
    const file = roots.map((d) => join(d, name)).find((f) => fexists(f))
    if (!file) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); h.set('Content-Type', 'model/gltf-binary')
    return new Response(r.body, { status: r.status, headers: h })
  })
  // v1.5.40: Liam's ten full-detail rare collectible figures (meshopt GLB), shipped as extraResources in <resources>/collectibles,
  // so the Collectibles Room works in 3D out of the box (no Trophy Pack install needed). Only the ten known names are served.
  protocol.handle('apexcollectible', async (req) => {
    const u = new URL(req.url)
    const name = decodeURIComponent(u.pathname.replace(/^\//, ''))
    if (u.hostname !== 'models' || !COLLECTIBLE_FILES.includes(name)) return new Response('not found', { status: 404 })
    const roots = app.isPackaged ? [join(process.resourcesPath, 'collectibles')] : [join(app.getAppPath(), 'resources', 'collectibles'), join(process.cwd(), 'resources', 'collectibles')]
    const file = roots.map((d) => join(d, name)).find((f) => fexists(f))
    if (!file) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); h.set('Content-Type', 'model/gltf-binary')
    return new Response(r.body, { status: r.status, headers: h })
  })
  // v1.5.38: the cold-start intro video, shipped as extraResources in <resources>/startup (Range requests supported).
  let introBytes: Buffer | null = null
  // v1.5.42: Liam's four full-detail bundled trophies (1st/2nd/3rd place podium trophies + Lights Out), shipped as extraResources
  // in <resources>/trophies. Only the four known names are served: apexaward://models/<name>.glb
  protocol.handle('apexaward', async (req) => {
    const u = new URL(req.url)
    const name = decodeURIComponent(u.pathname.replace(/^\//, ''))
    if (u.hostname !== 'models' || !BUNDLED_TROPHY_FILES.includes(name)) return new Response('not found', { status: 404 })
    const roots = app.isPackaged ? [join(process.resourcesPath, 'trophies')] : [join(app.getAppPath(), 'resources', 'trophies'), join(process.cwd(), 'resources', 'trophies')]
    const file = roots.map((d) => join(d, name)).find((f) => fexists(f))
    if (!file) return new Response('not found', { status: 404 })
    const r = await net.fetch(pathToFileURL(file).toString())
    const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*'); h.set('Content-Type', 'model/gltf-binary')
    return new Response(r.body, { status: r.status, headers: h })
  })
  protocol.handle('apexmedia', async (req) => {
    const u = new URL(req.url)
    const name = decodeURIComponent(u.pathname.replace(/^\//, ''))
    if (u.hostname !== INTRO_RESOURCE_DIR || name !== INTRO_FILE) return new Response('not found', { status: 404 })
    const roots = app.isPackaged ? [join(process.resourcesPath, INTRO_RESOURCE_DIR)] : [join(app.getAppPath(), 'resources', INTRO_RESOURCE_DIR), join(process.cwd(), 'resources', INTRO_RESOURCE_DIR)]
    const file = roots.map((d) => join(d, name)).find((f) => fexists(f))
    if (!file) return new Response('not found', { status: 404 })
    if (!introBytes) introBytes = await fsp.readFile(file)
    const all = introBytes
    const range = parseRange(req.headers.get('range'), all.length)
    const base = { 'Content-Type': 'video/webm', 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
    if (range === 'invalid') return new Response(null, { status: 416, headers: { ...base, 'Content-Range': 'bytes */' + all.length } })
    if (!range) return new Response(new Uint8Array(all), { status: 200, headers: { ...base, 'Content-Length': String(all.length) } })
    const part = all.subarray(range.start, range.end + 1)
    return new Response(new Uint8Array(part), { status: 206, headers: { ...base, 'Content-Length': String(part.length), 'Content-Range': 'bytes ' + range.start + '-' + range.end + '/' + all.length } })
  })
  // v1.5.38: cold start → open the intro splash at once; everything below (saves, telemetry, companion apps, the hidden
  // dashboard) runs while it plays. A tray reopen never comes through here (raceTray recreates the window directly).
  {
    const early = await store.settings().catch(() => null)
    let osReducedMotion = false
    try { osReducedMotion = !!systemPreferences.getAnimationSettings?.().prefersReducedMotion } catch { /* older platform: app setting only */ }
    const mode = introMode({ coldStart: true, settings: early, env: process.env, osReducedMotion })
    if (mode !== 'none') {
      startupHeld = true
      startupRevealed = false
      startup = new StartupCoordinator({ mode, onReveal: (reason) => { revealMainWindow(reason); introBytes = null }, onPhase: (p) => { if (p === 'waiting-ready') startupStatus(STARTUP_STATUS.finishing) } })
      try { splash = openSplash({ mode, onEnded: (why) => { log.info('startup', { intro: why }); startup?.videoEnded(why) } }) } catch (err) { log.warn('startup splash failed', { message: (err as Error).message }); startup.videoEnded('error') }
      startupStatus(STARTUP_STATUS.start)
    }
  }
  installYouTubeReferer()
  installCrashHandlers()
  setTrackResolver((s) => tracks.resolve(s))
  await tracks.load()
  startupStatus(STARTUP_STATUS.saves)
  await store.ensureSeeded() // v1.4.8: only with APEX_SEED_DEMO=1 (dev / screenshots); a normal install is never seeded
  ensureContentManager().then((r) => log.info('content manager', { result: r })).catch(() => {})
  await store.cleanSeededData().then((r) => { if (r && (r.sessionsRemoved.length || r.programmeStartReset || r.progress)) console.log('[apex] removed data seeded by older versions:', JSON.stringify(r)) }).catch((e) => console.error('[apex] seed clean-up failed:', e))
  await store.migrate().catch(() => {})
  await store.migrateDrivingTime().catch(() => {})
  await store.migrateTiming().catch(() => {})
  await writeExamplePack().catch(() => {})
  // v1.4.3: put back Documents\Assetto Corsa\cfg\race.ini if a previous run crashed while AC was running
  // BotMate: put back new_behaviour.ini if a previous run ended before the endurance session's restore
  processRunning('acs.exe').then(async (a) => a || await processRunning('acs_pro.exe')).then((running) => running ? false : restoreEnduranceRejoin(join(app.getPath('documents'), 'Assetto Corsa')).then(async (r) => { if (r) console.log('[apex] BotMate REJOIN setting restored'); return (await restoreBotMatePhysicsAccess(join(app.getPath('documents'), 'Assetto Corsa')).catch(() => false)) || r })).catch(() => {})
  recoverRaceIni(join(app.getPath('documents'), 'Assetto Corsa')).then((r) => { if (r) console.log('[apex] race.ini recovery:', r) }).catch(() => {})
  // v1.5.2: a 2REAL mode-settings backup left by a crashed run is put back (when AC isn't running)
  recoverTwoReal(join(app.getPath('documents'), 'Assetto Corsa'), join(dataDir(), '2real-backup'), processRunning).then((r) => { if (r) console.log('[apex] 2REAL settings recovery:', r) }).catch(() => {})
  settings = await store.settings()
  if (settings.t300Fans === 'on' || settings.t300Fans === 'off') rememberT300Fans(settings.t300Fans)
  if (settings.t300Fans === 'on') setT300Fans(true).catch(() => {})
  const careerNames = await store.career().then((c) => (c.seasons.find((s) => s.id === c.currentSeason)?.rivals ?? []).map((r) => r.name)).catch(() => [] as string[])
  const profileName = await store.profile().then((p) => p.name).catch(() => settings.driverName)
  syncCrewChiefNames([...careerNames, profileName || settings.driverName])
  ensureCrewChief(settings.crewChief ?? {}).then((r) => log.info('crew chief', { result: r })).catch(() => {})
  applyCrewChiefBoost(settings.crewChief?.boost ?? 1)
  sessionAudio = new SessionAudioMix(
    windowsSessionBackend(dataDir()),
    fileMixStore(join(dataDir(), 'session-audio.json')),
    () => settings.engineVolume ?? 0.6,
    async () => (await processRunning('acs.exe')) || (await processRunning('acs_pro.exe')),
    (msg) => console.log(msg)
  )
  spotify = new SpotifyBridge(
    spotifyWatchScript(process.resourcesPath, app.getAppPath()),
    (now) => send('spotify:now', now),
    (msg) => console.log(msg)
  )
  if (process.env.APEX_TRAY_HARNESS !== '1') {
    spotify.start()
    launchSpotWheel()
  }
  slotStore = new SlotStore(dataDir())
  await slotStore.migrate((await store.profile()).name || settings.driverName || 'Driver').then((r) => { if (r.migrated) console.log('[apex] career.json moved into save slot 1; backup at', r.backup) }).catch((e) => console.error('[apex] save-slot migration failed:', e))
  startupStatus(STARTUP_STATUS.telemetry)
  manager = new TelemetryManager(settings, captureEvents({ saveSession: (x) => store.saveSession(x), send, fixtureAllowed: () => fixtureDataAllowed(process.env), watch: onRawFrame, lapHook: (lap) => onEnduranceLap(lap) }))
  manager.start()
  startupStatus(STARTUP_STATUS.companions)
  // UI-only: nobody is listening while the race tray has no window (paused there). Capture is NOT paused.
  let statusTimer: NodeJS.Timeout | null = setInterval(() => send('telemetry:status', manager?.statuses()), 1000)
  // connected/driving time -> attendance, flushed to progress.json every few seconds (capture: keeps running in tray mode)
  setInterval(() => { flushDriving().catch(() => {}) }, 5000)
  // v1.5.33: checkpoint the Free Roam odometer even when frames stop (AC paused, hung or closed)
  setInterval(() => { if (freeRoamOdo) odoCheckpoint.update(freeRoamOdo.odo.metres) }, 30000)

  
  ipcMain.handle('log:renderer', (_e, entry: { level?: string; where?: string; message?: string; extra?: unknown }) => {
    const level = entry?.level === 'error' ? 'error' : entry?.level === 'perf' ? 'perf' : 'info'
    const msg = `[renderer${entry?.where ? ':' + entry.where : ''}] ${entry?.message ?? ''}`
    if (level === 'error') log.error(msg, entry?.extra)
    else if (level === 'perf') log.perf(msg, entry?.extra)
    else log.info(msg, entry?.extra)
    return true
  })
  ipcMain.handle('settings:get', () => store.settings())
  ipcMain.handle('settings:set', async (_e, s: Settings) => {
    if (!isPlainObject(s)) bad('settings')
    const portsChanged = JSON.stringify(s.ports) !== JSON.stringify(settings.ports) || s.gt7Ip !== settings.gt7Ip || s.autoDetect !== settings.autoDetect || JSON.stringify(s.simhub) !== JSON.stringify(settings.simhub)
    const prevMode = normaliseDisplayMode(settings.displayMode)
    const nextMode = s.displayMode === undefined ? prevMode : normaliseDisplayMode(s.displayMode)
    const keptBounds = settings.windowedBounds
    settings = { ...s, displayMode: nextMode, engineVolume: clampEngineVolume(s.engineVolume ?? 0.6), ...(keptBounds ? { windowedBounds: keptBounds } : {}) }
    await store.saveSettings(settings)
    applyCrewChiefBoost(settings.crewChief?.boost ?? 1)
    if (nextMode !== prevMode && win && !win.isDestroyed()) {
      applyModeToWindow(win, nextMode, appliedDisplayMode ?? prevMode)
      log.info('display mode', { mode: nextMode, source: 'settings' })
    }
    if (portsChanged) manager?.restart(settings)
    return settings
  })
  ipcMain.handle('sessions:list', async () => store.visible(await store.index()))
  ipcMain.handle('sessions:get', async (_e, id: string) => { if (!isSafeId(id)) return null; const x = await store.session(id); return x && store.visible([x]).length ? x : null })
  ipcMain.handle('sessions:all', async () => store.visible(await store.allSessions()))
  ipcMain.handle('sessions:delete', async (_e, id: string) => { if (!isSafeId(id)) return false; await store.deleteSession(id); return true })
  ipcMain.handle('sessions:save', async (_e, s: Session) => { if (!isPlainObject(s) || !isSafeId(s.id) || !Array.isArray(s.laps)) return false; await store.saveSession(s); return true })
  ipcMain.handle('sessions:removeDemo', async () => { await store.removeDemoData(); return true })
  ipcMain.handle('sessions:restoreDemo', async () => { if (!fixtureDataAllowed(process.env)) return false; await store.restoreDemoData(); return true })
  ipcMain.handle('sessions:importIbt', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Import iRacing telemetry', filters: [{ name: 'iRacing telemetry', extensions: ['ibt'] }], properties: ['openFile', 'multiSelections'] })
    if (r.canceled) return []
    const ids: string[] = []
    for (const file of r.filePaths) {
      // v1.4.3: one unreadable/corrupt .ibt no longer aborts the whole import
      try {
        const { frames } = parseIbt(readFileSync(file))
        const rec = new LapRecorder()
        frames.forEach((f) => rec.push({ ...f, sim: 'ibt' }))
        const s = rec.session
        if (s && s.laps.length) { s.id = `ibt_${Date.now().toString(36)}_${ids.length}`; s.sim = 'iracing'; await store.saveSession(s); ids.push(s.id) }
      } catch (err) { console.error('[apex] ibt import failed:', file, (err as Error).message) }
    }
    return ids
  })
  ipcMain.handle('progress:get', () => store.progress())
  ipcMain.handle('progress:set', async (_e, p) => { if (!isPlainObject(p)) return false; await store.saveProgress(p as never); return true })
  ipcMain.handle('telemetry:status', () => manager?.statuses())
  ipcMain.handle('telemetry:startDemo', (_e, trackId: string) => { if (typeof trackId !== 'string') return false; manager?.startDemo(trackId); return true })
  ipcMain.handle('telemetry:stopDemo', () => { manager?.stopDemo(); return true })
  ipcMain.handle('telemetry:detected', () => manager?.detected ?? null)
  ipcMain.handle('coach:chat', async (_e, messages: ChatMessage[]) => (Array.isArray(messages) ? chat(settings, messages.slice(-40)) : bad('messages')))
  // voice
  ipcMain.handle('voice:status', () => ({ piper: piperStatus(), kokoro: kokoroStatus(), kokoroVoices: KOKORO_VOICES, voices: PIPER_VOICES, packs: listPacks().map(({ dir, ...p }) => ({ ...p, dir })), packsDir: packsDir() }))
  ipcMain.handle('voice:install', async (_e, voice: PiperVoiceId) => installPiper(voice, (label, pct) => send('voice:progress', { label, pct })))
  ipcMain.handle('voice:installKokoro', async () => installKokoro((label, pct) => send('voice:progress', { label, pct })))
  /** Narration is pre-recorded only. Runtime TTS (Kokoro, Piper, system) is disabled so a missing clip stays silent. */
  ipcMain.handle('voice:speak', async () => null)
  /** Download a Piper voice model on demand (when selected or previewed). */
  ipcMain.handle('voice:ensurePiper', async (_e, rawId: string) => {
    try {
      await ensurePiperVoice(rawId, (label, pct, voice) => send('voice:download', { label, pct, voice, state: 'downloading' }))
      send('voice:download', { voice: rawId, pct: 1, state: 'done' })
      return { ok: true, status: piperStatus() }
    } catch (e) {
      send('voice:download', { voice: rawId, state: 'error', error: (e as Error).message })
      return { ok: false, error: (e as Error).message }
    }
  })
  // challenges
  ipcMain.handle('challenges:get', () => store.challenges())
  ipcMain.handle('challenges:set', async (_e, c) => { if (!isPlainObject(c)) return false; await store.saveChallenges(c as never); return true })
  // career
  ipcMain.handle('career:get', () => store.career())
  ipcMain.handle('endurance:reports', async (_e, roundId: unknown) => {
    if (typeof roundId !== 'string' || !roundId) return null
    if (enduranceHourly && enduranceHourly.roundId === roundId) return enduranceHourly.file()
    try { return JSON.parse(await fsp.readFile(enduranceReportFile(roundId), 'utf8')) as EnduranceReportFile } catch { return null }
  })
  // v1.5.1 save slots (careerSlots.ts): the working career.json + 5 manual slots + 3 rotating autosaves
  const drv = async () => (await store.profile()).name || settings.driverName || 'Driver'
  // one slot operation at a time (autosave rotation after quick back-to-back purchases must not interleave)
  let slotsQueue: Promise<unknown> = Promise.resolve()
  const slotsCall = <T>(f: () => Promise<T>) => { const run = slotsQueue.then(async () => { try { return { ok: true as const, value: await f() } } catch (err) { return { ok: false as const, error: (err as Error).message } } }); slotsQueue = run.catch(() => {}); return run }
  ipcMain.handle('career:slots:list', async () => slotsCall(async () => slotStore.list(await store.career(), await drv())))
  ipcMain.handle('career:slots:save', async (_e, key: string, name?: string) => slotsCall(async () => slotStore.save(String(key), await store.career(), { name: typeof name === 'string' ? name : undefined, driverName: await drv() })))
  ipcMain.handle('career:slots:autosave', async (_e, reason: string) => slotsCall(async () => {
    if (settings.careerAutosave === false) return null
    const career = await store.career()
    const meta = await slotStore.autosave(career, { driverName: await drv(), reason: String(reason ?? 'autosave').slice(0, 40) })
    console.log('[apex] autosave', meta?.key, 'rounds', career.seasons.reduce((a, s) => a + s.rounds.filter((r) => r.status === 'done').length, 0))
    return meta
  }))
  ipcMain.handle('career:slots:load', async (_e, key: string) => slotsCall(async () => slotStore.load(String(key))))
  ipcMain.handle('career:slots:new', async (_e, key: string | null) => slotsCall(async () => {
    const cur = await store.career()
    if (cur.started && settings.careerAutosave !== false) await slotStore.autosave(cur, { driverName: await drv(), reason: 'new career' })
    await slotStore.startNew(typeof key === 'string' ? key : null, emptyCareer())
    return store.career()
  }))
  ipcMain.handle('career:slots:rename', async (_e, key: string, name: string) => slotsCall(() => slotStore.rename(String(key), String(name ?? ''))))
  ipcMain.handle('career:slots:delete', async (_e, key: string) => slotsCall(() => slotStore.remove(String(key))))
  ipcMain.handle('career:slots:restore', async (_e, file: string, key: string) => slotsCall(() => slotStore.restore(String(file), String(key))))
  ipcMain.handle('career:set', async (_e, c) => {
    if (!isPlainObject(c)) return false
    await store.saveCareer(c as never)
    // v1.5.6: a Garage repair clears the CSP damage state file straight away so the next AC session starts clean
    if (!harness && Array.isArray((c as { cars?: unknown }).cars)) await syncCspDamageAfterSave(join(app.getPath('documents'), 'Assetto Corsa'), c as never).catch(() => 'none')
    return true
  })
  registerPhase23Ipc({ win: () => win, cars: async () => (await cars.load()).cars, trophyDir, onAdopt: () => slotsCall(() => slotStore.detach()) })
  ipcMain.handle('career:skins', async (_e, carId: string) => (typeof carId === 'string' ? listAcSkins(carId, (await cars.load()).cars) : []))
  ipcMain.handle('career:carMedia', async (_e, carId: string, skin?: string | null) => (typeof carId === 'string' ? carMedia(carId, (await cars.load()).cars, typeof skin === 'string' ? skin : null) : { skins: [] }))
  // Showroom: list installed AC cars, load KN5 + skin for owned or installed, and preview photo.
  ipcMain.handle('career:listShowroomCars', async () => {
    const lib = await cars.load()
    return lib.cars.filter((c) => c.sim === 'ac' && c.path).map((c) => ({ uid: c.id, id: c.id, name: c.name, disabled: false }))
  })
  const resolveShowroomAcId = async (uid: string, installed: boolean) => {
    const lib = await cars.load()
    const direct = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === uid.toLowerCase() && c.path)
    if (direct) {
      const career = await store.career()
      const owned = career.cars?.find((c) => {
        const catalog = allCareerCars(career.modList).find((row) => row.id === c.carId) ?? careerCarById(c.carId)
        const link = career.links?.[c.carId] as CarLink | undefined
        const acId = (link?.sim === 'ac' ? link.carId : null) ?? (catalog ? acModelFor(catalog, link, c.stage) : null) ?? c.carId
        return String(acId).toLowerCase() === direct.id.toLowerCase()
      })
      return { acId: direct.id, skin: owned?.activeSkin ?? null, lib }
    }
    const career = await store.career()
    let carId = uid, skin: string | null = null, stage: 'street' | 'stage1' | 'stage2' | 'race' = 'street'
    if (!installed) {
      const owned = career.cars?.find((c) => c.uid === uid)
      if (!owned) return { acId: uid, skin: null as string | null, lib }
      carId = owned.carId
      skin = owned.activeSkin ?? null
      stage = owned.stage
    }
    const catalog = allCareerCars(career.modList).find((c) => c.id === carId) ?? careerCarById(carId)
    const link = career.links?.[carId] as CarLink | undefined
    const primary = (link?.sim === 'ac' ? link.carId : null) ?? (catalog ? acModelFor(catalog, link, stage) : null) ?? catalog?.acFolderGuess ?? carId
    const extras = catalog?.sims?.find((s) => s.sim === 'ac')?.ids ?? []
    for (const id of [primary, ...extras, carId].filter(Boolean)) {
      const hit = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === String(id).toLowerCase() && c.path)
      if (hit) return { acId: hit.id, skin, lib }
    }
    return { acId: primary, skin, lib }
  }
  ipcMain.handle('career:showroomCar', async (_e, uid: string, installed: boolean) => {
    if (typeof uid !== 'string') return null
    const { acId, skin, lib } = await resolveShowroomAcId(uid, installed)
    const entry = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === acId.toLowerCase() && c.path)
    if (!entry?.path) return null
    return loadShowroomModel(entry.path, entry.id, skin)
  })
  const resolveSkinDir = async (uid: string, installed: boolean, explicitPath?: string, explicitSkin?: string) => {
    let entryPath = typeof explicitPath === 'string' && explicitPath ? explicitPath : null
    let skin = typeof explicitSkin === 'string' ? explicitSkin : null
    if (!entryPath) {
      const lib = await cars.load()
      let acId = uid
      if (!installed && typeof uid === 'string') {
        const career = await store.career()
        const owned = career.cars?.find((c) => c.uid === uid)
        if (owned) {
          const catalog = allCareerCars(career.modList).find((c) => c.id === owned.carId) ?? careerCarById(owned.carId)
          const link = career.links?.[owned.carId] as CarLink | undefined
          acId = (catalog ? acModelFor(catalog, link, owned.stage) : null) ?? owned.carId
          skin = skin || owned.activeSkin
        }
      }
      const resolved = await resolveShowroomAcId(uid, installed)
      const entry = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === String(resolved.acId).toLowerCase() && c.path)
      entryPath = entry?.path || null
      skin = skin || resolved.skin
    }
    if (!entryPath) return null
    const skins = await listSkins(entryPath)
    const skinName = skin && skins.includes(skin) ? skin : (skins[0] || 'default')
    return { entryPath, skin: skinName, skinDir: join(entryPath, 'skins', skinName) }
  }
  ipcMain.handle('career:skinPlateInfo', async (_e, uid: string, installed: boolean, explicitPath?: string, explicitSkin?: string) => {
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    if (!resolved) return null
    return skinPlateInfo(resolved.skinDir)
  })
  ipcMain.handle('career:writeSkinTexture', async (_e, uid: string, installed: boolean, filename: string, base64: string, explicitPath?: string, explicitSkin?: string) => {
    if (typeof filename !== 'string' || typeof base64 !== 'string') return false
    const safeName = basename(filename)
    if (!safeName || safeName !== filename.replace(/\\/g, '/').split('/').pop()) return false
    if (!/^[a-z0-9._ -]+$/i.test(safeName)) return false
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    if (!resolved) return false
    try {
      await fsp.mkdir(resolved.skinDir, { recursive: true })
      await backupSkin(resolved.skinDir)
      const buf = Buffer.from(base64.replace(/^data:[^;]+;base64,/, ''), 'base64')
      if (!buf.length) return false
      await fsp.writeFile(join(resolved.skinDir, safeName), buf)
      return true
    } catch { return false }
  })
  ipcMain.handle('career:showroomPhoto', async (_e, uid: string, installed: boolean) => {
    if (typeof uid !== 'string') return null
    const { acId, skin, lib } = await resolveShowroomAcId(uid, installed)
    return loadShowroomPhoto(acId, lib.cars, skin)
  })
  ipcMain.handle('career:showroomSetupProfile', async (_e, carPath: string) => {
    if (typeof carPath !== 'string' || !carPath.trim()) return null
    try { return await readCarSetupProfile(carPath) } catch { return null }
  })
  ipcMain.handle('career:listShowroomSkins', async (_e, uid: string, installed: boolean) => {
    if (typeof uid !== 'string') return []
    const lib = await cars.load()
    const { acId } = await resolveShowroomAcId(uid, installed)
    const entry = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === acId.toLowerCase() && c.path)
    return entry?.path ? listSkins(entry.path) : []
  })
  ipcMain.handle('career:showroomSkin', async (_e, uid: string, installed: boolean, skin: string) => {
    if (typeof uid !== 'string' || typeof skin !== 'string') return null
    const lib = await cars.load()
    const resolved = await resolveShowroomAcId(uid, installed)
    const acId = resolved.acId
    const entry = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === acId.toLowerCase() && c.path)
    if (!entry?.path) return null
    return loadShowroomModel(entry.path, entry.id, skin)
  })
  ipcMain.handle('career:restoreSkin', async (_e, uid: string, installed: boolean, explicitPath?: string, explicitSkin?: string) => {
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    return resolved ? restoreSkin(resolved.skinDir) : false
  })
  ipcMain.handle('career:createSkin', async (_e, uid: string, installed: boolean, newSkin: string, explicitPath?: string, explicitSkin?: string) => {
    if (typeof newSkin !== 'string') return null
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    if (!resolved) return null
    return createSkinFolder(resolved.entryPath, resolved.skin, newSkin)
  })
  ipcMain.handle('career:listSkinFiles', async (_e, uid: string, installed: boolean, explicitPath?: string, explicitSkin?: string) => {
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    return resolved ? listSkinFiles(resolved.skinDir) : []
  })
  const pinCareerSkin = async (carRoot: string, skin: string) => {
    const folder = basename(carRoot).toLowerCase()
    const career = await store.career()
    const owned = career.cars?.find((c) => {
      const catalog = allCareerCars(career.modList).find((row) => row.id === c.carId) ?? careerCarById(c.carId)
      const link = career.links?.[c.carId] as CarLink | undefined
      const acId = (link?.sim === 'ac' ? link.carId : null) ?? (catalog ? acModelFor(catalog, link, c.stage) : null) ?? c.carId
      return String(acId).toLowerCase() === folder
    })
    if (!owned || !skin) return
    const next = pinSkin(career, owned.uid, skin)
    if (next !== career) await store.saveCareer(next)
  }
  ipcMain.handle('career:saveCustomSkin', async (_e, uid: string, installed: boolean, spec: CustomSkinSpec, explicitPath?: string, explicitSkin?: string) => {
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    if (!resolved || !spec || typeof spec !== 'object') return false
    const alloy = await carAllowsAlloyCustomisation(resolved.entryPath) ? spec.alloy : 'stock'
    const playerDir = join(resolved.entryPath, 'skins', PLAYER_SKIN)
    return writeCustomSkin(playerDir, { ...spec, alloy, skin: PLAYER_SKIN })
  })
  ipcMain.handle('career:applyCustomSkin', async (_e, uid: string, installed: boolean, spec: CustomSkinSpec, explicitPath?: string, explicitSkin?: string) => {
    const resolved = await resolveSkinDir(uid, installed, explicitPath, explicitSkin)
    if (!resolved) return { ok: false, wrote: [] as string[], skin: explicitSkin || '' }
    if (spec && typeof spec === 'object') {
      const alloy = await carAllowsAlloyCustomisation(resolved.entryPath) ? spec.alloy : 'stock'
      await writeCustomSkin(join(resolved.entryPath, 'skins', PLAYER_SKIN), { ...spec, alloy, skin: PLAYER_SKIN })
    }
    const skin = await isolatePlayerSkin(resolved.entryPath, resolved.skin)
    const result = { ok: skin === PLAYER_SKIN, wrote: skin === PLAYER_SKIN ? [PLAYER_SKIN] : [] as string[], skin: skin || resolved.skin }
    if (result.ok) await pinCareerSkin(resolved.entryPath, resolved.skin)
    return { ...result, skin: skin || result.skin }
  })
  ipcMain.handle('career:carBio', async (_e, carId: string) => (typeof carId === 'string' ? carBio(carId, (await cars.load()).cars) : { tags: [], specs: {}, torqueCurve: [], powerCurve: [] }))
  ipcMain.handle('career:trackMedia', async (_e, folder: string, layout?: string) => (typeof folder === 'string' ? trackMedia(folder, typeof layout === 'string' ? layout : undefined, (await tracks.load()).entries) : {}))
  // v1.4.2 Launch in Assetto Corsa (Content Manager preferred, direct race.ini fallback)
  ipcMain.handle('wardrobe:list', async () => listSavedModels(wardrobeDir()))
  ipcMain.handle('wardrobe:catalog', async () => readCatalog(wardrobeDir()))
  ipcMain.handle('wardrobe:import', async (_e, sourcePath: string) => typeof sourcePath === 'string' ? importWardrobeSource(wardrobeDir(), sourcePath) : { ok: false, error: 'No file path.' })
  ipcMain.handle('wardrobe:save', async (_e, name: string, bytes: Uint8Array, catalog: unknown) => {
    try { return { ok: true, ...await saveWardrobePiece(wardrobeDir(), name, bytes, catalog) } }
    catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'Save failed.' } }
  })
  ipcMain.handle('wardrobe:library', async () => {
    const roots = [join(homedir(), 'Desktop', 'Asseto', '3D Models'), join(homedir(), 'Desktop', '3D Models')]
    return (await Promise.all(roots.map((r) => listLibraryZips(r)))).flat()
  })
  ipcMain.handle('ac:env', async () => harness?.env() ?? detectEnv((await cars.load()).cars, app.getPath('documents')))
  let watching: LaunchHandle | null = null
  /** Waits for AC to finish (main process — keeps working with no window), then sends ac:result (queued by the race tray while there is no window). */
  const watchRace = async (h: LaunchHandle, env: AcEnv, bench: BenchHandle | null, cleanup?: () => Promise<unknown>) => {
    watching = h
    const spec = h.spec
    // a failed wait must still end the race for the tray (reopens on a sensible screen) — never leave it hidden forever
    const r = await (harness ? harness.wait(h, env) : waitForResult(h, env, { isCancelled: () => watching !== h })).catch(() => null)
    if (cleanup) await cleanup().catch(() => null)
    // Practice, qualifying and race: read every car's crash file before the player state file is switched off.
    const fieldDamage = harness ? [] : await readFieldDamage(env.docs).catch(() => [])
    // v1.5.6: the session is over: the CSP damage app goes idle until Apex starts the next career session
    if (!harness) await disableCspDamageState(env.docs).catch(() => false)
    if (!harness) await restoreEnduranceRejoin(env.docs).catch(() => false)
    if (!harness) await restoreBotMatePhysicsAccess(env.docs).catch(() => false)
    if (enduranceHourly && enduranceHourly.roundId === spec.tag.id) { enduranceHourly.finished = true; await saveEnduranceReport(enduranceHourly); enduranceHourly = null }
    const benchResult = bench ? await finishBench(bench, env.docs, !!spec.tag.fixture).catch(() => null) : null
    // v1.5.33: the larger of the live odometer and its checkpoint (an app restart mid-drive resets the live one)
    const odoCp = spec.tag.kind === 'freeroam' ? (odoCheckpoint.current?.tagId === spec.tag.id ? odoCheckpoint.current : await readOdo()) : null
    const freeRoamMetres = spec.tag.kind === 'freeroam' ? settleMetres(freeRoamOdo?.tagId === spec.tag.id ? freeRoamOdo.odo.metres : undefined, odoCp, spec.tag.id) : undefined
    const freeRoamDamage: Zones | null = spec.tag.kind === 'freeroam' && freeRoamOdo?.tagId === spec.tag.id ? freeRoamOdo.damage.result() : null
    const freeRoamTelemetry = spec.tag.kind === 'freeroam' && !harness ? await readCspFreeRoamTelemetry(env.docs, spec.tag.id).catch(() => null) : null
    if (spec.tag.kind === 'freeroam' && !harness) await disableCspFreeRoamState(env.docs).catch(() => {})
    if (freeRoamOdo?.tagId === spec.tag.id) freeRoamOdo = null
    const sw = sessionWatch?.tagId === spec.tag.id ? sessionWatch : null
    if (sw) sessionWatch = null
    manager?.setSessionLive(false)
    setContentSessionActive(false)
    spotify?.setSessionRunning(false)
    sessionAudio?.tick().catch(() => {})
    watcher.resume()
    const damage: Zones | null = sw?.damage.result() ?? null
    // v1.5.33: the finish latch (in memory, or on disk after an app restart mid-race) is evidence the session finished
    if (sw?.latch) { sw.tracker.flushPending(); sw.latch = { ...sw.latch, ...sw.tracker.snapshot() } }
    const finishLatch = sw?.latch ?? await readLatch(spec.tag.id)
    const autoEnded = sw?.autoEnded ?? sw?.finishedReason ?? finishLatch?.reason ?? null
    if (finishLatch) log.telem('settling with finish latch', { tag: spec.tag.id, reason: finishLatch.reason, laps: finishLatch.completedLaps, position: finishLatch.position, resultFile: !!r?.parsed, resultLaps: r?.parsed?.playerLaps.length ?? null })
    else if (sw) log.telem('settling without a finish', { tag: spec.tag.id, frames: sw.frames, laps: sw.tracker.completedLaps, resultFile: !!r?.parsed, resultLaps: r?.parsed?.playerLaps.length ?? null })
    // v1.5.5: tell the career whether AC telemetry reached Apex (shared memory loads only when koffi's Windows module is bundled)
    const telemetry = sw ? { frames: sw.frames, damageFrames: sw.damage.frames, resets: sw.damage.resets, sharedMemory: SharedMemory.supported() } : undefined
    // v1.5.33: was `sw?.jump.note`, which threw for every practice, qualifying and stage session (no jump watch),
    // so their result was never sent and a finished session could only be ended by hand, as a DNF.
    const jumpStart = sw?.jump?.note ?? null
    const stewardLog = harness ? '' : await readStewardLog(env.docs).catch(() => '')
    if (watching === h) {
      watching = null
      const crash = await crashHint(env.docs, h.startedAt).catch(() => null)
      send('ac:result', { tag: spec.tag, method: h.method, result: r?.parsed ?? null, file: r?.file ?? null, crash: r || autoEnded ? null : crash, bench: benchResult, ...(freeRoamMetres != null ? { freeRoamMetres } : {}), ...(freeRoamTelemetry ? { freeRoamTelemetry } : {}), ...(damage || freeRoamDamage ? { damage: damage ?? freeRoamDamage } : {}), ...(fieldDamage.length ? { fieldDamage } : {}), ...(autoEnded ? { autoEnded } : {}), ...(finishLatch ? { finishLatch } : {}), ...(telemetry ? { telemetry } : {}), ...(jumpStart ? { jumpStart } : {}), ...(stewardLog ? { stewardLog } : {}) })
      await writeLatch(null)
      if (env.acRoot && spec.car?.model) await restoreFactorySkins(join(env.acRoot, 'content', 'cars', spec.car.model)).catch(() => {})
      if (spec.tag.kind === 'freeroam') odoCheckpoint.clear() // the miles are in this result now: never counted again
    }
  }
  ipcMain.handle('ac:launch', async (_e, spec: LaunchSpec, preferDirect?: boolean) => {
    if (!isPlainObject(spec) || !isPlainObject(spec.car) || !isPlainObject(spec.track) || !isPlainObject(spec.tag) || typeof spec.car.model !== 'string' || typeof spec.track.folder !== 'string') return { ok: false, error: 'Invalid launch request.' }
    await refreshContentIfStale('before launch')
    const lib = await cars.load()
    const env = harness?.env() ?? await detectEnv(lib.cars, app.getPath('documents'))
    if (env.method === 'unavailable') return { ok: false, error: env.notes.join(' ') }
    const launchCar = lib.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === spec.car.model.toLowerCase() && c.path)
    const launchPath = launchCar?.path || (env.acRoot ? join(env.acRoot, 'content', 'cars', spec.car.model) : '')
    if (launchPath && spec.car.skin && existsSync(launchPath)) {
      try {
        const chosenSkin = spec.car.skin
        const launchSkin = await isolatePlayerSkin(launchPath, chosenSkin)
        if (launchSkin) spec = { ...spec, car: { ...spec.car, skin: launchSkin } }
        await pinCareerSkin(launchPath, chosenSkin)
        log.info('custom skin ready for launch', { car: spec.car.model, skin: spec.car.skin })
      } catch (err) {
        log.info('custom skin launch bake failed', { car: spec.car.model, skin: spec.car.skin, error: (err as Error).message })
        return { ok: false, error: 'Custom colours could not be written to the AC skin before launch.' }
      }
    }
    // v1.5.2 2REAL traffic: re-checked here (the renderer's plan is only a request); anything doubtful = no 2REAL
    let twoRealApplied = false
    const twoBackup = join(dataDir(), '2real-backup')
    if (spec.twoReal) {
      const want = spec.twoReal
      spec = { ...spec, twoReal: undefined }
      const status = await detectTwoReal(env.acRoot, env.docs, spec.track).catch(() => NO_TWO_REAL)
      const ok = settings.twoRealEnabled !== false && want.active === true && want.mode === 'traffic' && (['race', 'stage'].includes(spec.session) || (spec.session === 'freeroam' && spec.tag.kind === 'freeroam' && settings.freeRoamTraffic !== false)) && spec.tag.kind !== 'tryout' && spec.tag.kind !== 'bench' && status.installed && status.modeInstalled && status.csp.present && (status.csp.build == null || status.csp.build >= 3425) && status.trackTraffic === true
      if (ok) {
        try { const w = await applyTwoReal(env.docs, twoBackup, want.settings); spec = { ...spec, twoReal: { active: true, mode: 'traffic', settings: w.settings } }; twoRealApplied = true } catch { /* launch without 2REAL */ }
      }
    }
    // v1.5.6 CSP damage persistence: install / update apps\lua\ApexDamagePersist and write this session's Garage damage before AC starts.
    // When the app will put the real damage on the car, the simulated damage restrictor (v1.5.4) is dropped so it isn't counted twice.
    const csp = harness ? null : await prepareCspDamage(env.acRoot, env.docs, spec).catch(() => null)
    if (!harness && env.acRoot) {
      await ensureStewardsApp(env.acRoot).catch(() => null)
      if (spec.session === 'race') await clearStewardLog(env.docs).catch(() => null)
      const frExtra = (spec as LaunchSpec & { freeRoamKey?: { mapKey?: string; carUid?: string; rivalTargetSec?: number | null; rivalDistanceM?: number | null } }).freeRoamKey
      await prepareCspFreeRoam(env.acRoot, env.docs, spec, frExtra).catch(() => null)
    }
    // v1.5.11: Pure handles career weather (WeatherFX style = Pure, no live controller); the calendar conditions ride in race.ini
    const pure = harness || !spec.conditions || settings.pureWeather === false ? null : await preparePureWeather(env.acRoot, env.docs).catch(() => null)
    // BotMate endurance: check BotMate and CSP, and turn on "get back to the race after going to the pits" (REJOIN) for this session only.
    let botmate: { message: string; rejoin: boolean } | null = null
    let physicsNote = ''
    const botmateEndurance = spec.careerSeries === 'endurance' && !harness
    if (botmateEndurance) {
      const status = await detectBotMate(env.acRoot, env.docs).catch(() => null)
      const pa = await prepareBotMatePhysicsAccess(env.acRoot, env.docs, spec.track).catch(() => null)
      physicsNote = pa?.message ?? 'BotMate physics access could not be set.'
      const rj = await applyEnduranceRejoin(env.docs).catch(() => ({ changed: false, backup: null }))
      botmate = { message: (status ? botMateLaunchMessage(status) : 'BotMate status could not be checked.') + ' ' + physicsNote, rejoin: rj.changed }
    }
    if (csp?.state?.enabled && spec.damagePenaltyPct && spec.player) spec = { ...spec, player: { ...spec.player, restrictorPct: Math.max(0, spec.player.restrictorPct - spec.damagePenaltyPct) }, damagePenaltyPct: undefined }
    syncCrewChiefNames([spec.driverName, ...(Array.isArray(spec.grid) ? spec.grid.map((g) => g?.driverName) : [])])
    try {
      const h = harness ? await harness.launch(spec, env) : await launchAc(spec, env, { dataDir: app.getPath('userData'), openExternal: (u) => shell.openExternal(u), preferDirect })
      enduranceHourly = botmateEndurance && spec.tag.kind === 'weekend' ? new EnduranceHourlyCollector(spec.tag.id) : null
      enduranceSaveAt = Date.now()
      freeRoamOdo = spec.tag.kind === 'freeroam' ? { tagId: spec.tag.id, odo: newOdo(), damage: new DamageTracker() } : null
      if (spec.tag.kind === 'freeroam') { odoCheckpoint.start(spec.tag.id, { mapKey: spec.freeRoamKey?.mapKey ?? null, carUid: spec.freeRoamKey?.carUid ?? null }); odoCheckpoint.flush() }
      // v1.5.33: the try-out is a 5-lap race too; it gets the same finish detection and latch
      const endKind = endKindFor(spec) ?? (spec.tag.kind === 'tryout' && spec.session === 'race' ? 'race' : null)
      await writeLatch(null) // a latch left by an earlier session never applies to this one
      sessionWatch = ['weekend', 'stage', 'cup', 'rival', 'tryout'].includes(spec.tag.kind) ? { tagId: spec.tag.id, kind: spec.tag.kind === 'tryout' ? 'tryout' : spec.session, track: spec.track.folder, car: spec.car.model, targetLaps: spec.laps ?? null, monitor: endKind ? new SessionEndMonitor({ kind: endKind, laps: spec.laps, track: spec.track.folder, car: spec.car.model }) : null, damage: new DamageTracker(), autoEnded: null, finishedReason: null, closing: false, frames: 0, loggedAt: 0, jump: endKind === 'race' && spec.tag.kind !== 'tryout' ? new JumpStartWatch() : null, jumpPhase: null, jumpShown: null, tracker: new LiveRaceTracker(), latch: null, latchVersion: 0, latchSavedAt: 0 } : null
      log.telem('session watch started', { tag: spec.tag.id, kind: spec.tag.kind, session: spec.session, laps: spec.laps ?? null, track: spec.track.folder, endCheck: endKind })
      manager?.setSessionLive(true)
      setContentSessionActive(true)
      spotify?.setSessionRunning(true)
      sessionAudio?.tick().catch(() => {})
      watcher.pause()
      watching = h
      // v1.5.1: the sponsor try-out (and "Re-run benchmark") also benchmarks the PC while AC runs
      const bench = spec.tag.kind === 'tryout' || spec.tag.kind === 'bench' ? await startBench({ id: spec.tag.id, dir: join(dataDir(), 'bench', 'raw'), presentMonPath: settings.presentMonPath, dataDir: dataDir() }).catch(() => null) : null
      // v1.5.2 2REAL: the watcher restores the player's 2REAL settings as soon as AC finishes (before ac:result), tray or not
      const restore = twoRealApplied ? () => restoreTwoReal(env.docs, twoBackup).catch(() => false) : undefined
      watchRace(h, env, bench, restore).catch(() => { restore?.() })
      // v1.5.2: hand the race over to the tray (window destroyed after the renderer reports where it was). Runs after this handler returns.
      setTimeout(() => { raceTray?.begin({ method: h.method, iniPath: h.iniPath, startedAt: h.startedAt, spec, docs: env.docs } as ActiveRace).catch((e) => console.error('[apex] tray hand-off failed:', e)) }, 0)
      return { ok: true, method: h.method, iniPath: h.iniPath, botmate, twoReal: twoRealApplied, cspDamage: csp ? { installed: csp.installed, enabled: !!csp.state?.enabled, error: csp.error ?? null } : null, pure: pure ? { applied: pure.applied, changed: pure.changed } : null }
    } catch (err) { if (twoRealApplied) await restoreTwoReal(env.docs, twoBackup).catch(() => false); if (botmateEndurance) { await restoreEnduranceRejoin(env.docs).catch(() => false); await restoreBotMatePhysicsAccess(env.docs).catch(() => false) } return { ok: false, error: (err as Error).message } }
  })
  // BotMate status for the endurance briefing, and install from the user's own download (BotMate is not bundled).
  ipcMain.handle('botmate:status', async () => {
    const env = harness?.env() ?? await detectEnv((await cars.load()).cars, app.getPath('documents'))
    return detectBotMate(env.acRoot, env.docs).catch(() => null)
  })
  ipcMain.handle('botmate:install', async () => {
    const env = await detectEnv((await cars.load()).cars, app.getPath('documents'))
    if (!env.acRoot) return { ok: false, message: 'Assetto Corsa folder not found. Scan your cars in Settings first.' }
    const r = await dialog.showOpenDialog(win!, { title: 'Choose your BotMate download (.rar, .zip, .7z) or the extracted BotMate folder', properties: ['openFile', 'openDirectory'], filters: [{ name: 'BotMate download', extensions: ['rar', 'zip', '7z'] }] })
    if (r.canceled || !r.filePaths[0]) return { ok: false, message: 'No file chosen.' }
    return installBotMateFrom(r.filePaths[0], env.acRoot, app.getPath('documents'), dataDir()).catch((e) => ({ ok: false, message: (e as Error).message }))
  })
  // v1.5.11 Pure weather status (Settings → Career and the race briefing)
  ipcMain.handle('ac:pureStatus', async () => {
    const env = harness?.env() ?? await detectEnv((await cars.load()).cars, app.getPath('documents'))
    return pureStatus(env.acRoot, env.docs).catch(() => null)
  })
  // v1.5.2 2REAL: install status (+ whether a track layout has a traffic route)
  ipcMain.handle('twoReal:status', async (_e, track?: { folder?: string; layout?: string | null }) => {
    const env = harness?.env() ?? await detectEnv((await cars.load()).cars, app.getPath('documents'))
    return detectTwoReal(env.acRoot, env.docs, isPlainObject(track) ? { folder: typeof track.folder === 'string' ? track.folder : undefined, layout: typeof track.layout === 'string' ? track.layout : null } : undefined).catch(() => NO_TWO_REAL)
  })
  // v1.5.3 Free Roam: is the optional Horizon Life app installed in AC?
  ipcMain.handle('freeRoam:hrlApp', async () => detectHrlApp((await detectEnv((await cars.load()).cars, app.getPath('documents'))).acRoot).catch(() => ({ installed: false, version: null, id: 'HRL_Lods_Protect_V2' })))
  ipcMain.handle('ac:cancelWatch', () => { watching = null; raceTray?.onCancelled(); return true })
  // Manual End asks this before it records a DNF. finishedReason is set when the clock,
  // the laps, or the line under the flag is done, even if the car is not in the pits yet.
  ipcMain.handle('ac:sessionState', () => {
    const w = sessionWatch
    if (!w) return { watching: false, finished: false, finishedReason: null as string | null, frames: 0, waiting: null as string | null }
    const reason = w.finishedReason ?? w.monitor?.state.finishedReason ?? null
    return { watching: true, finished: !!reason, finishedReason: reason, frames: w.frames, waiting: w.monitor?.waiting() ?? null }
  })
  // v1.5.33 telemetry health (Settings → Diagnostics and the status line)
  ipcMain.handle('telemetry:health', () => ({ ...(manager?.healthSnapshot() ?? null), logs: log.dir() }))
  // v1.5.1 benchmark + graphics (bench.ts): nothing is written to AC's cfg until Apply is clicked
  const acDocs = () => join(app.getPath('documents'), 'Assetto Corsa')
  const benchBackups = () => join(dataDir(), 'bench', 'graphics-backups')
  ipcMain.handle('bench:latest', async () => { try { return JSON.parse(await fsp.readFile(join(dataDir(), 'bench', 'bench.json'), 'utf8')) } catch { return { latest: null, history: [] } } })
  ipcMain.handle('bench:graphics', async () => ({ current: await readGraphics(acDocs()), backups: await listGraphicsBackups(benchBackups()), docs: acDocs() }))
  ipcMain.handle('bench:recommend', async (_e, b: BenchResult) => (isPlainObject(b) ? recommendGraphics({ ...b, current: await readGraphics(acDocs()), vr: b.hardware?.vr ?? undefined }) : null))
  ipcMain.handle('bench:apply', async (_e, values: Record<string, string>, label: string) => { if (!isPlainObject(values)) return { ok: false, error: 'Bad values.' }; try { return { ok: true, value: await applyGraphics(acDocs(), benchBackups(), Object.fromEntries(Object.entries(values).filter(([, v]) => typeof v === 'string')), String(label ?? 'Apex preset')) } } catch (err) { return { ok: false, error: (err as Error).message } } })
  ipcMain.handle('bench:revert', async (_e, id?: string) => { try { return { ok: true, value: await revertGraphics(acDocs(), benchBackups(), typeof id === 'string' ? id : undefined) } } catch (err) { return { ok: false, error: (err as Error).message } } })
  // v1.4.2 optional driver photo (picked from disk, copied into the app data folder)
  ipcMain.handle('career:pickDriverPhoto', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Choose a driver photo', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] })
    if (r.canceled || !r.filePaths[0]) return null
    const ext = (r.filePaths[0].split('.').pop() ?? 'jpg').toLowerCase()
    const dest = join(app.getPath('userData'), `driver-photo-${Date.now()}.${ext}`)
    try {
      const st = await fsp.stat(r.filePaths[0])
      if (st.size > 25 * 1024 * 1024) return null // v1.4.3: refuse huge files (a photo, not a video)
      await fsp.copyFile(r.filePaths[0], dest)
    } catch { return null }
    return allowUserImage(dest)
  })
  ipcMain.handle('career:allowDriverPhoto', (_e, p: string) => (typeof p === 'string' && (resolvePath(p).startsWith(resolvePath(app.getPath('userData'))) || resolvePath(p).startsWith(resolvePath(shotsDir()))) && fexists(p) ? allowUserImage(p) : null))
  ipcMain.handle('career:saveDriverShot', async (_e, dataUrl: string) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png')) return null
    const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    const buf = Buffer.from(b64, 'base64')
    if (buf.length < 32 || buf.length > 12 * 1024 * 1024) return null
    await fsp.mkdir(shotsDir(), { recursive: true })
    const dest = join(shotsDir(), `driver-photo-${Date.now()}.png`)
    await fsp.writeFile(dest, buf)
    return allowUserImage(dest)
  })
  // profile
  ipcMain.handle('profile:get', () => store.profile())
  ipcMain.handle('profile:set', async (_e, p: DriverProfile) => { if (!isPlainObject(p)) bad('profile'); await store.saveProfile(p); return p })
  // track library
  ipcMain.handle('tracks:list', () => tracks.load())
  ipcMain.handle('tracks:rescan', () => tracks.rescan(settings.trackFolders ?? []))
  ipcMain.handle('tracks:aiLine', (_e, key: string) => tracks.aiLine(key))
  ipcMain.handle('tracks:outline', (_e, key: string) => tracks.outline(key))
  ipcMain.handle('tracks:rename', (_e, key: string, patch) => (typeof key === 'string' && isPlainObject(patch) ? tracks.rename(key, patch) : null))
  ipcMain.handle('tracks:pickFolder', async (_e, sim: SimId) => {
    const r = await dialog.showOpenDialog(win!, { title: 'Add a track folder', properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    settings = { ...settings, trackFolders: [...(settings.trackFolders ?? []).filter((f) => !(f.sim === sim && f.path === r.filePaths[0])), { sim, path: r.filePaths[0] }] }
    await store.saveSettings(settings)
    return settings
  })
  // car library
  ipcMain.handle('cars:list', () => cars.load())
  ipcMain.handle('cars:rescan', () => cars.rescan(settings.trackFolders ?? []))
  // wheel: AC controls.ini (preview → confirm → backup → write, only while AC is closed)
  ipcMain.handle('wheel:acPreview', (_e, values) => (Array.isArray(values) ? previewAc(values) : bad('values')))
  ipcMain.handle('wheel:acApply', (_e, values) => (Array.isArray(values) ? applyAc(values) : { ok: false, error: 'Invalid values.' }))
  ipcMain.handle('t300:status', () => t300Status())
  ipcMain.handle('t300:set', async (_e, on: unknown) => {
    const r = await setT300Fans(on === true)
    if (r.ok) { settings = { ...settings, t300Fans: r.fans }; await store.saveSettings(settings).catch(() => {}) }
    return r
  })
  // SimHub
  ipcMain.handle('simhub:test', (_e, host: string, port: number) => (typeof host === 'string' && Number.isInteger(+port) && +port > 0 && +port < 65536 ? testSimHub(host, +port) : { ok: false, status: 'error', error: 'Invalid host or port.' }))
  ipcMain.handle('spotify:now', () => spotify?.current() ?? { title: '', artist: '', status: 'unknown', source: 'none' })
  ipcMain.handle('spotify:duck', (_e, on: unknown) => { spotify?.duck(on === true); return true })
  ipcMain.handle('crewchief:status', () => crewChiefStatus(settings.crewChief?.exe))
  ipcMain.handle('crewchief:calibrate', async (_e, game: string) => {
    const id = typeof game === 'string' ? game : ''
    const picked = crewChiefGame(id)
    const env = harness?.env() ?? await detectEnv((await cars.load()).cars, app.getPath('documents')).catch(() => null)
    const installPath = picked?.pathKey === 'acs_install_path' ? env?.acRoot ?? null : null
    const r = calibrateCrewChief(id, { exe: settings.crewChief?.exe, installPath })
    if (r.ok && r.game) {
      settings = { ...settings, crewChief: { ...(settings.crewChief ?? {}), game: r.game, calibrated: true } }
      await store.saveSettings(settings).catch(() => {})
    }
    return r
  })
  ipcMain.handle('voice:clearCache', async () => { await clearVoiceCache(); return true })
  // v1.5.7 ElevenLabs race-engineer voice: permanent on-disk clip cache (repeats = 0 API calls); the key never leaves the main process.
  let eleven: { cache: ElevenVoiceCache; keys: ElevenKeyStore } | null = null
  const el = () => {
    if (!eleven) {
      const base = join(app.getPath('userData'), 'voice')
      const keys = new ElevenKeyStore(join(base, 'eleven-key.bin'), safeStorage)
      // v1.5.36: no fetch is handed to the cache: it can only read clips already on disk (zero runtime ElevenLabs calls)
      eleven = { keys, cache: new ElevenVoiceCache({ dir: join(base, 'elevenlabs'), getKey: () => keys.get() }) }
    }
    return eleven
  }
  const KINDS: ElevenKind[] = ['name', 'phrase', 'line']
  const okText = (t: unknown) => typeof t === 'string' && t.trim().length > 0 && t.length <= 800
  ipcMain.handle('eleven:status', () => ({ hasKey: el().keys.has(), encryption: safeStorage.isEncryptionAvailable(), stats: el().cache.stats() }))
  ipcMain.handle('eleven:setKey', async (_e, key: unknown) => {
    if (typeof key !== 'string') return { ok: false, error: 'No key given.' }
    const r = el().keys.set(key)
    if (!r.ok) return r
    const q = await elevenQuota(key.trim()) // v1.5.36: offline answer only, no request is made
    return q.ok ? { ok: true, tier: q.tier, used: q.used, limit: q.limit } : { ok: true, warning: q.error }
  })
  ipcMain.handle('eleven:clearKey', () => { el().keys.clear(); return true })
  ipcMain.handle('eleven:speak', async (_e, req: { text?: unknown; kind?: unknown }) => {
    if (!isPlainObject(req) || !okText(req.text) || !KINDS.includes(req.kind as ElevenKind)) return null
    const s = elevenSettings(settings)
    const u = elevenUsable(req.kind as ElevenKind, s, el().keys.has())
    if (!u.use) return null
    const r = await el().cache.speak({ text: req.text as string, voiceId: s.voiceId, modelId: s.modelId, settings: s.voice, kind: req.kind as ElevenKind }, { mayCallApi: u.mayCallApi })
    return r.file ? { url: 'apexaudio://clip/?f=' + encodeURIComponent(allowAudio(r.file)), source: r.source } : r.source === 'error' ? { url: null, error: r.error } : null
  })
  ipcMain.handle('eleven:precache', async (_e, items: unknown) => {
    if (!Array.isArray(items)) return bad('items')
    const s = elevenSettings(settings)
    const list = items.slice(0, 400).filter((x) => isPlainObject(x) && okText(x.text) && KINDS.includes(x.kind as ElevenKind)).map((x) => ({ text: (x as { text: string }).text, kind: (x as { kind: ElevenKind }).kind, voiceId: s.voiceId, modelId: s.modelId, settings: s.voice }))
    const r = await el().cache.precache(list, { mayCallApi: el().keys.has() && !s.cacheOnly, onProgress: (done, total) => send('eleven:progress', { done, total }) })
    el().cache.flush()
    return { ...r, stats: el().cache.stats() }
  })
  ipcMain.handle('eleven:clearCache', () => { el().cache.clear(); return el().cache.stats() })

  ipcMain.handle('voice:openPacks', () => shell.openPath(packsDir()))
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, dataDir: dataDir() }))
  ipcMain.handle('app:openData', () => shell.openPath(dataDir()))
  ipcMain.handle('updates:check', async () => checkForUpdates(app.getVersion()))
  ipcMain.handle('app:openExternal', (_e, url: unknown) => {
    if (isSafeExternalUrl(url) || (typeof url === 'string' && isCmInstallUri(url))) { shell.openExternal(url as string).catch(() => {}); return true }
    return false
  })
  // v1.5.2 tray during races
  const trayUi = makeTrayUi({ icon: join(__dirname, '../../resources/icon.png'), onShow: () => { raceTray?.onShow().catch(() => {}) }, onQuit: () => { raceTray?.onQuit().catch(() => app.quit()) } })
  const harness = process.env.APEX_TRAY_HARNESS === '1' ? await import('./trayHarness') : null
  const persistFile = () => join(dataDir(), 'tray-race.json')
  raceTray = new RaceTray({
    settings: () => settings,
    getWindow: () => (win && !win.isDestroyed() ? (win as WinLike) : null),
    createWindow: (o) => createWindow({ ...o, reopen: !o.peek }),
    bringToFront: (w) => bringToFront(w as BrowserWindow),
    requestSnapshot: (w, race) => new Promise((resolve) => {
      const id = randomUUID()
      const t = setTimeout(() => { snapWaiters.delete(id); resolve(null) }, 4000)
      snapWaiters.set(id, (snap) => { clearTimeout(t); snapWaiters.delete(id); resolve(snap as never) })
      ;(w as BrowserWindow).webContents.send('tray:snapshot-request', { id, tagId: race.spec.tag.id, kind: race.spec.tag.kind })
    }),
    sendToWindow: (w, channel, payload) => { if (!w.isDestroyed()) (w as BrowserWindow).webContents.send(channel, payload) },
    ui: trayUi,
    persist: {
      read: async () => { try { return JSON.parse(await fsp.readFile(persistFile(), 'utf8')) as Persisted } catch { return null } },
      write: async (p) => { if (!p) { await fsp.rm(persistFile(), { force: true }); return } await atomicWrite(persistFile(), JSON.stringify(p)) }
    },
    quit: () => app.quit(),
    // v1.5.33: a tasklist hiccup is "maybe running", never "AC has gone"
    isAcRunning: async () => (harness ? harness.acRunning() : (await processState('acs.exe')) !== 'absent' || (await processState('acs_pro.exe')) === 'running'),
    readResult: async (race) => {
      const r = await (harness ? harness.readResult(race) : readRaceOutSettled(race, race.docs, { attempts: 3 }))
      const finishLatch = await readLatch(race.spec.tag.id)
      if (finishLatch) await writeLatch(null)
      // v1.5.33: a Free Roam drive settled after an app restart takes its miles from the checkpoint
      const cp = race.spec.tag.kind === 'freeroam' ? await readOdo() : null
      const freeRoamMetres = cp ? settleMetres(undefined, cp, race.spec.tag.id) : undefined
      if (cp && cp.tagId === race.spec.tag.id) writeOdo(null)
      return { tag: race.spec.tag, method: race.method, result: r?.parsed ?? null, file: r?.file ?? null, crash: r || finishLatch ? null : await crashHint(race.docs, race.startedAt), bench: null, ...(finishLatch ? { autoEnded: finishLatch.reason, finishLatch } : {}), ...(freeRoamMetres != null ? { freeRoamMetres } : {}) }
    },
    resumeWatch: (race) => { watchRace({ method: race.method, iniPath: race.iniPath, startedAt: race.startedAt, spec: race.spec }, { acRoot: null, docs: race.docs, cmExe: null, steamRunning: false, weathers: [], method: race.method, notes: [] }, null).catch(() => {}) },
    log: (m) => console.log(m)
  })
  if (harness) (globalThis as unknown as Record<string, unknown>).__apexRaceTray = raceTray // harness only
  await raceTray.recover().catch((e) => console.error('[apex] tray recovery failed:', e))
  // v1.5.33: a Free Roam checkpoint whose drive is not being resumed by the tray is an orphan: the renderer claims it once
  {
    const cp = await readOdo()
    if (cp && raceTray.race?.spec.tag.id !== cp.tagId) { orphanOdo = cp; log.telem('free roam checkpoint recovered', { tag: cp.tagId, metres: Math.round(cp.metres) }) }
  }
  ipcMain.handle('freeRoam:claimOrphan', () => {
    const cp = orphanOdo
    orphanOdo = null
    if (cp) writeOdo(null)
    return cp
  })
  ipcMain.on('tray:snapshot', (_e, id: string, snap: unknown) => { snapWaiters.get(String(id))?.(isPlainObject(snap) ? snap : null) })
  ipcMain.handle('tray:restore', (e) => (win && e.sender === win.webContents ? raceTray?.takeRestore() ?? null : null))
  ipcMain.handle('tray:ready', async (e) => { if (win && e.sender === win.webContents) await raceTray?.rendererReady(win as WinLike); return true })
  ipcMain.handle('tray:peekInfo', () => {
    const info = raceTray?.info() ?? null
    if (!info) return null
    return { ...info, jump: sessionWatch?.jump?.current ?? null }
  })
  ipcMain.handle('tray:closePeek', () => { raceTray?.closePeek(); return true })
  // v1.5.38: the dashboard renderer reports in once its data has loaded; it keeps music/greeting gated until revealed
  ipcMain.handle('startup:rendererReady', (e) => { if (win && e.sender === win.webContents) { mainWindowRendered = true; maybeAppReady() } return { revealed: startupRevealed } })
  ipcMain.handle('startup:state', () => ({ revealed: startupRevealed }))
  startupStatus(STARTUP_STATUS.dashboard)
  await createWindow({ holdForIntro: startupHeld })
  if (splashAwaitingWindow) {
    // v1.5.38 audit: the reveal already happened while the window was being created; show it, then drop the splash
    const s = splashAwaitingWindow
    splashAwaitingWindow = null
    if (win && !win.isDestroyed()) revealWindowed(win)
    setTimeout(() => s.close(), splashCloseDelay(true) ?? 120)
  }
  warmKokoro()
  // v1.4.4: rescan AC/CM cars and tracks at every start-up (background), then tell the renderer so Career can
  // diff against what it last saw ("New content detected"); then watch content/cars + content/tracks.
  const progress = (message: string, done = false) => { startupStatus(message); send('content:progress', { message, done }) }
  const rescanAll = async (reason: string) => {
    progress('Scanning tracks…')
    await tracks.rescan(settings.trackFolders ?? []).catch(() => null)
    progress('Scanning cars…')
    await cars.load().then(() => cars.rescan(settings.trackFolders ?? [])).catch(() => null)
    const acRoot = acRootFrom((await cars.load()).cars)
    progress('Scanning mods and weather…')
    await scanAcContent(acRoot).catch(() => null)
    cacheWeathers(acRoot, await scanWeathers(acRoot))
    progress('Scanning skins…')
    for (const car of (await cars.load()).cars) if (car.sim === 'ac' && car.path) await listAcSkins(car.id, (await cars.load()).cars).catch(() => [])
    const fp = await contentFingerprint(acRoot)
    await store.writeJson('content-fingerprint.json', fp).catch(() => {})
    send('tracks:changed', null); send('cars:changed', null); send('content:changed', { reason })
    progress('Content scan finished', true)
  }
  const refreshContentIfStale = async (reason: string) => {
    const lib = await cars.load()
    const acRoot = acRootFrom(lib.cars)
    const saved = await store.readJson<ContentFingerprint | null>('content-fingerprint.json', null)
    const now = await contentFingerprint(acRoot)
    if (fingerprintMatches(saved, now) && lib.scannedAt) return
    await rescanAll(reason)
  }
  ipcMain.handle('content:rescan', async () => { await rescanAll('manual rescan'); return true })
  // v1.5 track-pack installer: list packs, show what's inside, then install only the ticked track folders into AC
  let packAbort: AbortController | null = null
  let packScanned = new Set<string>()
  const acTracksDir = async (): Promise<string | null> => {
    const roots = tracks.lib.reports.filter((r) => r.sim === 'ac').flatMap((r) => r.roots).filter((p) => fexists(p))
    const real = roots.find((p) => fexists(join(p, '..', '..', 'acs.exe')))
    if (real ?? roots[0]) return real ?? roots[0]
    const env = await detectEnv((await cars.load()).cars, app.getPath('documents')).catch(() => null)
    return env?.acRoot && fexists(join(env.acRoot, 'content', 'tracks')) ? join(env.acRoot, 'content', 'tracks') : null
  }
  // ── v1.5 "Install trophy models": the original full-detail Meshy downloads → <userData>\trophies\<model>.glb
  const trophyFolders = () => trophyFolderCandidates(app.getPath('desktop'), settings.trophyModelFolder).filter((f) => fexists(f))
  let trophyAbort: AbortController | null = null
  let trophyScanned = new Map<string, TrophyScan['items'][number]>()
  ipcMain.handle('trophies:status', () => trophyStatus(trophyDir()))
  ipcMain.handle('trophies:detect', () => ({ folders: trophyFolders(), saved: settings.trophyModelFolder ?? null, offerDismissed: !!settings.trophyOfferDismissed }))
  ipcMain.handle('trophies:dismissOffer', async () => { settings = { ...settings, trophyOfferDismissed: true }; await store.saveSettings(settings); return true })
  ipcMain.handle('trophies:pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Choose the folder with your original trophy downloads (Meshy .zip files)', defaultPath: trophyFolders()[0] ?? app.getPath('desktop'), properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    settings = { ...settings, trophyModelFolder: r.filePaths[0] }
    await store.saveSettings(settings)
    return r.filePaths[0]
  })
  ipcMain.handle('trophies:scan', async (_e, folders: unknown) => {
    const list = Array.isArray(folders) && folders.every((f) => typeof f === 'string') && folders.length ? (folders as string[]).filter((f) => fexists(f)) : trophyFolders()
    const res = await scanTrophyFolders(list, trophyDir())
    trophyScanned = new Map(res.items.map((i) => [i.source, i]))
    if (list[0] && list[0] !== settings.trophyModelFolder && res.items.length) { settings = { ...settings, trophyModelFolder: list[0] }; await store.saveSettings(settings) }
    return res
  })
  ipcMain.handle('trophies:install', async (_e, sources: unknown, force: unknown) => {
    // only downloads the last scan listed
    if (!Array.isArray(sources) || !sources.every((x) => typeof x === 'string' && trophyScanned.has(x))) return { ok: false, installed: [], skipped: [], errors: [{ file: '', message: 'Invalid install request — scan the folder again.' }], cancelled: false }
    const items = (sources as string[]).map((x) => trophyScanned.get(x)!).filter((i) => force === true || i.state !== 'installed')
    trophyAbort?.abort(); trophyAbort = new AbortController()
    try {
      const res = await installTrophyModels(items, { destDir: trophyDir(), convert: workerConvert, signal: trophyAbort.signal, onProgress: (p) => send('trophies:progress', p) })
      send('trophies:progress', { phase: res.cancelled ? 'cancelled' : 'done', index: items.length, total: items.length, message: res.cancelled ? 'Cancelled — nothing half-installed was left behind.' : res.errors.length ? `Installed ${res.installed.length}, ${res.errors.length} failed.` : `Installed ${res.installed.length} full-detail model${res.installed.length === 1 ? '' : 's'}.` })
      return res
    } finally { trophyAbort = null }
  })
  ipcMain.handle('trophies:cancel', () => { trophyAbort?.abort(); return true })
  ipcMain.handle('trophies:verify', async () => {
    trophyAbort?.abort(); trophyAbort = new AbortController()
    try { return await verifyInstalled(trophyDir(), { signal: trophyAbort.signal, onProgress: (p) => send('trophies:progress', p) }) } finally { trophyAbort = null }
  })
  ipcMain.handle('packs:defaultFolder', () => defaultPacksFolder(app.getPath('desktop'), settings.trackPackFolder))
  ipcMain.handle('packs:pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { title: 'Choose the folder with your track packs (.zip, .7z, .rar)', defaultPath: defaultPacksFolder(app.getPath('desktop'), settings.trackPackFolder) ?? app.getPath('desktop'), properties: ['openDirectory'] })
    if (r.canceled || !r.filePaths[0]) return null
    settings = { ...settings, trackPackFolder: r.filePaths[0] }
    await store.saveSettings(settings)
    return r.filePaths[0]
  })
  ipcMain.handle('packs:scan', async (_e, folder: string) => {
    if (typeof folder !== 'string' || !fexists(folder)) return { error: 'That folder no longer exists.' }
    packAbort?.abort(); packAbort = new AbortController()
    const tracksDir = await acTracksDir()
    const res = await scanPacks(folder, tracksDir, (p) => send('packs:progress', p), packAbort.signal)
    if (!tracksDir) res.tracksDirNote = 'Assetto Corsa content\\tracks wasn\'t found. Scan your tracks in Settings → Track library (or add the AC folder there) first.'
    packScanned = new Set(res.archives.map((a) => a.file))
    if (settings.trackPackFolder !== folder) { settings = { ...settings, trackPackFolder: folder }; await store.saveSettings(settings) }
    return res
  })
  ipcMain.handle('packs:install', async (_e, items: PackInstallItem[]) => {
    // only archives the last scan listed, and plain folder ids (no paths)
    if (!Array.isArray(items) || !items.every((i) => isPlainObject(i) && typeof i.file === 'string' && packScanned.has(i.file) && Array.isArray(i.ids) && i.ids.every((x: unknown) => typeof x === 'string' && /^[^\\/:*?"<>|]+$/.test(x) && x !== '..' && x !== '.')))
      return { ok: false, installed: [], cancelled: false, errors: ['Invalid install request — scan the folder again.'] }
    const tracksDir = await acTracksDir()
    if (!tracksDir) return { ok: false, installed: [], cancelled: false, errors: ['Assetto Corsa content\\tracks wasn\'t found.'] }
    packAbort?.abort(); packAbort = new AbortController()
    watcher.pause()
    try {
      const res = await installPacks(items, { tracksDir, workRoot: join(tracksDir, '..', '..'), signal: packAbort.signal, onProgress: (p) => send('packs:progress', p), logFile: join(dataDir(), 'track-installs.json') })
      send('packs:progress', { phase: 'rescan', message: 'Rescanning tracks…' })
      await rescanAll('track packs installed')
      send('packs:progress', { phase: res.cancelled ? 'cancelled' : 'done', message: res.cancelled ? 'Cancelled — nothing half-installed was left behind in staging.' : 'Installed.' })
      return res
    } finally { watcher.resume(); packAbort = null }
  })
  ipcMain.handle('packs:cancel', () => { packAbort?.abort(); return true })
  const watcher = new ContentWatcher((what) => { if (!contentSessionActive()) rescanAll(`${what.join(' & ')} folder changed`).catch(() => {}) })
  startupStatus(STARTUP_STATUS.content)
  await refreshContentIfStale('start-up').catch(() => {})
  startupStatus('Scanning skins…')
  for (const car of (await cars.load()).cars) if (car.sim === 'ac' && car.path) await listAcSkins(car.id, (await cars.load()).cars).catch(() => [])
  watcher.watch(tracks.lib.reports.filter((r) => r.sim === 'ac').flatMap((r) => r.roots))
  app.on('before-quit', () => watcher.close())
  // v1.5.2 what is paused in tray mode: UI-only streams and idle-time work. NOT paused: telemetry capture, shared memory, driving-time flush, the AC-exit watcher.
  const watchRoots = () => tracks.lib.reports.filter((r) => r.sim === 'ac').flatMap((r) => r.roots)
  raceTray.registerHook({ name: 'telemetry:status broadcast', pause: () => { if (statusTimer) clearInterval(statusTimer); statusTimer = null }, resume: () => { if (!statusTimer) statusTimer = setInterval(() => send('telemetry:status', manager?.statuses()), 1000) } })
  raceTray.registerHook({ name: 'AC content folder watchers', pause: () => watcher.close(), resume: () => { watcher.watch(watchRoots()) } })
  raceTray.registerHook({ name: 'Kokoro TTS worker', pause: () => stopKokoro(), resume: () => warmKokoro() })
  // release-demo: recorded narration/effects stop at once before the window goes (the renderer also ducks on acLaunch);
  // nothing to resume here: the reopened window (?reopen=tray) starts quiet and doesn't re-announce its screen
  raceTray.registerHook({ name: 'voiceover narration', pause: () => { if (win && !win.isDestroyed()) win.webContents.send('voiceover:stop') }, resume: () => {} })

  // Content scans finish before the dashboard is revealed.
  mainInitDone = true
  maybeAppReady()
})

let flushing: Promise<void> | null = null
async function flushDriving() {
  if (!manager?.driving.hasPending()) return
  if (flushing) return flushing
  flushing = (async () => {
    const add = manager!.driving.drain()
    const list = Object.entries(add).map(([day, seconds]) => ({ day, seconds }))
    if (!list.length) return
    const p = await store.addDrivingTime(list)
    send('progress:changed', p)
  })().finally(() => { flushing = null })
  return flushing
}

app.on('window-all-closed', () => { if (startupHeld || splashAwaitingWindow) return; /* v1.5.38: the splash closed before the dashboard was created */ if (raceTray?.keepAlive()) return; manager?.stop(); stopKokoro(); app.quit() })
let quitFlushed = false
let quitAutosaved = false
app.on('before-quit', (e) => {
  try { odoCheckpoint.flush() } catch { /* best effort */ } // v1.5.33: a tray quit mid-drive keeps the miles
  try { flushLogs() } catch { /* best effort */ }
  raceTray?.flushForQuit().catch(() => {}) // a race still running keeps its hand-off record so the next start can settle it
  // v1.5.1: autosave the career on quit (Settings → Career autosave)
  if (!quitAutosaved && slotStore && settings?.careerAutosave !== false) {
    e.preventDefault(); quitAutosaved = true
    Promise.all([store.career(), store.profile()]).then(([c, p]) => slotStore.autosave(c, { driverName: p.name || settings.driverName || 'Driver', reason: 'quit' })).catch(() => {}).finally(() => app.quit())
    return
  }
  // v1.4.4: save a session still being recorded (its last completed lap included)
  if (!quitFlushed && manager?.currentSession()) {
    e.preventDefault(); quitFlushed = true
    const s = manager.flush()
    Promise.all([s && s.laps.length ? store.saveSession(s) : null, flushDriving()]).catch(() => {}).finally(() => app.quit())
    return
  }
  if (quitFlushed || !manager?.driving.hasPending()) return
  e.preventDefault()
  quitFlushed = true
  flushDriving().catch(() => {}).finally(() => app.quit())
})
