// Core data model shared by main process, renderer and tests.

export type SimId =
  | 'iracing' | 'acc' | 'ac' | 'rf2' | 'lmu' | 'ams2' | 'pcars2'
  | 'f1' | 'forza' | 'gt7' | 'beamng' | 'dirt' | 'demo' | 'ibt' | 'simhub'

export type VoiceEngine = 'kokoro' | 'piper' | 'system'
export type PiperVoiceRawId = 'en_GB-cori-high' | 'en_GB-northern_english_male-medium' | 'en_GB-alan-medium' | 'en_GB-alba-medium' | 'en_GB-jenny_dioco-medium'
export type KokoroVoiceId = 'bf_emma' | 'bf_isabella' | 'bf_alice' | 'bf_lily' | 'bm_george' | 'bm_lewis' | 'bm_daniel' | 'bm_fable'

/** One normalised telemetry frame, the common output of every adapter. */
/** Weather/track conditions as published by the sim (never inferred). */
export interface SimWeather {
  /** 0..1 rain intensity (ACC rainIntensity/5, AMS2 mRainDensity, rF2/LMU mRaining). */
  rain: number
  /** 0..1 track wetness where published (rF2/LMU mAvgPathWetness; ACC from trackGripStatus damp=0.5, wet=0.8, flooded=1). */
  wetness?: number
  /** ACC track grip status label (green, fast, optimum, greasy, damp, wet, flooded). */
  grip?: string
  airTemp?: number
  trackTemp?: number
  /** Which shared-memory fields this came from (shown in the UI). */
  source: string
}

