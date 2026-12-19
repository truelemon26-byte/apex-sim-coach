// Applies the in-session mix through the Windows Core Audio session API.
import { execFile } from 'child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import {
  clampEngineVolume, emptyMixMemory, parseMixMemory, planSessionMix, planSessionRestore,
  type AudioSession, type MixMemory, type VolumeWrite
} from '../shared/sessionAudio'
import { SESSION_AUDIO_SCRIPT } from './sessionAudioScript'

export interface SessionAudioBackend {
  list(): Promise<AudioSession[]>
  write(writes: VolumeWrite[]): Promise<void>
}

export interface SessionAudioStore {
  read(): MixMemory | null
  write(memory: MixMemory | null): void
}

export function parseSessionList(text: string): AudioSession[] {
  const out: AudioSession[] = []
  for (const line of text.split(/\r?\n/)) {
    const [pidText, exe, volumeText] = line.split('|')
    const pid = Number(pidText)
    const volume = Number(volumeText)
    if (!Number.isInteger(pid) || pid <= 0 || !exe || !Number.isFinite(volume)) continue
    out.push({ pid, exe: exe.trim(), volume })
  }
  return out
}

function runPowerShell(script: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { windowsHide: true, timeout: 12000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(String(stdout ?? ''))
    })
  })
}

export function windowsSessionBackend(dir: string): SessionAudioBackend | null {
  if (process.platform !== 'win32') return null
  const script = join(dir, 'session-audio.ps1')
  const ensure = () => {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    if (!existsSync(script) || readFileSync(script, 'utf8') !== SESSION_AUDIO_SCRIPT) writeFileSync(script, SESSION_AUDIO_SCRIPT)
  }
  return {
    async list() {
      ensure()
      return parseSessionList(await runPowerShell(script, ['list']))
    },
    async write(writes) {
      if (!writes.length) return
      ensure()
      await runPowerShell(script, ['set', ...writes.map((w) => `${w.pid}=${w.volume}`)])
    }
  }
}

export function fileMixStore(file: string): SessionAudioStore {
  return {
    read() {
      try { return parseMixMemory(JSON.parse(readFileSync(file, 'utf8'))) } catch { return null }
    },
    write(memory) {
      try {
        if (!memory) { writeFileSync(file, ''); return }
        writeFileSync(file, JSON.stringify(memory))
      } catch { /* best effort */ }
    }
  }
}

export class SessionAudioMix {
  private memory: MixMemory = emptyMixMemory()
  private active = false
  private busy: Promise<void> | null = null
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly backend: SessionAudioBackend | null,
    private readonly store: SessionAudioStore,
    private readonly engineVolume: () => number,
    private readonly acRunning: () => Promise<boolean>,
    private readonly log?: (msg: string) => void
  ) {
    const saved = store.read()
    if (saved && Object.keys(saved.originals).length) {
      this.memory = saved
      this.active = true
    }
  }

  start(pollMs = 2000) {
    if (this.timer || !this.backend) return
    this.timer = setInterval(() => { this.tick().catch((e) => this.log?.(`[audio-mix] ${(e as Error).message}`)) }, pollMs)
    this.tick().catch((e) => this.log?.(`[audio-mix] ${(e as Error).message}`))
  }

  tick(): Promise<void> {
    if (this.busy) return this.busy
    this.busy = this.step().finally(() => { this.busy = null })
    return this.busy
  }

  async stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null }
    await this.restore()
  }

  private async step() {
    if (!this.backend) return
    const running = await this.acRunning()
    if (!running) {
      if (this.active) await this.restore()
      return
    }
    const sessions = await this.backend.list()
    const plan = planSessionMix(sessions, clampEngineVolume(this.engineVolume()), this.memory)
    this.memory = plan.memory
    this.active = true
    this.store.write(this.memory)
    await this.backend.write(plan.writes)
  }

  private async restore() {
    if (!this.backend) {
      this.memory = emptyMixMemory()
      this.active = false
      this.store.write(null)
      return
    }
    if (!this.active && !Object.keys(this.memory.originals).length) return
    const sessions = await this.backend.list().catch(() => [] as AudioSession[])
    const writes = planSessionRestore(sessions, this.memory)
    await this.backend.write(writes).catch((e) => this.log?.(`[audio-mix] restore failed: ${(e as Error).message}`))
    this.memory = emptyMixMemory()
    this.active = false
    this.store.write(null)
  }
}
