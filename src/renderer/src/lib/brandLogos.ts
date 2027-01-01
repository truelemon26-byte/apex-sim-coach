const LOGOS = import.meta.glob('../assets/logos/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const BRANDS = import.meta.glob('../assets/brands/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const EXTS = ['.svg', '.png', '.webp', '.jpg'] as const

function lookup(map: Record<string, string>, key: string): string | null {
  for (const ext of EXTS) {
    const suffix = `/${key}${ext}`
    const hit = Object.entries(map).find(([path]) => path.endsWith(suffix))
    if (hit) return hit[1]
  }
  return null
}

export function brandLogo(key: string | undefined): string | null {
  if (!key) return null
  const k = key.trim().toLowerCase()
  return lookup(LOGOS, k) ?? lookup(BRANDS, k)
}
