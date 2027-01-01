$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = Join-Path $env:USERPROFILE 'Downloads\ApexSimCoach\trophy-tmp'
$out = Join-Path $root 'out'; New-Item -ItemType Directory -Force $out | Out-Null
$blender = (Get-ChildItem 'C:\Program Files\Blender Foundation' -Recurse -Filter blender.exe | Select-Object -First 1).FullName
$log = Join-Path $root 'log.txt'
"start $(Get-Date) blender=$blender" | Out-File $log
$zips = Get-ChildItem (Join-Path $env:USERPROFILE 'Desktop\Asseto\trophy\Meshy*.zip') | Where-Object { $_.Name -notmatch '\(1\)' }
foreach ($zf in $zips) {
  $slug = $zf.BaseName -replace '^Meshy_AI_','' -replace '_image-to-3d-texture$','' -replace '_texture(_fbx)?$',''
  $glb = Join-Path $out "$slug.glb"
  if (Test-Path $glb) { "skip $slug" | Out-File $log -Append; continue }
  $work = Join-Path $root $slug; New-Item -ItemType Directory -Force $work | Out-Null
  $z = [System.IO.Compression.ZipFile]::OpenRead($zf.FullName)
  foreach ($e in $z.Entries) { if ($e.Name -match '\.(fbx|png)$' -and $e.Name -notmatch 'emission') { [System.IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $work $e.Name), $true) } }
  $z.Dispose()
  "== $slug $(Get-Date)" | Out-File $log -Append
  & $blender -b --factory-startup -P (Join-Path $root 'trophy_pre.py') -- $work $glb 250000 2>&1 | Select-String 'TRIS|DONE|Error|failed|Traceback' | ForEach-Object { $_.Line } | Out-File $log -Append
  Remove-Item -Recurse -Force $work
}
"ALLDONE $(Get-Date)" | Out-File $log -Append
