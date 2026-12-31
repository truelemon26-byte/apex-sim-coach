// Fits a showroom alloy into the AC skin the same way Drive 1.0.51 drive-14 did:
// write apex_alloy.kn5 and a CSP model-replacement block that hides the stock rims.
import { existsSync, promises as fs } from 'fs'
import { basename, join } from 'path'
import { backupSkin, findKn5 } from './showroom'
import { scanKn5Parts } from './customSkin'

export const ALLOY_KN5_META: Record<string, { file: string; diam: number; width: number }> = {
  'bmw-m-826m': { file: 'bmw-826m.kn5', diam: 0.457, width: 0.1304 },
  'subaru-sti-5spoke': { file: 'subaru-sti-5spoke.kn5', diam: 0.457, width: 0.2205 },
  'vw-estoril': { file: 'vw-estoril.kn5', diam: 0.4826, width: 0.2331 },
  'oz-rally-racing': { file: 'oz-rally-racing.kn5', diam: 0.4574, width: 0.1602 },
  'oz-superturismo-lm': { file: 'oz-superturismo-lm.kn5', diam: 0.4573, width: 0.1965 },
  'oz-ultraleggera-hlt': { file: 'oz-ultraleggera-hlt.kn5', diam: 0.4577, width: 0.1992 },
  'oz-leggera-hlt': { file: 'oz-leggera-hlt.kn5', diam: 0.4571, width: 0.2064 },
  'oz-superturismo-evo': { file: 'oz-superturismo-evo.kn5', diam: 0.4573, width: 0.1865 },
  'oz-formula-hlt': { file: 'oz-formula-hlt.kn5', diam: 0.4573, width: 0.1859 },
  'bbs-lm': { file: 'bbs-lm.kn5', diam: 0.4572, width: 0.2345 },
  'volk-te037': { file: 'volk-te037.kn5', diam: 0.4572, width: 0.2609 },
  'rotiform-six': { file: 'rotiform-six.kn5', diam: 0.4572, width: 0.2797 },
  'yokohama-avs-5': { file: 'yokohama-avs-5.kn5', diam: 0.4572, width: 0.254 },
  'vossen-lc109t': { file: 'vossen-lc109t.kn5', diam: 0.4572, width: 0.2143 },
  'tsw-sebring': { file: 'tsw-sebring.kn5', diam: 0.4572, width: 0.219 },
  'bbs-e07': { file: 'bbs-e07.kn5', diam: 0.4577, width: 0.2022 },
  'bbs-super-rs': { file: 'bbs-super-rs.kn5', diam: 0.4573, width: 0.2043 },
  'bbs-ch-r': { file: 'bbs-ch-r.kn5', diam: 0.4575, width: 0.2089 },
  'bbs-fi-r': { file: 'bbs-fi-r.kn5', diam: 0.4574, width: 0.1996 },
  'bbs-ci-r': { file: 'bbs-ci-r.kn5', diam: 0.4575, width: 0.2124 },
  'fox-five-double-spoke': { file: 'fox-five-double-spoke.kn5', diam: 0.4572, width: 0.1890 },
  'fox-multi-spoke': { file: 'fox-multi-spoke.kn5', diam: 0.4572, width: 0.2146 },
  'fox-black-red': { file: 'fox-black-red.kn5', diam: 0.4574, width: 0.1911 },
  'fox-black-silver-close': { file: 'fox-black-silver-close.kn5', diam: 0.4572, width: 0.2214 },
  'fox-black-silver-five': { file: 'fox-black-silver-five.kn5', diam: 0.4573, width: 0.2005 },
  'fox-black-silver-multi': { file: 'fox-black-silver-multi.kn5', diam: 0.4572, width: 0.1681 },
  'fox-black-multi': { file: 'fox-black-multi.kn5', diam: 0.4572, width: 0.1621 },
  'fox-heavy-duty-black': { file: 'fox-heavy-duty-black.kn5', diam: 0.4572, width: 0.2004 },
  'fox-midnight-spoke': { file: 'fox-midnight-spoke.kn5', diam: 0.4573, width: 0.2033 },
  'fox-motorsport': { file: 'fox-motorsport.kn5', diam: 0.4572, width: 0.1761 },
  'fox-silver-spoke': { file: 'fox-silver-spoke.kn5', diam: 0.4572, width: 0.1908 }
}

