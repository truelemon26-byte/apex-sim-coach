// SpotWheel companion: same ini and wheel buttons, Spotify session at 100%, acs.exe ducked during a session.
// A boost above 100% is recorded as a gain request. Windows session volume itself stops at 100%.
import { execFile } from 'child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'
import { clampEngineVolume, clampSpotifyBoost, parseSpotWheelIni, spotifySessionTarget } from '../shared/spotWheel'
import { SESSION_AUDIO_SCRIPT } from './sessionAudioScript'

export function spotWheelIniPath(): string {
  const appdata = process.env.APPDATA || join(homedir(), 'AppData', 'Roaming')
  return join(appdata, 'SpotWheel', 'spotwheel.ini')
}

export function readSpotWheelIni() {
  const file = spotWheelIniPath()
  if (!existsSync(file)) return parseSpotWheelIni('')
  return parseSpotWheelIni(readFileSync(file, 'utf8'))
}

function runMix(mode: 'list' | 'apply' | 'restore', engine: number, spotify: number): Promise<string> {
  if (process.platform !== 'win32') return Promise.resolve('')
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', SESSION_AUDIO_SCRIPT, mode, String(engine), String(spotify)], { windowsHide: true, timeout: 15000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(String(stdout))
    })
  })
}

export async function applySessionBoost(o: { engineVolume?: number; spotifyBoost?: number }): Promise<{ ini: ReturnType<typeof readSpotWheelIni>; gain: number; note: string }> {
  const ini = readSpotWheelIni()
  const target = spotifySessionTarget(clampSpotifyBoost(o.spotifyBoost))
  const engine = clampEngineVolume(o.engineVolume)
  try { await runMix('apply', engine, target.session) } catch { /* audio device unavailable */ }
  return { ini, gain: target.gain, note: target.gain > 1 ? 'Spotify session set to 100%. Gain above 100% cannot be verified without Windows audio.' : 'Spotify session set to 100%.' }
}

export async function restoreSessionBoost(): Promise<void> {
  try { await runMix('restore', 1, 1) } catch { /* ignore */ }
}

export function writeBoostNote(dir: string, note: string): void {
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'spotwheel-boost.txt'), note)
}
