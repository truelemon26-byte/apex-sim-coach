// Connectors: one per sim, all producing normalised TelemetryFrames.
import dgram from 'dgram'
import type { ConnectorStatus, SimId, TelemetryFrame } from '../../shared/types'
import { SharedMemory, shmErrors } from './shm'
import { F1Decoder } from './decoders/f1'
import { forzaToFrame, parseForza } from './decoders/forza'
import { GT7_SEND_PORT, gt7Decrypt, gt7ToFrame, parseGT7 } from './decoders/gt7'
import { outGaugeToFrame, parseOutGauge } from './decoders/outgauge'
import { codemastersToFrame, parseCodemasters } from './decoders/codemasters'
import { ACC_MAPS, ACC_SIZES, accToFrame, extendedGraphics, parseAccGraphics, parseAccPhysics, parseAccStatic, AccStatic } from './decoders/acc'
import { AMS2_MAP, AMS2_SIZE, parseAms2 } from './decoders/ams2'
import { RF2_MAPS, RF2_SCO_SIZE, RF2_TEL_SIZE, parseRf2 } from './decoders/rf2'
import { IRSDK_HEADER_SIZE, IRSDK_MAP, IRSDK_VARHEADER_SIZE, IrContext, irContext, irFrame, latestBuf, parseIrHeader } from './decoders/iracing'

export type Emit = (f: TelemetryFrame) => void

export interface Adapter {
  id: SimId
  name: string
  kind: ConnectorStatus['kind']
  start(emit: Emit): void
  stop(): void
  status(): ConnectorStatus
}

const now = () => performance.now() / 1000

abstract class UdpAdapter implements Adapter {
  abstract id: SimId
  abstract name: string
  kind: ConnectorStatus['kind'] = 'udp'
  protected sock: dgram.Socket | null = null
  protected lastPacket = 0
  protected err = ''
  constructor(public port: number) {}
  abstract onPacket(msg: Buffer, emit: Emit): void
  start(emit: Emit) {
    if (this.sock) return
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    s.on('message', (msg) => { this.lastPacket = now(); try { this.onPacket(msg, emit) } catch (e) { this.err = (e as Error).message } })
    s.on('error', (e) => { this.err = e.message; s.close(); this.sock = null })
    s.bind(this.port, () => this.onBound())
    this.sock = s
  }
  protected onBound() {}
  stop() { this.sock?.close(); this.sock = null }
  status(): ConnectorStatus {
    const live = now() - this.lastPacket < 2
    return { id: this.id, name: this.name, kind: 'udp', port: this.port, state: this.err ? 'error' : live ? 'connected' : this.sock ? 'listening' : 'idle', detail: this.err || (live ? 'Receiving packets' : `Listening on UDP ${this.port}`) }
  }
}

export class F1Adapter extends UdpAdapter {
  id: SimId = 'f1'; name = 'EA SPORTS F1 23/24/25'
  private dec = new F1Decoder()
  onPacket(msg: Buffer, emit: Emit) { const f = this.dec.handle(msg); if (f) emit(f) }
}

export class ForzaAdapter extends UdpAdapter {
  id: SimId = 'forza'; name = 'Forza Motorsport / Horizon'
  onPacket(msg: Buffer, emit: Emit) { const p = parseForza(msg); if (p) { const f = forzaToFrame(p); if (f) emit(f) } }
}

export class OutGaugeAdapter extends UdpAdapter {
  id: SimId = 'beamng'; name = 'BeamNG.drive / LFS (OutGauge)'
  private t0 = now()
  onPacket(msg: Buffer, emit: Emit) { const p = parseOutGauge(msg); if (p) emit(outGaugeToFrame(p, now() - this.t0)) }
}

export class DirtAdapter extends UdpAdapter {
  id: SimId = 'dirt'; name = 'DiRT Rally 2.0 / DiRT 4 / GRID'
  onPacket(msg: Buffer, emit: Emit) { const v = parseCodemasters(msg); if (v) emit(codemastersToFrame(v)) }
}

export class GT7Adapter extends UdpAdapter {
  id: SimId = 'gt7'; name = 'Gran Turismo 7 (PS4/PS5)'
  private hb: NodeJS.Timeout | null = null
  private t0 = now()
  constructor(port: number, public consoleIp: string) { super(port) }
  protected onBound() {
    const beat = () => { try { this.sock?.send(Buffer.from('A'), GT7_SEND_PORT, this.consoleIp) } catch { /* ignore */ } }
    beat()
    this.hb = setInterval(beat, 5000)
  }
  onPacket(msg: Buffer, emit: Emit) { const p = gt7Decrypt(msg); if (p) emit(gt7ToFrame(parseGT7(p), now() - this.t0)) }
  stop() { if (this.hb) clearInterval(this.hb); this.hb = null; super.stop() }
  status() { const s = super.status(); s.detail = s.state === 'connected' ? 'Receiving packets' : `Heartbeat → ${this.consoleIp}:${GT7_SEND_PORT}, listening on ${this.port}`; return s }
}

