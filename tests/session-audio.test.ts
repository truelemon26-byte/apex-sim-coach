import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ENGINE_VOLUME, clampEngineVolume, emptyMixMemory, planSessionMix, planSessionRestore,
  type AudioSession
} from '../src/shared/sessionAudio'
import { SessionAudioMix, parseSessionList, type SessionAudioBackend, type SessionAudioStore } from '../src/main/sessionAudio'
import { SESSION_AUDIO_SCRIPT } from '../src/main/sessionAudioScript'
import { emptyMixMemory as empty } from '../src/shared/sessionAudio'

const sessions = (rows: AudioSession[]) => rows

describe('in-session audio mix', () => {
  it('defaults the engine volume to 60% and keeps it inside 10–100%', () => {
    expect(DEFAULT_ENGINE_VOLUME).toBe(0.6)
    expect(clampEngineVolume(undefined)).toBe(0.6)
    expect(clampEngineVolume(0.6)).toBe(0.6)
    expect(clampEngineVolume(0)).toBe(0.1)
    expect(clampEngineVolume(1.4)).toBe(1)
  })

  it('raises Spotify and Crew Chief to 100% once and lowers Assetto Corsa', () => {
    const plan = planSessionMix(sessions([
      { pid: 11, exe: 'acs.exe', volume: 1 },
      { pid: 22, exe: 'Spotify.exe', volume: 0.4 },
      { pid: 33, exe: 'CrewChiefV4.exe', volume: 0.7 },
      { pid: 44, exe: 'SpotWheel.exe', volume: 0.5 }
    ]), 0.6, emptyMixMemory())
    expect(plan.writes).toEqual([
      { pid: 11, volume: 0.6 },
      { pid: 22, volume: 1 },
      { pid: 33, volume: 1 }
    ])
    expect(plan.memory.originals['11:acs.exe']).toBe(1)
    expect(plan.memory.originals['22:spotify.exe']).toBe(0.4)
  })

  it('leaves Spotify alone after the first raise so SpotWheel can change it', () => {
    const first = planSessionMix([{ pid: 22, exe: 'Spotify.exe', volume: 0.4 }], 0.6, emptyMixMemory())
    const later = planSessionMix([
      { pid: 11, exe: 'acs.exe', volume: 1 },
      { pid: 22, exe: 'Spotify.exe', volume: 0.75 }
    ], 0.55, first.memory)
    expect(later.writes).toEqual([{ pid: 11, volume: 0.55 }])
    expect(later.memory.originals['22:spotify.exe']).toBe(0.4)
  })

  it('raises a Spotify process that starts after the session has begun', () => {
    const first = planSessionMix([{ pid: 11, exe: 'acs_pro.exe', volume: 0.8 }], 0.6, emptyMixMemory())
    const later = planSessionMix([
      { pid: 11, exe: 'acs_pro.exe', volume: 0.6 },
      { pid: 90, exe: 'Spotify.exe', volume: 0.5 }
    ], 0.6, first.memory)
    expect(later.writes).toEqual([{ pid: 90, volume: 1 }])
  })

  it('restores the volumes saved before the mix', () => {
    const plan = planSessionMix([
      { pid: 11, exe: 'acs.exe', volume: 1 },
      { pid: 22, exe: 'Spotify.exe', volume: 0.4 }
    ], 0.6, emptyMixMemory())
    expect(planSessionRestore([
      { pid: 11, exe: 'acs.exe', volume: 0.6 },
      { pid: 22, exe: 'Spotify.exe', volume: 0.75 }
    ], plan.memory)).toEqual([
      { pid: 11, volume: 1 },
      { pid: 22, volume: 0.4 }
    ])
  })

  it('talks to the Windows session volume API', () => {
    expect(SESSION_AUDIO_SCRIPT).toContain('ISimpleAudioVolume')
    expect(SESSION_AUDIO_SCRIPT).toContain('SetMasterVolume')
    expect(SESSION_AUDIO_SCRIPT).toContain('GetMasterVolume')
    expect(parseSessionList('11|acs.exe|0.6\n22|Spotify.exe|1\n')).toEqual([
      { pid: 11, exe: 'acs.exe', volume: 0.6 },
      { pid: 22, exe: 'Spotify.exe', volume: 1 }
    ])
  })

  it('applies the mix while Assetto Corsa runs and restores it when the session ends', async () => {
    const volumes = new Map<number, number>([[11, 1], [22, 0.4], [33, 0.8]])
    const names = new Map<number, string>([[11, 'acs.exe'], [22, 'Spotify.exe'], [33, 'CrewChiefV4.exe']])
    const backend: SessionAudioBackend = {
      async list() {
        return [...volumes.entries()].map(([pid, volume]) => ({ pid, exe: names.get(pid)!, volume }))
      },
      async write(writes) {
        for (const w of writes) volumes.set(w.pid, w.volume)
      }
    }
    let saved: ReturnType<typeof empty> | null = null
    const store: SessionAudioStore = {
      read: () => saved,
      write: (memory) => { saved = memory }
    }
    let running = true
    const mix = new SessionAudioMix(backend, store, () => 0.6, async () => running)
    await mix.tick()
    expect(volumes.get(11)).toBe(0.6)
    expect(volumes.get(22)).toBe(1)
    expect(volumes.get(33)).toBe(1)
    volumes.set(22, 0.7) // SpotWheel turned Spotify down
    await mix.tick()
    expect(volumes.get(22)).toBe(0.7)
    expect(volumes.get(11)).toBe(0.6)
    running = false
    await mix.tick()
    expect(volumes.get(11)).toBe(1)
    expect(volumes.get(22)).toBe(0.4)
    expect(volumes.get(33)).toBe(0.8)
    expect(saved).toBeNull()
  })
})