export interface TelemetryFrame {
  sim: SimId
  /** Seconds, monotonic within a session (sim clock where available). */
  time: number
  /** m/s */
  speed: number
  /** 0..1 */
  throttle: number
  /** 0..1 */
  brake: number
  /** 0..1 pedal (1 = pressed / disengaged) */
  clutch: number
  /** -1 (full left) .. 1 (full right), normalised */
  steer: number
  /** -1 reverse, 0 neutral, 1.. forward */
  gear: number
  rpm: number
  maxRpm?: number
  /** Metres from start/finish line on the current lap */
  lapDist: number
  /** 0..1 fraction of lap, if known */
  lapPct?: number
  trackLength?: number
  lap: number
  /** Current lap elapsed seconds */
  lapTime?: number
  lastLapTime?: number
  bestLapTime?: number
  sector?: number
  /** World position, metres, where available */
  x?: number
  y?: number
  z?: number
  /** heading/yaw radians (used to reconstruct a map when XYZ is missing) */
  yaw?: number
  /** True when the sim reports paused / loading / not on track (used to exclude time from attendance). */
  paused?: boolean
  latG?: number
  lonG?: number
  /** FL, FR, RL, RR celsius */
  tyreTemp?: [number, number, number, number]
  /** FL, FR, RL, RR 0..1 remaining-wear fraction (1 = new) */
  tyreWear?: [number, number, number, number]
  fuel?: number
  fuelCapacity?: number
  /** max front wheel lock indicator 0..1 */
  lockup?: number
  /** max driven wheel spin indicator 0..1 */
  wheelspin?: number
  absActive?: boolean
  tcActive?: boolean
  inPit?: boolean
  lapInvalid?: boolean
  track?: string
  /** Track layout/config when the sim reports one separately. */
  trackConfig?: string
  car?: string
  /** Game name when the frame arrived through SimHub. */
  game?: string
  /** The adapter's `lap` is the sim's own lap counter and `lastLapTime` its official lap time. */
  officialLaps?: boolean
  /** Sim's time for the sector just completed (seconds), e.g. AC/ACC lastSectorTime. */
  lastSectorTime?: number
  /** Number of timing sectors the sim uses on this track. */
  sectorCount?: number
  /** FFB output -1..1 (|1| = clipping) where the sim exposes it. */
  ffb?: number
  /** Weather/conditions, only for sims that publish them (ACC, AMS2, rF2/LMU). */
  weather?: SimWeather
  /** Wheels outside track limits (AC/ACC physics numberOfTyresOut). */
  wheelsOut?: number
  /** v1.4.4 AC/ACC graphics: session type (AC: 0 practice, 1 qualify, 2 race, 3 hotlap, 4 time attack, …) */
  simSession?: number
  /** v1.4.4: seconds left in a timed session (counts down; jumps back up on a restart) */
  sessionTimeLeft?: number
  /** v1.4.4: metres driven this session (resets on a restart) */
  distanceTraveled?: number
  /** v1.5.4 AC/ACC physics carDamage[5]: front, rear, left, right, centre (raw sim units) */
  carDamage?: number[]
  /** v1.5.4 AC graphics numberOfLaps: race length in laps (0 = timed session) */
  numberOfLaps?: number
  /** v1.5.4 AC graphics isInPitLane */
  inPitLane?: boolean
  /** v1.5.4 AC graphics flag (5 = chequered) */
  flag?: number
  /** v1.5.4 AC graphics status (0 off, 1 replay, 2 live, 3 pause) */
  simStatus?: number
  /** AC graphics penaltyTime: seconds left on the current penalty, when the sim publishes it. */
  penaltyTime?: number
  // ── v1.5.33 coaching channels (AC/ACC shared memory; undefined when the sim does not publish them) ──
  /** Vertical G (AC physics accG[1]). */
  vertG?: number
  /** World velocity vector m/s (AC physics velocity[3]), axes as published by the sim. */
  velocity?: [number, number, number]
  /** Car-local velocity m/s (x lateral, y vertical, z forward) where published. */
  localVelocity?: [number, number, number]
  /** Car-local angular velocity rad/s (pitch, yaw, roll rates). */
  angularVelocity?: [number, number, number]
  /** Body pitch and roll, radians. */
  pitch?: number
  roll?: number
  /** Body slip angle, degrees: the angle between where the car points and where it travels. */
  slipAngle?: number
  /** Per wheel FL, FR, RL, RR. */
  wheelSlip?: [number, number, number, number]
  slipRatio?: [number, number, number, number]
  wheelSlipAngle?: [number, number, number, number]
  /** Vertical load per wheel, N. */
  wheelLoad?: [number, number, number, number]
  /** Tyre pressure, psi. */
  tyrePressure?: [number, number, number, number]
  /** Tread surface temperatures: inner, middle, outer, °C. */
  tyreTempInner?: [number, number, number, number]
  tyreTempMiddle?: [number, number, number, number]
  tyreTempOuter?: [number, number, number, number]
  /** Raw tyre wear as the sim publishes it (AC: 100 = new). tyreWear above is 0..1. */
  tyreWearRaw?: [number, number, number, number]
  /** Tyre dirt level 0..5 (AC). */
  tyreDirt?: [number, number, number, number]
  tyreCompound?: string
  /** Brake disc temperature, °C. */
  brakeTemp?: [number, number, number, number]
  /** Suspension travel, metres. */
  suspensionTravel?: [number, number, number, number]
  /** Ride height front, rear, metres. */
  rideHeight?: [number, number]
  turboBoost?: number
  drs?: number
  drsAvailable?: boolean
  drsEnabled?: boolean
  kersCharge?: number
  kersInput?: number
  ersRecoveryLevel?: number
  ersPowerLevel?: number
  ersCharging?: boolean
  pitLimiter?: boolean
  /** Driver aid levels as set (AC physics tc/abs are the in-car setting, not activity). */
  tcLevel?: number
  absLevel?: number
  brakeBias?: number
  /** Race position (1 = leader) and cars in the session. */
  position?: number
  numCars?: number
  /** Track grip 0..1 (AC graphics surfaceGrip). */
  surfaceGrip?: number
  windSpeed?: number
  windDirection?: number
  /** AC static isTimedRace / hasExtraLap. */
  isTimedRace?: boolean
  hasExtraLap?: boolean
  /** Physics packet counter, used for stale-data detection. */
  packetId?: number
  /** Graphics packet counter. */
  graphicsPacketId?: number
  /** Number of sectors and the current split (ms) where published. */
  splitTime?: number
  /** Live delta to the best lap, seconds (ACC iDeltaLapTime). */
  deltaLap?: number
  /** Penalties enabled for this session (AC static). */
  penaltiesEnabled?: boolean
  /** Driver name the sim publishes (AC static playerName + surname). */
  playerName?: string
  carSkin?: string
  /** Ambient and track temperature, °C (AC physics airTemp / roadTemp). */
  airTemp?: number
  trackTemp?: number
  /** AC physics isAIControlled (int32, offset 416): true while an AI / BotMate drives the player's car. */
  aiControlled?: boolean
}

