// Windows Core Audio helper. Written to disk at runtime because PowerShell cannot
// read a script from inside the asar archive. Uses ISimpleAudioVolume per process.
export const SESSION_AUDIO_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
  [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
  [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr client);
  [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr client);
}

[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection {
  [PreserveSig] int GetCount(out uint count);
  [PreserveSig] int Item(uint index, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
  [PreserveSig] int OpenPropertyStore(int access, out IntPtr properties);
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
  [PreserveSig] int GetState(out int state);
}

[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
  [PreserveSig] int GetAudioSessionControl(IntPtr sessionGuid, uint streamFlags, out IAudioSessionControl control);
  [PreserveSig] int GetSimpleAudioVolume(IntPtr sessionGuid, uint streamFlags, out ISimpleAudioVolume volume);
  [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessions);
  [PreserveSig] int RegisterSessionNotification(IntPtr notify);
  [PreserveSig] int UnregisterSessionNotification(IntPtr notify);
  [PreserveSig] int RegisterDuckNotification([MarshalAs(UnmanagedType.LPWStr)] string sessionId, IntPtr notify);
  [PreserveSig] int UnregisterDuckNotification(IntPtr notify);
}

[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
  [PreserveSig] int GetCount(out int count);
  [PreserveSig] int GetSession(int index, out IAudioSessionControl session);
}

[ComImport, Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl {
  [PreserveSig] int GetState(out int state);
  [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
  [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string name, ref Guid context);
  [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
  [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid context);
  [PreserveSig] int GetGroupingParam(out Guid grouping);
  [PreserveSig] int SetGroupingParam(ref Guid grouping, ref Guid context);
  [PreserveSig] int RegisterAudioSessionNotification(IntPtr notify);
  [PreserveSig] int UnregisterAudioSessionNotification(IntPtr notify);
}

[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
  [PreserveSig] int GetState(out int state);
  [PreserveSig] int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)] out string name);
  [PreserveSig] int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)] string name, ref Guid context);
  [PreserveSig] int GetIconPath([MarshalAs(UnmanagedType.LPWStr)] out string path);
  [PreserveSig] int SetIconPath([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid context);
  [PreserveSig] int GetGroupingParam(out Guid grouping);
  [PreserveSig] int SetGroupingParam(ref Guid grouping, ref Guid context);
  [PreserveSig] int RegisterAudioSessionNotification(IntPtr notify);
  [PreserveSig] int UnregisterAudioSessionNotification(IntPtr notify);
  [PreserveSig] int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
  [PreserveSig] int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string id);
  [PreserveSig] int GetProcessId(out uint pid);
  [PreserveSig] int IsSystemSoundsSession();
  [PreserveSig] int SetDuckingPreference(bool optOut);
}

[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume {
  [PreserveSig] int SetMasterVolume(float level, ref Guid context);
  [PreserveSig] int GetMasterVolume(out float level);
  [PreserveSig] int SetMute(bool mute, ref Guid context);
  [PreserveSig] int GetMute(out bool mute);
}

public static class ApexSessionAudio {
  static readonly Guid EnumeratorClsid = new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E");
  static readonly Guid ManagerIid = new Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");

  static IMMDeviceEnumerator Enumerator() {
    return (IMMDeviceEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(EnumeratorClsid));
  }

  static string ExeOf(uint pid) {
    if (pid == 0) return "";
    try { return Process.GetProcessById((int)pid).ProcessName + ".exe"; }
    catch { return ""; }
  }

  static void EachVolume(Action<uint, string, ISimpleAudioVolume> visit) {
    var enumerator = Enumerator();
    IMMDeviceCollection devices;
    Marshal.ThrowExceptionForHR(enumerator.EnumAudioEndpoints(0, 1, out devices));
    uint count;
    Marshal.ThrowExceptionForHR(devices.GetCount(out count));
    for (uint i = 0; i < count; i++) {
      IMMDevice device;
      if (devices.Item(i, out device) != 0 || device == null) continue;
      object raw;
      Guid iid = ManagerIid;
      if (device.Activate(ref iid, 23, IntPtr.Zero, out raw) != 0 || raw == null) continue;
      var manager = (IAudioSessionManager2)raw;
      IAudioSessionEnumerator sessions;
      if (manager.GetSessionEnumerator(out sessions) != 0 || sessions == null) continue;
      int n;
      sessions.GetCount(out n);
      for (int s = 0; s < n; s++) {
        IAudioSessionControl control;
        if (sessions.GetSession(s, out control) != 0 || control == null) continue;
        var control2 = control as IAudioSessionControl2;
        var volume = control as ISimpleAudioVolume;
        if (control2 == null || volume == null) continue;
        uint pid;
        if (control2.GetProcessId(out pid) != 0 || pid == 0) continue;
        string exe = ExeOf(pid);
        if (exe.Length == 0) continue;
        visit(pid, exe, volume);
      }
    }
  }

  public static string List() {
    var seen = new HashSet<string>();
    var lines = new List<string>();
    EachVolume((pid, exe, volume) => {
      string key = pid.ToString(CultureInfo.InvariantCulture);
      if (!seen.Add(key)) return;
      float level;
      if (volume.GetMasterVolume(out level) != 0) return;
      lines.Add(pid.ToString(CultureInfo.InvariantCulture) + "|" + exe + "|" + level.ToString("0.###", CultureInfo.InvariantCulture));
    });
    return string.Join("\n", lines);
  }

  public static void Set(int pid, float level) {
    if (level < 0f) level = 0f;
    if (level > 1f) level = 1f;
    Guid context = Guid.Empty;
    EachVolume((found, exe, volume) => {
      if ((int)found != pid) return;
      volume.SetMasterVolume(level, ref context);
    });
  }
}
"@

$cmd = $args[0]
if ($cmd -eq 'list') {
  [ApexSessionAudio]::List()
  exit 0
}
if ($cmd -eq 'set') {
  for ($i = 1; $i -lt $args.Count; $i++) {
    $parts = $args[$i].Split('=')
    if ($parts.Count -ne 2) { continue }
    $pidValue = 0
    $level = 0.0
    if (-not [int]::TryParse($parts[0], [ref]$pidValue)) { continue }
    if (-not [double]::TryParse($parts[1], [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$level)) { continue }
    [ApexSessionAudio]::Set($pidValue, [float]$level)
  }
  exit 0
}
exit 2
`
