// Thrustmaster T300 identity. Fan commands are Windows HID (main/t300.ts).

export const T300_VENDOR = 0x044f
/** T300 RS, Ferrari Integral, and the Advanced Mode Racer identity the base uses on PC. */
export const T300_PIDS = new Set([0xb66d, 0xb66e, 0xb66f])

export function isT300(name: string, vid?: number, pid?: number): boolean {
  if (vid === T300_VENDOR && pid != null && T300_PIDS.has(pid)) return true
  return /t300/i.test(name)
}
