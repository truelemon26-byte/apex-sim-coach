// Content Manager install hand-off. CM's documented command (ArgumentsHandler.Commands.cs, case "install")
// is acmanager://install?url=<encoded download URL>. It only starts a download when that URL is a file
// CM can fetch (a .zip/.7z/.rar, or a file host such as Google Drive or Mega). A web page is not a download.
// This module never invents a URL: it only uses links already stored on the career car.
import type { CareerCar } from './catalog'
import { isSafeExternalUrl } from '../safety'

const ARCHIVE = /\.(zip|7z|rar)(?:$|[?#])/i
const FILE_HOST = /(^|\.)(drive\.google\.com|mega\.nz|mega\.co\.nz|mediafire\.com|dropbox\.com|dropboxusercontent\.com|1drv\.ms|onedrive\.live\.com|yadi\.sk|disk\.yandex\.(com|ru)|adf\.ly)$/i

/** True only for a URL Content Manager's installer can download directly. */
export function isCmDownloadUrl(url: string): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
    if (ARCHIVE.test(u.pathname)) return true
    return FILE_HOST.test(u.hostname)
  } catch { return false }
}

/** CM install URI, or null when the URL is not a direct download. */
export function cmInstallUri(downloadUrl: string): string | null {
  if (!isCmDownloadUrl(downloadUrl)) return null
  return `acmanager://install?url=${encodeURIComponent(downloadUrl)}`
}

/** Accept only an install URI this app built: acmanager://install?url=<direct download>. */
export function isCmInstallUri(uri: string): boolean {
  try {
    const u = new URL(uri)
    if (u.protocol !== 'acmanager:' || u.hostname !== 'install') return false
    const raw = u.searchParams.get('url')
    return !!raw && isCmDownloadUrl(raw) && uri === cmInstallUri(raw)
  } catch { return false }
}

export type CmInstallPlan =
  | { kind: 'install'; uri: string; downloadUrl: string }
  | { kind: 'page'; url: string; label: string }
  | { kind: 'explain'; text: string }

function knownUrls(car: CareerCar): string[] {
  return [...new Set([car.modUrl, car.rec?.url, car.credit?.url].filter((u): u is string => typeof u === 'string' && u.length > 0))]
}

function kunosDlc(car: CareerCar): boolean {
  if (car.sims.some((s) => s.ownership === 'dlc' || !!s.dlcName)) return true
  if (car.rec?.needsDlc) return true
  if (car.rec?.stock && !car.rec.free) return true
  return false
}

function kunosBase(car: CareerCar): boolean {
  if (car.sims.some((s) => s.sim === 'ac' && s.ownership === 'base')) return true
  if (car.rec?.stock && car.rec.free) return true
  return false
}

/** What the Install button should do for this car. Direct downloads win; then a real source page; otherwise an explanation. */
export function cmInstallPlan(car: CareerCar): CmInstallPlan {
  const urls = knownUrls(car)
  const download = urls.find(isCmDownloadUrl)
  if (download) return { kind: 'install', uri: cmInstallUri(download)!, downloadUrl: download }
  const page = urls.find((u) => isSafeExternalUrl(u))
  if (page) {
    const host = new URL(page).hostname.replace(/^www\./, '')
    return { kind: 'page', url: page, label: host.includes('assettoworld.com') ? 'Open on Assetto World' : `Open ${host}` }
  }
  if (kunosDlc(car)) return { kind: 'explain', text: 'No download source; buy/enable the DLC in Steam.' }
  if (kunosBase(car)) return { kind: 'explain', text: 'Included with Assetto Corsa. Enable the car in Content Manager.' }
  return { kind: 'explain', text: 'No download source for this car.' }
}

export function cmInstallCounts(cars: CareerCar[]): { total: number; install: number; page: number; explain: number } {
  const plans = cars.map(cmInstallPlan)
  return { total: cars.length, install: plans.filter((p) => p.kind === 'install').length, page: plans.filter((p) => p.kind === 'page').length, explain: plans.filter((p) => p.kind === 'explain').length }
}
