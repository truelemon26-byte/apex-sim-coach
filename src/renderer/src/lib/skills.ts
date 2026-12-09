import type { SkillScores } from '@shared/coach/engine'
export const SKILL_KEYS: (keyof SkillScores)[] = ['braking', 'trailBraking', 'throttle', 'cornering', 'consistency', 'carControl']
export const SKILL_LABELS = ['Braking', 'Trail brake', 'Throttle', 'Cornering', 'Consistency', 'Car control']
export const skillValues = (s: SkillScores) => SKILL_KEYS.map((k) => s[k])
