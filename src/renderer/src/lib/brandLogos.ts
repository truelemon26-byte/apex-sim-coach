const LOGOS = import.meta.glob('../assets/logos/*.{png,svg,webp,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export function brandLogo(key: string | undefined): string | null {
  if (!key) return null
  const hit = Object.entries(LOGOS).find(([path]) => path.endsWith(`/${key}.png`) || path.endsWith(`/${key}.svg`) || path.endsWith(`/${key}.webp`) || path.endsWith(`/${key}.jpg`))
  return hit?.[1] ?? null
}