/** Columnar (struct-of-arrays) lap trace, compact for storage and fast for charts. */
export interface LapTrace {
  d: number[]      // lap distance m
  t: number[]      // time into lap s
  speed: number[]  // m/s
  throttle: number[]
  brake: number[]
  steer: number[]
  gear: number[]
  rpm: number[]
  x: number[]
  y: number[]
  lockup?: number[]
  wheelspin?: number[]
  latG?: number[]
  lonG?: number[]
  /** FFB output sent to the wheel, -1..1 (|1| = clipping): AC/ACC finalFF, iRacing SteeringWheelPctTorqueSign */
  ffb?: number[]
  /** v1.5.33 extra coaching channels (filled where the sim publishes them; NaN where a sample had none). */
  clutch?: number[]
  abs?: number[]
  tc?: number[]
  vertG?: number[]
  slipAngle?: number[]
}

/** v1.5.33 per-lap summary of the coaching channels (only fields the sim published are present). */
export interface LapStats {
  samples: number
  maxSpeed?: number
  avgSpeed?: number
  fullThrottlePct?: number
  brakingPct?: number
  coastingPct?: number
  absActivePct?: number
  tcActivePct?: number
  maxLatG?: number
  maxLonG?: number
  maxBrakeG?: number
  gearChanges?: number
  tyreTempAvg?: [number, number, number, number]
  tyreTempMax?: [number, number, number, number]
  tyreTempInner?: [number, number, number, number]
  tyreTempMiddle?: [number, number, number, number]
  tyreTempOuter?: [number, number, number, number]
  tyrePressureAvg?: [number, number, number, number]
  tyrePressureMax?: [number, number, number, number]
  brakeTempMax?: [number, number, number, number]
  brakeTempAvg?: [number, number, number, number]
  wheelSlipMax?: [number, number, number, number]
  wearStart?: [number, number, number, number]
  wearEnd?: [number, number, number, number]
  fuelStart?: number
  fuelEnd?: number
  damageEnd?: number[]
  positionStart?: number
  positionEnd?: number
  wheelsOutSamples?: number
  pitLimiterUsed?: boolean
  compound?: string
  maxSlipAngle?: number
  surfaceGrip?: number
  airTemp?: number
  trackTemp?: number
}

export interface Lap {
  id: string
  number: number
  time: number
  sectors: number[]
  valid: boolean
  trace: LapTrace
  fuelUsed?: number
  tyreTempAvg?: [number, number, number, number]
  tyreWearEnd?: [number, number, number, number]
  /** 'out' = left the pits / recording joined mid-lap; 'in' = ended in the pits. Neither counts as a timed lap. */
  kind?: 'timed' | 'out' | 'in'
  /**
   * Where the lap time came from: 'official' = the sim's own last-lap time (AC/ACC iLastTime, iRacing
   * LapLastLapTime, rF2/LMU mLastLapTime, AMS2 mLastLapTime, SimHub LastLapTime …); 'estimated' = Apex's
   * own clock between lap-counter increments; 'unreliable' = could not be verified (excluded from bests).
   */
  timing?: 'official' | 'estimated' | 'unreliable'
  /** The recorded samples don't span the official lap (gaps, spline jumps): the trace is partial. */
  traceMismatch?: boolean
  /** 'sim' = the sim's own split times; 'estimated' = cut from the trace by distance. */
  sectorSource?: 'sim' | 'estimated'
  /** Human-readable reason when timing/trace was flagged. */
  timingNote?: string
  /** Conditions over the lap, only when the sim published weather (see SimWeather). */
  conditions?: { rainMax: number; rainMin: number; wetMax?: number; wetMin?: number; grip?: string[]; source: string }
  /** Most wheels outside track limits at any point (AC/ACC numberOfTyresOut). */
  maxWheelsOut?: number
  /** v1.4.4: why this lap doesn't count as a timed lap (out/in-lap, invalid, unreliable timing). */
  exclusion?: string
  /** v1.5.33: coaching channel summary for the lap. */
  stats?: LapStats
  /** v1.5.33: the trace was thinned to stay inside the sample cap (very long laps / free roam). */
  traceDecimated?: boolean
  /** Endurance: the AI teammate (BotMate, isAIControlled) drove most of this lap. */
  aiDriven?: boolean
}

