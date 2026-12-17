// Windows named shared-memory reader via koffi (Node FFI). Not available on other platforms.
/* eslint-disable @typescript-eslint/no-explicit-any */
let k: any = null
let fns: any = null

function init(): boolean {
  if (process.platform !== 'win32') return false
  if (fns) return true
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    k = require('koffi')
    const lib = k.load('kernel32.dll')
    fns = {
      open: lib.func('void* __stdcall OpenFileMappingW(uint32_t dwDesiredAccess, int bInheritHandle, str16 lpName)'),
      map: lib.func('void* __stdcall MapViewOfFile(void* hFileMappingObject, uint32_t dwDesiredAccess, uint32_t dwFileOffsetHigh, uint32_t dwFileOffsetLow, uintptr_t dwNumberOfBytesToMap)'),
      unmap: lib.func('int __stdcall UnmapViewOfFile(void* lpBaseAddress)'),
      close: lib.func('int __stdcall CloseHandle(void* hObject)'),
      // koffi.view() creates an external ArrayBuffer, which Electron's V8 memory cage forbids
      // ("This runtime does not support external buffers"). Copy with RtlMoveMemory instead.
      copy: lib.func('void __stdcall RtlMoveMemory(_Out_ void *dst, void *src, uintptr_t len)')
    }
    return true
  } catch (e) {
    console.warn('[shm] koffi unavailable:', (e as Error).message)
    return false
  }
}

const FILE_MAP_READ = 0x0004

/** Last read error per mapping, surfaced in connector status instead of a silent "Waiting for the sim". */
export const shmErrors = {
  map: new Map<string, string>(),
  note(name: string, msg: string) {
    if (this.map.get(name) === msg) return
    this.map.set(name, msg)
    console.error(`[shm] ${name}: shared memory read failed: ${msg}`)
  },
  clear(name: string) { this.map.delete(name) },
  get(names: string[]): string | undefined {
    for (const n of names) { const e = this.map.get(n); if (e) return e }
    return undefined
  }
}

export class SharedMemory {
  private handle: any = null
  private view: any = null
  constructor(public name: string, public size: number) {}
  static supported() { return init() }
  /** Successful opens since construction (a re-open after a drop counts). */
  opens = 0
  open(): boolean {
    if (!init()) return false
    if (this.view) return true
    // v1.5.33: an FFI error while opening must never escape into the 60 Hz poll
    try {
      const h = fns.open(FILE_MAP_READ, 0, this.name)
      if (!h) return false
      const v = fns.map(h, FILE_MAP_READ, 0, 0, this.size)
      if (!v) { try { fns.close(h) } catch { /* already gone */ } return false }
      this.handle = h; this.view = v
      this.opens++
      return true
    } catch (e) {
      shmErrors.note(this.name, `open failed: ${(e as Error).message}`)
      this.view = null; this.handle = null
      return false
    }
  }
  get isOpen() { return !!this.view }
  /**
   * Copies [offset, offset+len) of the mapped view into a fresh Buffer (snapshot).
   * Honours offset/len; never uses koffi.view (unsupported inside Electron).
   */
  read(offset = 0, len = this.size - offset): Buffer | null {
    if (!this.view && !this.open()) return null
    if (!Number.isInteger(offset) || !Number.isInteger(len) || offset < 0 || len <= 0 || offset + len > this.size) {
      shmErrors.note(this.name, `Invalid shared-memory range offset=${offset} len=${len} (mapped ${this.size})`)
      return null
    }
    try {
      const b = Buffer.allocUnsafe(len)
      fns.copy(b, (k.address(this.view) as bigint) + BigInt(offset), len)
      shmErrors.clear(this.name)
      return b
    } catch (e) {
      // Fallback: koffi.decode of uint8_t[len] (also verified inside Electron)
      try {
        const u8 = k.decode(this.view, offset, 'uint8_t', len) as Uint8Array
        shmErrors.clear(this.name)
        return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength)
      } catch (e2) {
        shmErrors.note(this.name, `${(e as Error).message}; fallback: ${(e2 as Error).message}`)
        // v1.5.33: a view that cannot be copied is dropped; the next read re-opens the mapping
        this.close()
        return null
      }
    }
  }
  close() {
    try { if (this.view) fns.unmap(this.view) } catch { /* already unmapped */ }
    try { if (this.handle) fns.close(this.handle) } catch { /* already closed */ }
    this.view = null; this.handle = null
  }
}