abstract class ShmAdapter implements Adapter {
  abstract id: SimId
  abstract name: string
  kind: ConnectorStatus['kind'] = 'shared-memory'
  protected timer: NodeJS.Timeout | null = null
  protected lastFrame = 0
  protected opened = false
  /** Shared-memory mapping names this connector reads (for error reporting). */
  protected abstract maps(): string[]
  abstract poll(emit: Emit): void
  start(emit: Emit) {
    if (this.timer || !SharedMemory.supported()) return
    this.timer = setInterval(() => {
      try { this.poll(emit) } catch (e) {
        const msg = (e as Error).message
        if (this.pollError !== msg) console.error(`[${this.id}] shared-memory poll failed:`, msg)
        this.pollError = msg
      }
    }, 1000 / 60)
  }
  protected pollError: string | null = null
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.close() }
  protected close() {}
  status(): ConnectorStatus {
    if (!SharedMemory.supported()) return { id: this.id, name: this.name, kind: 'shared-memory', state: 'unsupported', detail: 'Shared memory requires Windows' }
    const live = now() - this.lastFrame < 2
    const err = live ? undefined : (shmErrors.get(this.maps()) ?? this.pollError ?? undefined)
    if (err) return { id: this.id, name: this.name, kind: 'shared-memory', state: 'error', detail: `Shared memory read failed: ${err}` }
    return { id: this.id, name: this.name, kind: 'shared-memory', state: live ? 'connected' : this.timer ? 'listening' : 'idle', detail: live ? 'Reading shared memory' : 'Waiting for the sim' }
  }
}

export class IRacingAdapter extends ShmAdapter {
  id: SimId = 'iracing'; name = 'iRacing'
  private mem = new SharedMemory(IRSDK_MAP, 1164 * 1024)
  private ctx: IrContext | null = null
  private infoUpdate = -1
  private lastTick = -1
  protected maps() { return [IRSDK_MAP] }
  poll(emit: Emit) {
    const head = this.mem.read(0, IRSDK_HEADER_SIZE)
    if (!head) return
    const h = parseIrHeader(head)
    if (!(h.status & 1)) return // irsdk_stConnected
    // The mapping is ~1.1 MB; only copy the regions we need (60 Hz).
    if (!this.ctx || h.sessionInfoUpdate !== this.infoUpdate) {
      const varBytes = h.numVars * IRSDK_VARHEADER_SIZE
      const meta = this.readSpan([
        [h.varHeaderOffset, varBytes],
        [h.sessionInfoOffset, h.sessionInfoLen]
      ])
      if (!meta) return
      this.ctx = irContext(meta.buf, { ...h, varHeaderOffset: meta.at(h.varHeaderOffset), sessionInfoOffset: meta.at(h.sessionInfoOffset) })
      this.infoUpdate = h.sessionInfoUpdate
    }
    const vb = latestBuf(h)
    if (vb.tickCount === this.lastTick) return
    this.lastTick = vb.tickCount
    const data = this.mem.read(vb.bufOffset, h.bufLen)
    if (!data) return
    this.lastFrame = now()
    emit(irFrame(data, 0, this.ctx))
  }
  /** Reads several regions and concatenates them; `at(origOffset)` maps an original offset into the result. */
  private readSpan(regions: [number, number][]) {
    const parts: { orig: number; buf: Buffer }[] = []
    for (const [o, l] of regions) {
      if (l <= 0 || o < 0) continue
      const b = this.mem.read(o, l)
      if (!b) return null
      parts.push({ orig: o, buf: b })
    }
    let pos = 0
    const map = parts.map((p) => { const m = { orig: p.orig, len: p.buf.length, pos }; pos += p.buf.length; return m })
    return {
      buf: Buffer.concat(parts.map((p) => p.buf)),
      at: (orig: number) => { const m = map.find((x) => orig >= x.orig && orig < x.orig + x.len); return m ? m.pos + (orig - m.orig) : orig }
    }
  }
  protected close() { this.mem.close(); this.ctx = null }
}