export type SessionType = 'practice' | 'qualifying' | 'race' | 'drill' | 'hotlap'

export interface Session {
  id: string
  sim: SimId
  track: string
  trackId?: string
  trackLength: number
  car: string
  type: SessionType
  date: string // ISO
  laps: Lap[]
  /** Optional drill id this session was run for */
  drillId?: string
  notes?: string
  demo?: boolean
  /** Track-library key this session was matched to (see shared/tracklib). */
  trackKey?: string
  /** For sessions received through SimHub: the game SimHub reported. */
  game?: string
  /** Best lap as reported by the sim itself (AC/ACC iBestTime etc.), seconds. */
  simBestLap?: number
  /** The sim's lap-distance/position channel jumped (e.g. a mod track's broken AI spline). */
  splineUnreliable?: boolean
  /** 2 = laps cut by the sim's own lap counter and timed by the sim (v1.2.0+). */
  timingVersion?: number
}

export interface SessionSummary {
  id: string
  sim: SimId
  track: string
  car: string
  type: SessionType
  date: string
  lapCount: number
  trackKey?: string
  /** Seat time in seconds (sum of recorded lap times). */
  seatTime?: number
  bestLap: number | null
  theoreticalBest: number | null
  consistency: number | null
  demo?: boolean
}

export interface ConnectorStatus {
  id: SimId
  name: string
  kind: 'shared-memory' | 'udp' | 'file' | 'demo' | 'http'
  state: 'idle' | 'listening' | 'connected' | 'unsupported' | 'error'
  detail?: string
  port?: number
  /** For SimHub: the game currently reported. */
  game?: string
}

