import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
vi.mock('electron', () => ({}))
import { skinPlateInfo } from '../src/main/cars/showroom'

function fakeDds(width: number, height: number) {
  const buf = Buffer.alloc(128)
  buf.write('DDS ', 0)
  buf.writeUInt32LE(124, 4)
  buf.writeUInt32LE(height, 12)
  buf.writeUInt32LE(width, 16)
  return buf
}

describe('skin plate files', () => {
  it('reads the original Plate_D.dds name and size from the skin folder', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'apexplates-'))
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'Plate_D.dds'), fakeDds(1024, 256))
    writeFileSync(join(dir, 'Plate_NM.dds'), fakeDds(1024, 256))
    writeFileSync(join(dir, 'Plate_D.png'), 'png')
    const info = await skinPlateInfo(dir)
    expect(info.diffuse).toBe('Plate_D.dds')
    expect(info.normals).toBe('Plate_NM.dds')
    expect(info.width).toBe(1024)
    expect(info.height).toBe(256)
  })
})
