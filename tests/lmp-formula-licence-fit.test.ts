import { describe, expect, it } from 'vitest'
import {
  BRANCH_OFFERS,
  LICENCES,
  LMP_FORMULA_MOD_CARS,
  LOOSE_CLASS,
  SERIES,
  allCareerCars,
  branchOfferStatus,
  eligibleCarsFor,
  emptyCareer,
  fitLicenceModel,
  seriesById,
  seriesGate,
  startCareer,
  type CareerState
} from '../src/shared/career'
import { carDownloadUrl } from '../src/shared/career/carDownload'

const AT = '2027-01-04T10:00:00Z'

describe('LMP3, LMP2, F3 & F2 verified Assetto World cars', () => {
  const all = allCareerCars([])
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

  it('adds 12 unique cars with Assetto World URLs, exact install folders, and zero duplicates across the catalogue', () => {
    expect(LMP_FORMULA_MOD_CARS.length).toBe(12)
    const ids = new Set<string>()
    const names = new Set<string>()
    const urls = new Set<string>()
    const folders = new Set<string>()
    for (const c of LMP_FORMULA_MOD_CARS) {
      expect(ids.has(c.id), c.id).toBe(false); ids.add(c.id)
      expect(names.has(norm(c.name)), c.name).toBe(false); names.add(norm(c.name))
      const url = carDownloadUrl(c)
      expect(url, c.id).toMatch(/^https:\/\/www\.assettoworld\.com\/car\//)
      expect(urls.has(url.toLowerCase()), url).toBe(false); urls.add(url.toLowerCase())
      const folder = c.sims.find((s) => s.sim === 'ac')?.ids[0]
      expect(folder, c.id).toBeTruthy()
      expect(c.acFolderGuess, c.id).toBe(folder)
      expect(folders.has(folder!.toLowerCase()), folder!).toBe(false); folders.add(folder!.toLowerCase())
    }
    const newIds = new Set(LMP_FORMULA_MOD_CARS.map((c) => c.id))
    const rest = all.filter((c) => !newIds.has(c.id))
    const restNames = new Set(rest.map((c) => norm(c.name)))
    const restUrls = new Set(rest.map((c) => (carDownloadUrl(c) || '').toLowerCase()))
    const restFolders = new Set(rest.flatMap((c) => c.sims.flatMap((s) => s.ids)).map((x) => x.toLowerCase()))
    for (const c of LMP_FORMULA_MOD_CARS) {
      expect(restNames.has(norm(c.name)), 'dup name: ' + c.name).toBe(false)
      expect(restUrls.has(carDownloadUrl(c).toLowerCase()), 'dup url: ' + c.name).toBe(false)
      expect(restFolders.has(c.acFolderGuess!.toLowerCase()), 'dup folder: ' + c.name).toBe(false)
    }
  })

  it('populates LMP3, LMP2, F3 and F2 grids while keeping Endurance restricted to the 10 top Hypercar/LMP1/Group C prototypes', () => {
    const lmp3 = eligibleCarsFor('lmp3', all)
    const lmp2 = eligibleCarsFor('lmp2', all)
    const f3 = eligibleCarsFor('f3', all)
    const f2 = eligibleCarsFor('f2', all)
    const end = eligibleCarsFor('endurance', all)

    expect(lmp3.length).toBe(5)
    expect(lmp3.map((c) => c.name)).toContain('Adess Nissan 03 LMP3')
    expect(lmp3.map((c) => c.name)).toContain('Ligier JS P320 LMP3')

    expect(lmp2.length).toBe(5)
    expect(lmp2.map((c) => c.name)).toContain('Oreca 07 LMP2')
    expect(lmp2.map((c) => c.name)).toContain('Ligier JS P217 LMP2')
    expect(lmp2.map((c) => c.name)).toContain('Dallara P217 LMP2')

    expect(f3.length).toBe(4)
    expect(f3.map((c) => c.name)).toContain('Dallara F317')
    expect(f3.map((c) => c.name)).toContain('Dallara F312')
    expect(f3.map((c) => c.name)).toContain('Dallara 320')

    expect(f2.length).toBe(4)
    expect(f2.map((c) => c.name)).toContain('Dallara 224 (F2 2024)')
    expect(f2.map((c) => c.name)).toContain('Dallara F2 2018')

    expect(end.length).toBe(10)
    expect(LOOSE_CLASS.lmp3).toEqual(['lmp3'])
    expect(LOOSE_CLASS.lmp2).toEqual(['lmp2'])
    expect(LOOSE_CLASS.endurance).toEqual(['hypercar'])
  })
})

describe('ACO/IMSA Endurance Ladder, FIA Licences & Legacy gt3-endurance Save Compat', () => {
  it('enforces real FIA Appendix L licence gates and grants on LMP3, LMP2, Endurance, F3, F2 and F1', () => {
    expect(LICENCES.map((l) => l.id)).toEqual(['novice', 'club', 'national', 'international', 'rally-novice', 'rally-club', 'rally-national'])
    expect(seriesById('lmp3')?.minLicence).toBe('club')
    expect(seriesById('lmp2')?.minLicence).toBe('national')
    expect(seriesById('endurance')?.minLicence).toBe('international')
    expect(seriesById('f3')?.minLicence).toBe('national')
    expect(seriesById('f2')?.minLicence).toBe('national')
    expect(seriesById('f1')?.minLicence).toBe('international')

    const offer = (id: string) => BRANCH_OFFERS.find((o) => o.id === id)!
    expect(offer('gt3-lmp3').teamName).toBe('RLR MSport')
    expect(offer('gt3-lmp3').grantLicences).toContain('club')
    expect(offer('lmp3-lmp2').teamName).toBe('United Autosports')
    expect(offer('lmp3-lmp2').grantLicences).toEqual(['national'])
    expect(offer('lmp2-endurance').teamName).toBe('AF Corse')
    expect(offer('lmp2-endurance').grantLicences).toEqual(['international'])
    expect(offer('f2-lmp2').teamName).toBe('Inter Europol Competition')
    expect(offer('f2-lmp2').crossover).toBe(true)
    expect(offer('f2-lmp2').grantLicences).toEqual(['national'])
    expect(SERIES.some((s) => s.id === 'lmp3')).toBe(true)
    expect(SERIES.some((s) => s.id === 'lmp2')).toBe(true)
  })

  it('keeps Hypercar, LMP3 and LMP2 unlocked for legacy saves that accepted gt3-endurance', () => {
    const base = startCareer(emptyCareer(), AT)
    const legacy: CareerState = {
      ...base,
      licences: ['novice', 'club', 'national', 'international'],
      inbox: { read: [], starred: [], archived: [], replies: {}, offers: { 'branch:gt3-endurance': { status: 'accepted', at: AT } } }
    }
    expect(seriesGate(legacy, 'lmp3').open).toBe(true)
    expect(seriesGate(legacy, 'lmp2').open).toBe(true)
    expect(seriesGate(legacy, 'endurance').open).toBe(true)
    expect(seriesGate(legacy, 'hypercar').open).toBe(true)
    expect(branchOfferStatus(legacy, 'gt3-lmp3')).toBe('accepted')
    expect(branchOfferStatus(legacy, 'lmp3-lmp2')).toBe('accepted')
    expect(branchOfferStatus(legacy, 'lmp2-endurance')).toBe('accepted')
  })
})

describe('3D Licence model bounding-box framing (fitLicenceModel)', () => {
  const realCardSize = { x: 1.31, y: 1.903, z: 0.143 }
  const realCardCentre = { x: -0.008, y: -0.0005, z: 0.002 }

  it('keeps every corner of a rotating portrait licence card strictly inside [-1, 1] NDC across aspect ratios', () => {
    for (const aspect of [420 / 320, 900 / 340, 320 / 340, 1]) {
      const fovDeg = 32
      const fit = fitLicenceModel({ size: realCardSize, centre: realCardCentre, aspect, fovDeg, fill: 0.78 })
      const tanV = Math.tan((fovDeg * Math.PI) / 360)
      const tanH = tanV * aspect
      const hx = (realCardSize.x * fit.scale) / 2
      const hy = (realCardSize.y * fit.scale) / 2
      const hz = (realCardSize.z * fit.scale) / 2
      let maxNdcX = 0
      let maxNdcY = 0
      for (let step = 0; step < 36; step++) {
        const ang = (step / 36) * Math.PI * 2
        const ca = Math.cos(ang); const sa = Math.sin(ang)
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          const x = sx * hx; const y = sy * hy; const z = sz * hz
          const rx = x * ca + z * sa
          const rz = -x * sa + z * ca
          const depth = fit.cameraZ - rz
          expect(depth).toBeGreaterThan(0.1)
          maxNdcX = Math.max(maxNdcX, Math.abs(rx) / (depth * tanH))
          maxNdcY = Math.max(maxNdcY, Math.abs(y) / (depth * tanV))
        }
      }
      expect(maxNdcX).toBeLessThanOrEqual(0.85)
      expect(maxNdcY).toBeLessThanOrEqual(0.85)
      expect(Math.max(maxNdcX, maxNdcY)).toBeGreaterThan(0.65)
    }
  })

  it('centres an off-origin model accurately after scaling', () => {
    const fit = fitLicenceModel({ size: { x: 2, y: 4, z: 0.2 }, centre: { x: 10, y: -6, z: 2 }, aspect: 420 / 320 })
    expect(fit.scale).toBeCloseTo(0.25)
    expect(fit.offset).toEqual({ x: -2.5, y: 1.5, z: -0.5 })
  })
})