export interface Settings {
  units: 'metric' | 'imperial'
  llm: { enabled: boolean; baseUrl: string; apiKey: string; model: string }
  voice: {
    menuNarration: boolean   // speak screens, menus and buttons as you navigate
    coachVoice: boolean      // speak coaching debriefs and live callouts
    volume: number           // 0..1
    rate: number             // 0.8..1.6 (default 1.2)
    engine: VoiceEngine      // preferred engine; falls back down the chain automatically
    kokoroVoice: KokoroVoiceId
    piperVoice: PiperVoiceRawId
    /** Narrator chosen in Profile Settings: { engine, rawId }. Kept in sync with engine/kokoroVoice/piperVoice. */
    narrator?: { engine: 'kokoro' | 'piper'; rawId: string }
    pack: string             // voice pack id ('default' = built-in voice)
    nudges: boolean          // attendance reminders and encouragement
    /** v1.4.4: context-aware delivery (excited for a PB/win, calm coaching, urgent warnings) */
    expressiveness?: 'off' | 'natural' | 'lively'
    /** v1.4.4: room sound on coach/menu lines (spotter calls stay dry) */
    reverb?: 'off' | 'subtle' | 'arena'
  }
  simhub: { enabled: boolean; host: string; port: number; rateHz: number }
  /** Extra folders the track scanner should look in (e.g. a second Steam library or a mods folder). */
  trackFolders: { sim: SimId; path: string }[]
  /** v1.5: last folder the track-pack installer read (.zip/.7z/.rar packs). */
  trackPackFolder?: string
  /** v1.5: last folder the full-detail trophy models were installed from (the Meshy downloads). */
  trophyModelFolder?: string
  /** v1.5: the Trophy Room's first-open offer to install the full-detail models was dismissed ("Not now"). */
  trophyOfferDismissed?: boolean
  liveCallouts: boolean
  autoDetect: boolean
  ports: { f1: number; forza: number; gt7: number; outgauge: number; dirt: number }
  gt7Ip: string
  driverName: string
  programmeStart: string // ISO date
  reducedMotion: boolean
  /** v1.5.38: play Liam's intro video on a cold start (Settings → General). Missing = on. Reduce motion shows a static card instead. */
  startupIntro?: boolean
  /** v1.4.3: minutes of connected driving before a break reminder (0 = off) */
  breakReminderMin?: number
  /** Career tutorial outcome: set when the guided tour is finished or skipped, so it only auto-starts once. */
  careerTutorial?: 'completed' | 'skipped'
  /** v1.5.1 career autosave (after race settlement, purchase/sale, and on quit). Missing = on. */
  careerAutosave?: boolean
  /** Practice length in minutes for career launches in Assetto Corsa. Missing = 25. Races stay lap-based. */
  careerPracticeMin?: number
  /** Qualifying length in minutes for career launches. Missing = 25. Races stay lap-based. */
  careerQualifyingMin?: number
  /** v1.5.1 benchmark: path to PresentMon (frame times). Missing = look on PATH and in common folders. */
  presentMonPath?: string
  /** v1.5.1 benchmark: headset refresh rate (Hz) when SteamVR's settings don't say. */
  vrRefreshHz?: number
  /** v1.5.2 fair grids (Settings → Career): AI cars are picked within a tight performance-index band and evened with ballast/restrictor. Missing = on, ±4%, both levers, player car untouched. */
  careerBalance?: { enabled?: boolean; tolerancePct?: number; ballast?: boolean; restrictor?: boolean; equalisePlayer?: boolean }
  /** v1.5.2 Clubman Cup options (Settings → Career): invitations on/off (default on) and skin policy (default varied). */
  clubmanCup?: { invites?: boolean; skins?: 'varied' | 'identical' }
  /** v1.5.11 Pure handles career weather: select Pure as the CSP WeatherFX style before career launches (seasonal, calendar-matched, never live). Missing = on. */
  pureWeather?: boolean
  /** v1.5.2 2REAL Traffic integration in career races (street/rally rounds whose track has a traffic route). Missing = on. */
  twoRealEnabled?: boolean
  /** v1.5.3 2REAL traffic in Free Roam drives (needs twoRealEnabled too). Missing = on. */
  freeRoamTraffic?: boolean
  /** v1.5.3 count Free Roam miles toward career milestones. Missing = on. */
  freeRoamMiles?: boolean
  /** v1.5.2 pre-recorded ElevenLabs narration + sound effects (missing = defaults in shared/voice/voiceover.ts). */
  voiceover?: Partial<import('./voice/voiceover').VoiceoverSettings>
  /** v1.5.7 ElevenLabs race-engineer voice (key kept in the OS key store, clips cached on disk). Missing = defaults in shared/voice/eleven.ts. */
  eleven?: Partial<import('./voice/eleven').ElevenSettings>
  /** 1.5.0-demo soundtrack (music by Dj Ap3Xxx) in menus and career screens (missing = defaults in shared/soundtrack.ts). */
  soundtrack?: Partial<import('./soundtrack').SoundtrackSettings>
  /** v1.5.2 Settings → Career / Performance: minimise Apex to the system tray (renderer destroyed) while an AC race runs. Missing = on. */
  trayDuringRaces?: boolean
  /** v1.5.2: reopen the window (on the results screen) when the race finishes. Missing = on. When off, results wait until Show Apex Coach is clicked. */
  trayReopen?: boolean
  /** Settings → Crew Chief: last simulator chosen for the Calibrate button. Once calibrated, Crew Chief starts with Apex. */
  crewChief?: { game?: string; exe?: string; calibrated?: boolean; boost?: number }
  /** Engine volume while a session runs. Spotify and Crew Chief are raised to 100% once; SpotWheel can still change Spotify. */
  engineVolume?: number
  /** Garage → Wheel: T300 internal fans. Missing = off (automatic). */
  t300Fans?: 'on' | 'off'
  /** Phase 2 (B2): optional looping ambient paddock bed (Settings → Career → Audio). Missing = on at 25%, silent until Liam's file is installed. */
  paddockAmbient?: Partial<import('./voice/paddockAmbient').PaddockAmbientSettings>
  /** Phase 3 (C1): setup wizard state (completed / skipped, the Assetto Corsa folder chosen by hand, last check). */
  setup?: Partial<import('./setup/wizard').SetupState>
  /** Windowed, windowed borderless, or exclusive fullscreen. Missing = borderless. */
  displayMode?: import('./displayMode').DisplayMode
  /** Last normal window rectangle, restored when leaving borderless or fullscreen. */
  windowedBounds?: import('./displayMode').WindowedBounds
}

