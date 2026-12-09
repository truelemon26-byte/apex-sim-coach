import { fetchWiki } from './fetch-wiki'
import { fetchOsm } from './fetch-osm'
import { buildData } from './build'
export async function main(step: string, args: string[]) {
  const force = args.includes('--force')
  if (step === 'fetch' || step === 'all') await fetchWiki(force)
  if (step === 'osm' || step === 'all') await fetchOsm(force)
  if (step === 'build' || step === 'all') buildData()
}
