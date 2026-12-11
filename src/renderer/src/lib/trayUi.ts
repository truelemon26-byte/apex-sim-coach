// v1.5.2 tray during races: small bridge so screens that keep their position in component state (Career tabs) can be restored.
export const careerUi: { tab: string | null; sel: string | null; initial: { tab: string | null; sel: string | null } | null } = { tab: null, sel: null, initial: null }
/** Career reads this once when it mounts (after a reopen from the tray). */
export function takeInitialCareerTab(): { tab: string | null; sel: string | null } | null { const i = careerUi.initial; careerUi.initial = null; return i }