const RIM = /(?:^|[^a-z0-9])(rim|rims|alloy|alloys|cerchion[ei]|cerchi|felge|jante|spoke|spokes|hub)(?:[^a-z0-9]|$)/i
const TYRE = /tyre|tire|gomma|rubber|tread/i

export function resolveAlloyKn5(alloyId: string): string | null {
  const meta = ALLOY_KN5_META[alloyId]
  if (!meta) return null
  const candidates = [
    join(__dirname, 'assets', 'alloys-kn5', meta.file),
    join(__dirname, '..', 'assets', 'alloys-kn5', meta.file),
    join(process.cwd(), 'src', 'main', 'assets', 'alloys-kn5', meta.file),
    join(process.cwd(), 'out', 'main', 'assets', 'alloys-kn5', meta.file)
  ]
  return candidates.find((p) => existsSync(p)) ?? null
}

function stripApexAlloy(cfg: string): string {
  return cfg.replace(/\[MODEL_REPLACEMENT_\d+APEX_(?:HIDE_RIMS|WHEEL_\w+)\][^[]*/g, '')
}

export async function fitAlloy(carRoot: string, skin: string, alloyId: string | undefined): Promise<string[]> {
  const skinDir = join(carRoot, 'skins', skin || 'default')
  const cfgPath = join(skinDir, 'ext_config.ini')
  const wrote: string[] = []
  if (!alloyId || alloyId === 'stock') {
    await fs.unlink(join(skinDir, 'apex_alloy.kn5')).catch(() => {})
    try {
      const old = await fs.readFile(cfgPath, 'utf8')
      const next = stripApexAlloy(old)
      if (next !== old) await fs.writeFile(cfgPath, next)
    } catch { /* no config yet */ }
    return wrote
  }
  const meta = ALLOY_KN5_META[alloyId]
  const src = resolveAlloyKn5(alloyId)
  if (!meta || !src) return wrote
  await fs.mkdir(skinDir, { recursive: true })
  await backupSkin(skinDir)
  await fs.copyFile(src, join(skinDir, 'apex_alloy.kn5'))
  wrote.push('apex_alloy.kn5')

  const kn5 = await findKn5(carRoot, basename(carRoot))
  let hide: string[] = []
  let model = 'car.kn5'
  if (kn5) {
    model = basename(kn5)
    try {
      hide = scanKn5Parts(await fs.readFile(kn5)).parts
        .filter((p) => RIM.test(p.mesh) && !TYRE.test(p.mesh) && !/steer|sw_/i.test(p.mesh))
        .map((p) => p.mesh)
    } catch { hide = [] }
  }
  const targetDiam = 0.66 * 0.68
  const sx = +(Math.max(targetDiam * 0.24, Math.min(targetDiam * 0.65, targetDiam * 0.42)) / meta.width).toFixed(4)
  const sy = +(targetDiam / meta.diam).toFixed(4)
  const lines: string[] = []
  let sec = 0
  if (hide.length) lines.push(`[MODEL_REPLACEMENT_${sec++}APEX_HIDE_RIMS]`, 'ACTIVE = 1', `FILE = ${model}`, `HIDE = ${hide.join(', ')}`, '')
  for (const slot of ['LF', 'RF', 'LR', 'RR']) {
    const right = slot === 'RF' || slot === 'RR'
    lines.push(
      `[MODEL_REPLACEMENT_${sec++}APEX_WHEEL_${slot}]`,
      'ACTIVE = 1',
      `FILE = ${model}`,
      'INSERT = apex_alloy.kn5',
      `INSERT_IN = WHEEL_${slot}`,
      'MULTIPLE = 1',
      `SCALE = ${sx}, ${sy}, ${sy}`,
      `ROTATION = ${right ? '180, 0, 0' : '0, 0, 0'}`,
      'OFFSET = 0, 0, 0',
      ''
    )
  }
  let prev = ''
  try { prev = await fs.readFile(cfgPath, 'utf8') } catch { prev = '' }
  await fs.writeFile(cfgPath, stripApexAlloy(prev).trimEnd() + '\n\n' + lines.join('\n'))
  wrote.push('ext_config.ini')
  return wrote
}
