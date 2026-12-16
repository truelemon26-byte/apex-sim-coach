// T300 fan: the base starts its internal fans when it receives the HID "open" report
// (report 0x60, 0x01 0x05) and stops them on the close report (0x60, 0x01 0x00).
// The device is opened shared so a game can keep the wheel.
import { execFile } from 'child_process'
import { isT300 } from '../shared/t300'

export interface T300Status { detected: boolean; name: string | null; fans: 'on' | 'off' }

let fans: 'on' | 'off' = 'off'

const run = (cmd: string, args: string[]) => new Promise<string>((res) => execFile(cmd, args, { windowsHide: true, timeout: 8000 }, (_e, out) => res(String(out ?? ''))))

export async function detectT300(): Promise<{ detected: boolean; name: string | null }> {
  if (process.platform !== 'win32') return { detected: false, name: null }
  const script = "Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -match 'VID_044F' } | ForEach-Object { $_.FriendlyName + '|' + $_.InstanceId }"
  const out = await run('powershell', ['-NoProfile', '-Command', script])
  for (const line of out.split(/\r?\n/)) {
    const [name, id] = line.split('|')
    if (!name || !id) continue
    const vid = /VID_([0-9A-F]{4})/i.exec(id)
    const pid = /PID_([0-9A-F]{4})/i.exec(id)
    if (isT300(name, vid ? parseInt(vid[1], 16) : undefined, pid ? parseInt(pid[1], 16) : undefined)) return { detected: true, name: name.trim() }
  }
  return { detected: false, name: null }
}

function hid(): { send: (on: boolean) => string | null } | null {
  if (process.platform !== 'win32') return null
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const k = require('koffi')
    const setup = k.load('setupapi.dll')
    const hidlib = k.load('hid.dll')
    const k32 = k.load('kernel32.dll')
    const GUID = k.struct('GUID', { Data1: 'uint32', Data2: 'uint16', Data3: 'uint16', Data4: k.array('uint8', 8) })
    const SP_DEVICE_INTERFACE_DATA = k.struct('SP_DEVICE_INTERFACE_DATA', { cbSize: 'uint32', InterfaceClassGuid: GUID, Flags: 'uint32', Reserved: 'uintptr' })
    const getGuid = hidlib.func('void __stdcall HidD_GetHidGuid(_Out_ GUID *HidGuid)')
    const getClass = setup.func('void* __stdcall SetupDiGetClassDevsW(GUID *ClassGuid, void *Enumerator, void *hwndParent, uint32 Flags)')
    const enumIf = setup.func('int __stdcall SetupDiEnumDeviceInterfaces(void *DeviceInfoSet, void *DeviceInfoData, GUID *InterfaceClassGuid, uint32 MemberIndex, SP_DEVICE_INTERFACE_DATA *DeviceInterfaceData)')
    const detail = setup.func('int __stdcall SetupDiGetDeviceInterfaceDetailW(void *DeviceInfoSet, SP_DEVICE_INTERFACE_DATA *DeviceInterfaceData, void *DeviceInterfaceDetailData, uint32 DeviceInterfaceDetailDataSize, _Out_ uint32 *RequiredSize, void *DeviceInfoData)')
    const destroy = setup.func('int __stdcall SetupDiDestroyDeviceInfoList(void *DeviceInfoSet)')
    const create = k32.func('void* __stdcall CreateFileW(str16 lpFileName, uint32 dwDesiredAccess, uint32 dwShareMode, void *lpSecurityAttributes, uint32 dwCreationDisposition, uint32 dwFlagsAndAttributes, void *hTemplateFile)')
    const close = k32.func('int __stdcall CloseHandle(void *hObject)')
    const setOut = hidlib.func('int __stdcall HidD_SetOutputReport(void *HidDeviceObject, void *ReportBuffer, uint32 ReportBufferLength)')
    const guid = {}
    getGuid(guid)
    const DIGCF_PRESENT = 0x2, DIGCF_DEVICEINTERFACE = 0x10
    const set = getClass(guid, null, null, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE)
    if (!set) return { send: () => 'Could not list HID devices.' }
    const send = (on: boolean): string | null => {
      let sent: string | null = 'No T300 HID interface'
      try {
        for (let i = 0; i < 64; i++) {
          const data: { cbSize: number } = { cbSize: k.sizeof(SP_DEVICE_INTERFACE_DATA) }
          if (!enumIf(set, null, guid, i, data)) break
          const need = [0]
          detail(set, data, null, 0, need, null)
          if (!need[0] || need[0] > 4096) continue
          const buf = Buffer.alloc(need[0])
          buf.writeUInt32LE(8, 0) // cbSize of SP_DEVICE_INTERFACE_DETAIL_DATA_W on x64
          if (!detail(set, data, buf, need[0], need, null)) continue
          const path = buf.toString('utf16le', 4).replace(/\0.*$/, '')
          if (!/vid_044f/i.test(path)) continue
          const h = create(path, 0xC0000000, 3, null, 3, 0, null)
          if (!h) continue
          const report = Buffer.alloc(64)
          report[0] = 0x60
          report[1] = 0x01
          report[2] = on ? 0x05 : 0x00
          const ok = setOut(h, report, report.length)
          close(h)
          if (ok) { sent = null; break }
          sent = 'The wheel did not accept the fan command. Close any app that has it exclusively, then try again.'
        }
      } finally { destroy(set) }
      return sent
    }
    return { send }
  } catch (e) {
    return { send: () => (e as Error).message }
  }
}

export async function t300Status(): Promise<T300Status> {
  const d = await detectT300()
  return { detected: d.detected, name: d.name, fans: d.detected ? fans : 'off' }
}

export async function setT300Fans(on: boolean): Promise<{ ok: boolean; fans: 'on' | 'off'; error?: string }> {
  const d = await detectT300()
  if (!d.detected) return { ok: false, fans, error: 'No Thrustmaster T300 is connected.' }
  const api = hid()
  if (!api) return { ok: false, fans, error: 'Fan control only runs on Windows.' }
  const err = api.send(on)
  if (err) return { ok: false, fans, error: err }
  fans = on ? 'on' : 'off'
  return { ok: true, fans }
}

export const t300Fans = () => fans
export const rememberT300Fans = (v: 'on' | 'off') => { fans = v }
