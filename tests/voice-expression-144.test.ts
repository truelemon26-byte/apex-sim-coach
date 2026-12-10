// v1.4.4: expressive, context-aware delivery and room reverb for the offline voices.
import { describe, expect, it } from 'vitest'
import { delivery, impulseResponse, moodFor, ROOMS, shapeText, wetDry } from '../src/shared/voice/expression'
import { DEFAULT_SETTINGS } from '../src/shared/types'

describe('voice expression (v1.4.4)', () => {
  it('picks the mood from the context: excited PB/win, calm coaching, urgent warnings, dry spotter', () => {
    expect(moodFor('callout', undefined, 'Purple lap! Brilliant. 92.41.')).toBe('excited')
    expect(moodFor('callout', undefined, 'Turn 3: 0.4 lost — brake later.')).toBe('spotter')
    expect(moodFor('coach', undefined, 'Brake a touch later into Druids and trail off smoothly.')).toBe('calm')
    expect(moodFor('coach', undefined, 'Warning: keep your thumbs outside the spokes.')).toBe('urgent')
    expect(moodFor('coach', 'career.win', 'Race win at Brands Hatch.')).toBe('excited')
    expect(moodFor('nav', undefined, 'Settings.')).toBe('neutral')
    expect(moodFor('coach', undefined, "You've been driving for 60 minutes. Time for a short break.")).toBe('calm')
  })
  it('spotter calls are always dry and brisk; off = the old flat voice', () => {
    for (const e of ['off', 'natural', 'lively'] as const) expect(delivery('spotter', e).roomSend).toBe(0)
    expect(wetDry('arena', delivery('spotter', 'lively')).wet).toBe(0)
    expect(delivery('spotter', 'natural').speed).toBeGreaterThan(1)
    const flat = delivery('excited', 'off')
    expect([flat.speed, flat.pitch, flat.noiseScale, flat.noiseW]).toEqual([1, 1, 0.667, 0.8])
  })
  it('lively is more expressive than natural, and excited is quicker and brighter than calm', () => {
    const n = delivery('excited', 'natural'), l = delivery('excited', 'lively'), c = delivery('calm', 'lively')
    expect(l.noiseScale).toBeGreaterThan(n.noiseScale)
    expect(l.speed).toBeGreaterThan(c.speed)
    expect(l.pitch).toBeGreaterThan(c.pitch)
    // within the ranges main accepts (speed 0.8–1.25, noise 0.3–1.3)
    for (const m of ['excited', 'calm', 'urgent', 'spotter', 'neutral'] as const) { const d = delivery(m, 'lively'); expect(d.speed).toBeGreaterThanOrEqual(0.8); expect(d.speed).toBeLessThanOrEqual(1.25); expect(d.noiseW).toBeLessThanOrEqual(1.3) }
  })
  it('shapes punctuation, never the words', () => {
    expect(shapeText('New personal best. 1:32.4', 'excited', 'natural')).toBe('New personal best! 1:32.4')
    expect(shapeText('New personal best. 1:32.4', 'excited', 'off')).toBe('New personal best. 1:32.4')
    const t = 'Brake later into Paddock Hill; keep the car on the kerb.'
    expect(shapeText(t, 'calm', 'natural').replace(/[^a-z ]/gi, '')).toBe(t.replace(/[^a-z ]/gi, ''))
  })
  it('reverb: off / subtle / arena with a wet/dry mix; arena is wetter and longer', () => {
    expect(wetDry('off', delivery('calm')).wet).toBe(0)
    const sub = wetDry('subtle', delivery('calm')), arena = wetDry('arena', delivery('calm'))
    expect(sub.wet).toBeGreaterThan(0)
    expect(arena.wet).toBeGreaterThan(sub.wet)
    expect(ROOMS.arena.seconds).toBeGreaterThan(ROOMS.subtle.seconds)
    expect(sub.dry).toBeLessThanOrEqual(1)
  })
  it('generated impulse response: stereo, pre-delay of silence, decaying tail, normalised, deterministic', () => {
    const [l, r] = impulseResponse(48000, ROOMS.subtle, 3)
    expect(l.length).toBe(Math.round(48000 * ROOMS.subtle.seconds))
    expect(r.length).toBe(l.length)
    const pre = Math.round(48000 * ROOMS.subtle.preDelay)
    expect(Math.max(...Array.from(l.subarray(0, pre)).map(Math.abs))).toBe(0)
    const energy = (a: Float32Array) => a.reduce((s, x) => s + x * x, 0)
    expect(energy(l.subarray(pre, pre + 4000))).toBeGreaterThan(energy(l.subarray(l.length - 4000)) * 20)
    expect(Math.max(Math.max(...l.map(Math.abs)), Math.max(...r.map(Math.abs)))).toBeCloseTo(1, 5)
    expect(Array.from(impulseResponse(48000, ROOMS.subtle, 3)[0].subarray(0, 2000))).toEqual(Array.from(l.subarray(0, 2000)))
    expect(Array.from(l.subarray(pre, pre + 50))).not.toEqual(Array.from(r.subarray(pre, pre + 50))) // decorrelated L/R
  })
  it('defaults: reverb subtle, expressiveness natural', () => {
    expect(DEFAULT_SETTINGS.voice.reverb).toBe('subtle')
    expect(DEFAULT_SETTINGS.voice.expressiveness).toBe('natural')
  })
})
