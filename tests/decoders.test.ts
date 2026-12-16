import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { salsa20Block, salsa20Xor } from '../src/main/telemetry/decoders/salsa20'
import { gt7Decrypt, gt7Encrypt, gt7ToFrame, parseGT7 } from '../src/main/telemetry/decoders/gt7'
import { forzaToFrame, parseForza } from '../src/main/telemetry/decoders/forza'
import { F1Decoder, parseF1Header, parseF1LapData, parseF1Session, parseF1Telemetry } from '../src/main/telemetry/decoders/f1'
import { outGaugeToFrame, parseOutGauge } from '../src/main/telemetry/decoders/outgauge'
import { codemastersToFrame, parseCodemasters } from '../src/main/telemetry/decoders/codemasters'
import { accToFrame, parseAccGraphics, parseAccPhysics, parseAccStatic } from '../src/main/telemetry/decoders/acc'
import { parseAms2 } from '../src/main/telemetry/decoders/ams2'
import { parseRf2 } from '../src/main/telemetry/decoders/rf2'
import { parseIbt } from '../src/main/telemetry/decoders/iracing'

const fx = (n: string) => readFileSync(join(__dirname, 'fixtures', n))
const hex = (h: string) => Uint8Array.from(Buffer.from(h, 'hex'))

describe('Salsa20', () => {
  it('matches the ECRYPT Set 1 vector #0 (256-bit key)', () => {
    const key = new Uint8Array(32); key[0] = 0x80
    const ks = salsa20Block(key, new Uint8Array(8), 0)
    expect(Buffer.from(ks).toString('hex')).toBe('e3be8fdd8beca2e3ea8ef9475b29a6e7003951e1097a5c38d23b7a5fad9f6844b22c97559e2723c7cbbd3fe4fc8d9a0744652a83e72a9c461876af4d7ef1a117')
  })
  it('matches pycryptodome across block boundaries', () => {
    const key = Uint8Array.from({ length: 32 }, (_, i) => i)
    const out = salsa20Xor(key, Uint8Array.from([3, 1, 4, 1, 5, 9, 2, 6]), new Uint8Array(130))
    expect(Buffer.from(out).toString('hex')).toBe('f13299303a7dc23ea46115e5a2c56b891e2c50d84dc0af835c8df3dd3af0f2257e5bf49a5008aac5d634e74a27c98bb57c6bfae67ae4418343fa8f94029a8ecca5f58a3d310c3b5af90dd6c5bcd9e6242f7fa14d23d25948e5f0c077cf70c350e37669bef573f39af3665e6d83c97bf529c77c424485db13bbf4af357d87187b03d4')
  })
})

describe('Gran Turismo 7', () => {
  it('decrypts and parses a packet encrypted by an independent implementation', () => {
    const plain = gt7Decrypt(fx('gt7_packet_a.bin'))
    expect(plain).not.toBeNull()
    const p = parseGT7(plain!)
    expect(p.position[0]).toBeCloseTo(120.5)
    expect(p.position[2]).toBeCloseTo(-845.75)
    expect(p.rpm).toBeCloseTo(6543)
    expect(p.speed * 3.6).toBeCloseTo(150, 1)
    expect(p.lap).toBe(3)
    expect(p.totalLaps).toBe(10)
    expect(p.bestLapMs).toBe(98765)
    expect(p.lastLapMs).toBe(99001)
    expect(p.gear).toBe(3)
    expect(p.suggestedGear).toBe(4)
    expect(p.throttle).toBe(1)
    expect(p.brake).toBeCloseTo(0.2)
    expect(p.carCode).toBe(3344)
    expect(p.tyreTemp).toEqual([80, 81, 75, 76])
    const f = gt7ToFrame(p, 1)
    expect(f.sim).toBe('gt7')
    expect(f.bestLapTime).toBeCloseTo(98.765)
    expect(Number.isNaN(f.lapDist)).toBe(true) // integrated by the recorder
  })
  it('rejects packets with a bad magic / wrong key', () => {
    const bad = Buffer.from(fx('gt7_packet_a.bin'))
    bad[0x40] ^= 0xff // corrupt IV -> wrong keystream
    expect(gt7Decrypt(bad)).toBeNull()
    expect(gt7Decrypt(Buffer.alloc(100))).toBeNull()
  })
  it('round-trips through gt7Encrypt', () => {
    const plain = gt7Decrypt(fx('gt7_packet_a.bin'))!
    const again = gt7Decrypt(gt7Encrypt(plain, 0xcafef00d))!
    expect(parseGT7(again).carCode).toBe(3344)
  })
})

