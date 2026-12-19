// Windows Core Audio session volumes. Spotify and Crew Chief go to 100% when a session starts.
// acs.exe is ducked to the engine volume. SpotWheel can still change Spotify afterwards.
export const SESSION_AUDIO_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int NotImpl1(); [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { [PreserveSig] int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface); }
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 { int NotImpl1(); int NotImpl2(); [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessions); }
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator { [PreserveSig] int GetCount(out int count); [PreserveSig] int GetSession(int index, out IAudioSessionControl session); }
[ComImport, Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl { int n1(); int n2(); int n3(); int n4(); int n5(); int n6(); int n7(); int n8(); int n9(); }
[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 { int n1(); int n2(); int n3(); int n4(); int n5(); int n6(); int n7(); int n8(); int n9(); int n10(); [PreserveSig] int GetProcessId(out uint pid); }
[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume { [PreserveSig] int SetMasterVolume(float level, ref Guid ctx); [PreserveSig] int GetMasterVolume(out float level); }
public static class ApexMix {
  public static string Run(string mode, float engine, float spotify) {
    var en = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    IMMDevice dev; Marshal.ThrowExceptionForHR(en.GetDefaultAudioEndpoint(0, 1, out dev));
    Guid iid = typeof(IAudioSessionManager2).GUID; object o;
    Marshal.ThrowExceptionForHR(dev.Activate(ref iid, 23, IntPtr.Zero, out o));
    var mgr = (IAudioSessionManager2)o; IAudioSessionEnumerator list; Marshal.ThrowExceptionForHR(mgr.GetSessionEnumerator(out list));
    int n; list.GetCount(out n); var lines = new System.Collections.Generic.List<string>();
    for (int i = 0; i < n; i++) {
      IAudioSessionControl ctl; list.GetSession(i, out ctl);
      var ctl2 = (IAudioSessionControl2)ctl; uint pid; ctl2.GetProcessId(out pid);
      string exe = ""; try { exe = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName + ".exe"; } catch {}
      var vol = (ISimpleAudioVolume)ctl; float cur; vol.GetMasterVolume(out cur);
      float next = cur;
      if (mode == "apply") {
        if (exe.Equals("Spotify.exe", StringComparison.OrdinalIgnoreCase) || exe.Equals("CrewChiefV4.exe", StringComparison.OrdinalIgnoreCase)) next = 1f;
        if (exe.Equals("acs.exe", StringComparison.OrdinalIgnoreCase) || exe.Equals("acs_pro.exe", StringComparison.OrdinalIgnoreCase)) next = engine;
        Guid g = Guid.Empty; vol.SetMasterVolume(next, ref g);
      }
      lines.Add(exe + "|" + pid + "|" + cur.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }
    return string.Join("\\n", lines);
  }
}
"@
$mode = $args[0]; $engine = [float]$args[1]; $spotify = [float]$args[2]
[ApexMix]::Run($mode, $engine, $spotify)
`
