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
      close: lib.func('int __stdcall CloseHandle(void* hObject)')
    }
    return true
  } catch (e) {
    console.warn('[shm] koffi unavailable:', (e as Error).message)
    return false
  }
}

const FILE_MAP_READ = 0x0004

export class SharedMemory {
  private handle: any = null
  private view: any = null
  constructor(public name: string, public size: number) {}
  static supported() { return init() }
  open(): boolean {
    if (!init()) return false
    if (this.view) return true
    const h = fns.open(FILE_MAP_READ, 0, this.name)
    if (!h) return false
    const v = fns.map(h, FILE_MAP_READ, 0, 0, this.size)
    if (!v) { fns.close(h); return false }
    this.handle = h; this.view = v
    return true
  }
  read(offset = 0, len = this.size): Buffer | null {
    if (!this.view && !this.open()) return null
    try {
      const ab: ArrayBuffer = k.view(this.view, this.size)
      return Buffer.from(new Uint8Array(ab, offset, len)) // copy (snapshot)
    } catch {
      return null
    }
  }
  close() {
    if (this.view) fns.unmap(this.view)
    if (this.handle) fns.close(this.handle)
    this.view = null; this.handle = null
  }
}