describe('Forza Data Out', () => {
  it('parses a Forza Motorsport (2023) 331-byte packet', () => {
    const p = parseForza(fx('forza_fm2023.bin'))!
    expect(p.format).toBe('fm8')
    expect(p.isRaceOn).toBe(true)
    expect(p.rpm).toBe(7200)
    expect(p.speed).toBeCloseTo(55.5)
    expect(p.lapNumber).toBe(4)
    expect(p.racePosition).toBe(3)
    expect(p.throttle).toBe(1)
    expect(p.gear).toBe(4)
    expect(p.steer).toBeCloseTo(-64 / 127)
    expect(p.bestLap).toBeCloseTo(95.1)
    expect(p.tyreWear![3]).toBeCloseTo(0.22)
    expect(p.trackOrdinal).toBe(512)
    const f = forzaToFrame(p)!
    expect(f.tyreTemp![0]).toBeCloseTo(80) // 176F
    expect(f.wheelspin).toBeGreaterThan(0.5) // full throttle, rear slip ratio 1.3
    expect(f.lockup).toBe(0) // brake not applied
    expect(f.tyreWear![0]).toBeCloseTo(0.9)
    expect(f.x).toBe(10); expect(f.y).toBe(30)
  })
  it('handles FH5 (324 bytes) with the 12-byte offset', () => {
    const fm = fx('forza_fm2023.bin')
    const fh = Buffer.alloc(324)
    fm.copy(fh, 0, 0, 232)
    fm.copy(fh, 244, 232, 311)
    const p = parseForza(fh)!
    expect(p.format).toBe('fh')
    expect(p.speed).toBeCloseTo(55.5)
    expect(p.lapNumber).toBe(4)
  })
  it('rejects unknown lengths and returns no frame when not racing', () => {
    expect(parseForza(Buffer.alloc(100))).toBeNull()
    const off = Buffer.from(fx('forza_fm2023.bin')); off.writeInt32LE(0, 0)
    expect(forzaToFrame(parseForza(off)!)).toBeNull()
  })
})

describe('F1 23/24/25 UDP', () => {
  it('parses the packet header', () => {
    const h = parseF1Header(fx('f1_24_car_telemetry.bin'))!
    expect(h.packetFormat).toBe(2024)
    expect(h.packetId).toBe(6)
    expect(h.playerCarIndex).toBe(3)
    expect(h.sessionTime).toBeCloseTo(123.5)
  })
  it('parses car telemetry for the player car', () => {
    const t = parseF1Telemetry(fx('f1_24_car_telemetry.bin'), 3)
    expect(t.speedKph).toBe(287)
    expect(t.throttle).toBeCloseTo(0.85)
    expect(t.steer).toBeCloseTo(-0.12)
    expect(t.gear).toBe(7)
    expect(t.rpm).toBe(11250)
    expect(t.drs).toBe(1)
    expect(t.tyreSurfaceTemp).toEqual([95, 96, 90, 91])
    expect(t.tyrePressure[3]).toBeCloseTo(23.2)
  })
  it('handles lap data layout differences between F1 23 and F1 24', () => {
    const l24 = parseF1LapData(fx('f1_24_lap_data.bin'), 3, 2024)
    expect(l24.lapDistance).toBeCloseTo(1234.5)
    expect(l24.currentLapNum).toBe(4)
    expect(l24.sector).toBe(2)
    expect(l24.currentLapInvalid).toBe(true)
    expect(l24.lastLapMs).toBe(91234)
    const l23 = parseF1LapData(fx('f1_23_lap_data.bin'), 3, 2023)
    expect(l23.lapDistance).toBeCloseTo(777.25)
    expect(l23.currentLapNum).toBe(2)
    expect(l23.currentLapInvalid).toBe(false)
  })
  it('parses session info and merges everything into frames', () => {
    expect(parseF1Session(fx('f1_24_session.bin'))).toMatchObject({ trackLength: 5793, trackName: 'Monza' })
    const dec = new F1Decoder()
    expect(dec.handle(fx('f1_24_session.bin'))).toBeNull()
    expect(dec.handle(fx('f1_24_motion.bin'))).toBeNull()
    expect(dec.handle(fx('f1_24_lap_data.bin'))).toBeNull()
    const f = dec.handle(fx('f1_24_car_telemetry.bin'))!
    expect(f.speed).toBeCloseTo(287 / 3.6)
    expect(f.lapDist).toBeCloseTo(1234.5)
    expect(f.lap).toBe(4)
    expect(f.track).toBe('Monza')
    expect(f.trackLength).toBe(5793)
    expect(f.x).toBeCloseTo(100); expect(f.y).toBeCloseTo(-200)
    expect(f.latG).toBeCloseTo(1.5)
    expect(f.tyreTemp).toEqual([90, 91, 95, 96]) // reordered to FL FR RL RR
    expect(f.lapInvalid).toBe(true)
  })
})