export class AccAdapter extends ShmAdapter {
  id: SimId = 'acc'; name = 'Assetto Corsa Competizione / Assetto Corsa'
  private phys = new SharedMemory(ACC_MAPS.physics, ACC_SIZES.physics)
  private graph = new SharedMemory(ACC_MAPS.graphics, ACC_SIZES.graphics)
  private stat = new SharedMemory(ACC_MAPS.static, ACC_SIZES.static)
  private st: AccStatic | null = null
  private lastPid = -1
  private lastGpid = -1
  private lastStatus = -1
  private endedEmitAt = 0
  private liveEmitAt = 0
  /** Extended graphics page seen this process. activeCars drops to 0 on the results screen. */
  private extendedPage = false
  private t0 = now()
  protected maps() { return [ACC_MAPS.physics, ACC_MAPS.graphics, ACC_MAPS.static] }
  poll(emit: Emit) {
    const pb = this.phys.read(); const gb = this.graph.read()
    if (!pb || !gb) return
    const sb = this.stat.read()
    if (sb) {
      const next = parseAccStatic(sb)
      // The menu publishes an empty page. Keep the last real car and track so a
      // new session is not stuck on the first one this process ever saw.
      if (next.track && next.car) this.st = next
      else if (!this.st) this.st = next
    }
    if (!this.st?.track) return
    if (extendedGraphics(gb)) this.extendedPage = true
    const p = parseAccPhysics(pb)
    const g = parseAccGraphics(gb, this.st.isACC, this.extendedPage)
    const ended = g.status !== 2 && g.status !== 3
    if (g.status === 3) {
      this.lastFrame = now()
      this.lastStatus = g.status
      emit({ ...accToFrame(p, g, this.st, now() - this.t0), paused: true })
      return
    }
    const wall = now()
    const packetMoved = p.packetId !== this.lastPid || g.packetId !== this.lastGpid
    if (ended) {
      // Results, replay or the menu. The physics counter usually freezes here, so a
      // single emit is easy to miss and the session never closes (the player has to
      // quit, which is scored as a DNF). Keep sending the latest page a few times a
      // second until the session monitor closes AC.
      const due = wall - this.endedEmitAt >= 0.4
      if (!packetMoved && g.status === this.lastStatus && !due) return
      this.lastPid = p.packetId
      this.lastGpid = g.packetId
      this.lastStatus = g.status
      this.endedEmitAt = wall
      this.lastFrame = wall
      emit(accToFrame(p, g, this.st, wall - this.t0))
      return
    }
    this.lastStatus = g.status
    // Live: the graphics page keeps ticking when the physics counter stalls (pits,
    // a hitch, the session clock). Either page moving is a new frame. If both
    // freeze while AC still says "live", send the latest sample once a second so
    // a results screen can still be seen and closed.
    const stalled = wall - this.liveEmitAt >= 1
    if (!packetMoved && !stalled) return
    this.lastPid = p.packetId
    this.lastGpid = g.packetId
    this.liveEmitAt = wall
    this.lastFrame = wall
    emit(accToFrame(p, g, this.st, wall - this.t0))
  }
  protected close() { this.phys.close(); this.graph.close(); this.stat.close(); this.st = null }
}

export class Ams2Adapter extends ShmAdapter {
  id: SimId = 'ams2'; name = 'Automobilista 2 / Project CARS 2'
  private mem = new SharedMemory(AMS2_MAP, AMS2_SIZE)
  private lastSeq = -1
  private t0 = now()
  protected maps() { return [AMS2_MAP] }
  poll(emit: Emit) {
    const b = this.mem.read()
    if (!b) return
    const seq = b.readUInt32LE(7320)
    if (seq % 2 === 1 || seq === this.lastSeq) return // being written / unchanged
    this.lastSeq = seq
    const f = parseAms2(b, now() - this.t0)
    if (f) { this.lastFrame = now(); emit(f) }
  }
  protected close() { this.mem.close() }
}

export class Rf2Adapter extends ShmAdapter {
  id: SimId = 'rf2'; name = 'rFactor 2 / Le Mans Ultimate'
  private tel = new SharedMemory(RF2_MAPS.telemetry, RF2_TEL_SIZE)
  private sco = new SharedMemory(RF2_MAPS.scoring, RF2_SCO_SIZE)
  public lmu = false
  protected maps() { return [RF2_MAPS.telemetry, RF2_MAPS.scoring] }
  poll(emit: Emit) {
    const t = this.tel.read(); const s = this.sco.read()
    if (!t || !s) return
    if (t.readUInt32LE(0) !== t.readUInt32LE(4)) return // torn read; try next tick
    const f = parseRf2(t, s, this.lmu ? 'lmu' : 'rf2')
    if (f) { this.lastFrame = now(); emit(f) }
  }
  protected close() { this.tel.close(); this.sco.close() }
}
