// Content scans (folder walks, library rescans, mod checks) run at start-up and before a launch.
// While a session is live they are refused, and callers use the in-memory library instead.

let sessionActive = false
let scans = 0

export function setContentSessionActive(active: boolean) { sessionActive = active }
export function contentSessionActive() { return sessionActive }
export function contentScanCount() { return scans }

/** Record a disk scan. Returns false when a session is live, so the caller must not walk folders. */
export function beginContentScan(kind: string): boolean {
  if (sessionActive) return false
  scans++
  void kind
  return true
}

export function _resetContentGate() { sessionActive = false; scans = 0 }