describe('OutGauge (BeamNG / LFS)', () => {
  it('parses a 96-byte packet', () => {
    const p = parseOutGauge(fx('outgauge_beamng.bin'))!
    expect(p.car).toBe('ETK')
    expect(p.gear).toBe(4)
    expect(p.speed).toBeCloseTo(33.3)
    expect(p.throttle).toBeCloseTo(0.75)
    expect(p.display1).toBe('Fuel 42%')
    expect(p.id).toBe(7)
    const f = outGaugeToFrame(p, 0)
    expect(f.gear).toBe(3)
    expect(f.absActive).toBe(true)
    expect(parseOutGauge(Buffer.alloc(50))).toBeNull()
  })
})

describe('Codemasters legacy UDP (DiRT Rally 2.0)', () => {
  it('parses the 66-float packet', () => {
    const f = codemastersToFrame(parseCodemasters(fx('dirt_rally2.bin'))!)
    expect(f.speed).toBeCloseTo(27.7)
    expect(f.rpm).toBeCloseTo(6500)
    expect(f.maxRpm).toBeCloseTo(7800)
    expect(f.gear).toBe(3)
    expect(f.steer).toBeCloseTo(-0.3)
    expect(f.lapDist).toBeCloseTo(2100)
    expect(f.trackLength).toBe(9800)
    expect(f.wheelspin).toBeGreaterThan(0.1) // rear wheels faster than the car
  })
})

describe('Assetto Corsa Competizione shared memory', () => {
  it('decodes physics, graphics and static pages built from the real structs', () => {
    const s = parseAccStatic(fx('acc_static.bin'))
    expect(s.isACC).toBe(true)
    expect(s.car).toBe('porsche_992_gt3_r')
    expect(s.track).toBe('brands_hatch')
    expect(s.trackLength).toBe(3908)
    const p = parseAccPhysics(fx('acc_physics.bin'))
    expect(p.gear).toBe(3)
    expect(p.speedKmh).toBeCloseTo(198)
    const g = parseAccGraphics(fx('acc_graphics.bin'), true)
    expect(g.completedLaps).toBe(6)
    expect(g.x).toBe(-100); expect(g.z).toBe(340)
    const f = accToFrame(p, g, s, 1)
    expect(f.sim).toBe('acc')
    expect(f.lapDist).toBeCloseTo(977)
    expect(f.lap).toBe(7)
    expect(f.bestLapTime).toBeCloseTo(87.456)
    expect(f.brake).toBeCloseTo(0.9)
    expect(f.lockup).toBeGreaterThan(0.5)
    expect(f.absActive).toBe(true)
    expect(f.clutch).toBe(0)
  })
  it('reads the chequered flag from the classic page and from the extended page', () => {
    const classic = Buffer.alloc(800)
    classic.writeInt32LE(5, 268)
    expect(parseAccGraphics(classic, false).flag).toBe(5)
    const extended = Buffer.alloc(1588)
    extended.writeInt32LE(20, 252)
    extended.writeInt32LE(5, 1224)
    extended.writeInt32LE(999999, 268)
    expect(parseAccGraphics(extended, false).flag).toBe(5)
    const garbage = Buffer.alloc(800)
    garbage.writeInt32LE(999999, 268)
    expect(parseAccGraphics(garbage, false).flag).toBeUndefined()
    const results = Buffer.alloc(1588)
    results.writeInt32LE(0, 252)
    results.writeInt32LE(5, 1224)
    results.writeInt32LE(999999, 268)
    expect(parseAccGraphics(results, false).flag).toBeUndefined()
    expect(parseAccGraphics(results, false, true).flag).toBe(5)
    expect(parseAccGraphics(results, true).flag).toBe(5)
  })
  it('a 25-minute practice clock arrives as 1500 seconds', () => {
    const b = Buffer.alloc(800)
    b.writeFloatLE(25 * 60 * 1000, 152)
    const g = parseAccGraphics(b, false)
    const frame = accToFrame(parseAccPhysics(Buffer.alloc(800)), g, parseAccStatic(Buffer.alloc(820)), 0)
    expect(frame.sessionTimeLeft).toBeCloseTo(25 * 60)
  })
})

