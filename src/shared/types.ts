// Core data model shared by main process, renderer and tests.

export type SimId =
  | 'iracing' | 'acc' | 'ac' | 'rf2' | 'lmu' | 'ams2' | 'pcars2'
  | 'f1' | 'forza' | 'gt7' | 'beamng' | 'dirt' | 'demo' | 'ibt'

/** One normalised telemetry frame, the common output of every adapter. */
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
  car?: string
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
}

export interface SessionSummary {
  id: string
  sim: SimId
  track: string
  car: string
  type: SessionType
  date: string
  lapCount: number
  bestLap: number | null
  theoreticalBest: number | null
  consistency: number | null
  demo?: boolean
}

export interface ConnectorStatus {
  id: SimId
  name: string
  kind: 'shared-memory' | 'udp' | 'file' | 'demo'
  state: 'idle' | 'listening' | 'connected' | 'unsupported' | 'error'
  detail?: string
  port?: number
}

export interface Settings {
  units: 'metric' | 'imperial'
  llm: { enabled: boolean; baseUrl: string; apiKey: string; model: string }
  voice: {
    menuNarration: boolean   // speak screens, menus and buttons as you navigate
    coachVoice: boolean      // speak coaching debriefs and live callouts
    volume: number           // 0..1
    rate: number             // 0.7..1.4
    piperVoice: 'cori' | 'northern_male'
    pack: string             // voice pack id ('default' = Piper British voice)
  }
  liveCallouts: boolean
  autoDetect: boolean
  ports: { f1: number; forza: number; gt7: number; outgauge: number; dirt: number }
  gt7Ip: string
  driverName: string
  programmeStart: string // ISO date
  reducedMotion: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  units: 'metric',
  llm: { enabled: false, baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
  voice: { menuNarration: true, coachVoice: true, volume: 0.85, rate: 1.0, piperVoice: 'cori', pack: 'default' },
  liveCallouts: true,
  autoDetect: true,
  ports: { f1: 20777, forza: 5300, gt7: 33740, outgauge: 4444, dirt: 20778 },
  gt7Ip: '192.168.1.50',
  driverName: 'Liam',
  programmeStart: new Date().toISOString(),
  reducedMotion: false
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