export const DEFAULT_SETTINGS: Settings = {
  units: 'metric',
  llm: { enabled: false, baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
  voice: { menuNarration: true, coachVoice: true, volume: 1, rate: 1.2, engine: 'kokoro', kokoroVoice: 'bf_emma', piperVoice: 'en_GB-cori-high', pack: 'default', nudges: true, expressiveness: 'natural', reverb: 'subtle' },
  simhub: { enabled: true, host: '127.0.0.1', port: 8888, rateHz: 30 },
  trackFolders: [],
  liveCallouts: true,
  autoDetect: true,
  ports: { f1: 20777, forza: 5300, gt7: 33740, outgauge: 4444, dirt: 20778 },
  gt7Ip: '192.168.1.50',
  driverName: 'Driver',
  programmeStart: new Date().toISOString(),
  reducedMotion: false,
  breakReminderMin: 60
}

export interface DrillResult {
  drillId: string
  sessionId: string
  date: string
  passed: boolean
  value: number
  target: number
  detail: string
}

export interface Progress {
  completedLessons: string[]
  drillResults: DrillResult[]
  goals: Goal[]
  achievements: string[]
  plan: PlanItem[]
  /** @deprecated v1.1 app-open days; no longer attendance (see legacyLogins). */
  /** @deprecated v1.1 app-open days; no longer counted. Kept as legacyLogins after migration. */
  logins?: string[]
  legacyLogins?: string[]
  /** Local day (YYYY-MM-DD) -> seconds a sim was connected and sending live telemetry (demo excluded). */
  driving?: Record<string, number>
  drivingMigrated?: boolean
  /** Quiz answers: lesson id -> correct? */
  quizzes?: Record<string, boolean>
  /** v1.5.36 Apex Motorsport Academy: module exam results (by month), pre-drive checklist ticks (by week id), graduation date */
  academy?: import('./programme/academy').AcademyProgress
  /** Car Mechanics explainers marked as learned (system ids). */
  mechanicsLearned?: string[]
  /** Programme videos marked watched (YouTube ids). */
  watchedVideos?: string[]
  /** Programme rewards already paid into career (stable ids). */
  programmePaid?: string[]
}

export type LearningLevel = 'casual' | 'semipro' | 'pro'
export type Discipline = 'gt' | 'formula' | 'prototype' | 'touring' | 'rally' | 'oval' | 'drift' | 'endurance'
export type InputDevice = 'wheel-dd' | 'wheel-belt' | 'wheel-gear' | 'pad'

export interface DriverProfile {
  created: string
  onboarded: boolean
  name: string
  nickname?: string
  /** Up to 3 characters shown in the avatar when no photo is set. */
  initials: string
  avatarColour: string
  /** Optional photo as a data: URL (kept locally). */
  avatarImage?: string
  /** ISO 3166-1 alpha-2 code, e.g. "GB". */
  nationality: string
  sims: SimId[]
  rig: { input: InputDevice; wheel?: string; pedals?: string; loadCell: boolean; screens: 'single' | 'ultrawide' | 'triple' | 'vr' | 'tv' }
  disciplines: Discipline[]
  experience: 'none' | 'casual' | 'some-racing'
  level: LearningLevel
  goals: string[]
  targetLicence?: string
  bio?: string
  /** Narrator / system voice chosen in Profile Settings ({ engine, rawId }). Loaded on startup and synced with Settings → Voice. */
  narrator?: { engine: 'kokoro' | 'piper'; rawId: string }
  /** Wheel & FFB profile (Garage → Wheel & pedals). */
  wheel?: import('./wheel').WheelProfile
}

export const DEFAULT_PROFILE: DriverProfile = {
  created: new Date().toISOString(),
  onboarded: false,
  name: '',
  initials: '',
  avatarColour: '#ff2d55',
  nationality: '',
  sims: [],
  rig: { input: 'wheel-belt', loadCell: false, screens: 'single' },
  disciplines: ['gt'],
  experience: 'none',
  level: 'semipro',
  goals: []
}

export interface Goal {
  id: string
  title: string
  kind: 'laptime' | 'irating' | 'licence' | 'consistency' | 'custom'
  target: string
  due?: string
  done: boolean
  created: string
}

export interface PlanItem {
  id: string
  day: number // 0=Mon
  title: string
  minutes: number
  drillId?: string
  done?: boolean
}
