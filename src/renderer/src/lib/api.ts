import type { ApexApi } from '../../../preload'
declare global { interface Window { apex: ApexApi } }

// When the renderer is opened outside Electron (e.g. plain Vite preview) fall back to an in-memory stub.
export const api: ApexApi = window.apex
