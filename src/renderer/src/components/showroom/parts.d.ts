export function partBlob(mesh: { name?: string; material?: { name?: string; shader?: string; map?: { name?: string } | null } | null; userData?: { diffuse?: string; shader?: string } }): string
export function classifyPart(mesh: { name?: string; material?: { name?: string; shader?: string; map?: { name?: string } | null } | null; userData?: { diffuse?: string; shader?: string } }): 'plate' | 'calipers' | 'tyre' | 'glass' | 'interior' | 'alloys' | 'exterior' | 'trim' | 'skip'
export function matchesCategory(mesh: { name?: string; material?: { name?: string; shader?: string; map?: { name?: string } | null } | null; userData?: { diffuse?: string; shader?: string } }, category: string): boolean
export function categoryMaps(root: { traverse?: (fn: (mesh: unknown) => void) => void } | null | undefined, category: string): string[]
export function keepCategoryMap(category: string, owners: Iterable<string> | null | undefined, mapName: string): boolean
export function paintMapName(name: string): boolean