describe('Automobilista 2 shared memory', () => {
  it('decodes the $pcars2$ block', () => {
    const f = parseAms2(fx('ams2_shm.bin'), 0)!
    expect(f.speed).toBe(40)
    expect(f.rpm).toBe(7000)
    expect(f.gear).toBe(4)
    expect(f.lapDist).toBeCloseTo(1234.5)
    expect(f.lap).toBe(3)
    expect(f.steer).toBeCloseTo(-0.25)
    expect(f.track).toBe('Brands Hatch Indy')
    expect(f.car).toBe('Mercedes-AMG GT3')
    expect(f.fuel).toBeCloseTo(60)
    expect(f.x).toBe(10); expect(f.y).toBe(30)
    expect(f.tyreWear![0]).toBeCloseTo(0.9)
  })
  it('ignores the block when not in-game', () => {
    const b = Buffer.from(fx('ams2_shm.bin')); b.writeUInt32LE(1, 8)
    expect(parseAms2(b, 0)).toBeNull()
  })
})

describe('rFactor 2 / Le Mans Ultimate shared memory', () => {
  it('finds the player vehicle via scoring and decodes telemetry', () => {
    const f = parseRf2(fx('rf2_telemetry.bin'), fx('rf2_scoring.bin'), 'lmu')!
    expect(f.sim).toBe('lmu')
    expect(f.speed).toBeCloseTo(60)
    expect(f.gear).toBe(6)
    expect(f.rpm).toBe(8100)
    expect(f.lapDist).toBeCloseTo(2500.25)
    expect(f.trackLength).toBe(13626)
    expect(f.lap).toBe(5)
    expect(f.lapTime).toBeCloseTo(45.5)
    expect(f.latG).toBeCloseTo(1)
    expect(f.lonG).toBeCloseTo(0.5)
    expect(f.tyreTemp![0]).toBeCloseTo(85)
    expect(f.track).toBe('Circuit de la Sarthe')
    expect(f.car).toBe('Porsche 963')
  })
})

describe('iRacing .ibt / SDK layout', () => {
  it('parses var headers, YAML session info and samples', () => {
    const { frames, ctx, recordCount } = parseIbt(fx('iracing_sample.ibt'))
    expect(recordCount).toBe(frames.length)
    expect(ctx.trackName).toBe('Lime Rock Park - Classic')
    expect(ctx.trackLength).toBe(1000)
    expect(ctx.carName).toBe('Mazda MX-5 Cup')
    expect(ctx.maxRpm).toBe(7500)
    const f = frames[0]
    expect(f.lapDist).toBeCloseTo(500)
    expect(f.lap).toBe(1)
    expect(f.speed).toBeCloseTo(40)
    expect(f.clutch).toBe(0)
    expect(f.x).toBeDefined()
  })
})
