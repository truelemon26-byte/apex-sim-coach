# Event-driven Spotify now-playing watcher. Uses Windows media sessions, filtered to Spotify.
# Prints one JSON line when the track or the play state changes. No polling loop.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

function StatusName($playback) {
  if (-not $playback) { return 'stopped' }
  switch ([int]$playback.PlaybackStatus) {
    4 { 'playing' }
    5 { 'paused' }
    default { 'stopped' }
  }
}

$script:session = $null
function FindSpotify {
  foreach ($s in $mgr.GetSessions()) {
    $id = [string]$s.SourceAppUserModelId
    if ($id -match 'Spotify') { return $s }
  }
  return $null
}

function Emit {
  try {
    $s = $script:session
    if (-not $s) {
      [Console]::Out.WriteLine('{"title":"","artist":"","status":"stopped"}')
      [Console]::Out.Flush()
      return
    }
    $props = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $status = StatusName ($s.GetPlaybackInfo())
    $title = if ($props) { [string]$props.Title } else { '' }
    $artist = if ($props) { [string]$props.Artist } else { '' }
    $payload = @{ title = $title; artist = $artist; status = $status } | ConvertTo-Json -Compress
    [Console]::Out.WriteLine($payload)
    [Console]::Out.Flush()
  } catch {
    [Console]::Out.WriteLine('{"title":"","artist":"","status":"stopped"}')
    [Console]::Out.Flush()
  }
}

function Bind($s) {
  $script:session = $s
  if ($s) {
    $s.add_MediaPropertiesChanged({ Emit })
    $s.add_PlaybackInfoChanged({ Emit })
  }
  Emit
}

$mgr.add_SessionsChanged({ Bind (FindSpotify) })
Bind (FindSpotify)
while ($true) { Start-Sleep -Seconds 3600 }
