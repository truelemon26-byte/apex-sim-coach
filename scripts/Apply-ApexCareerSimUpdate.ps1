# Applies a verified Apex Career Sim delta package to an existing install.
# Does not touch career saves. Those stay in %APPDATA%\Apex Sim Coach and are never opened or copied.
# Usage:
#   powershell -ExecutionPolicy Bypass -File Apply-ApexCareerSimUpdate.ps1 -PackagePath .\Apex-Career-Sim-Update-1.0.56-to-1.0.57.zip -PackageSha256 <hex>
param(
  [Parameter(Mandatory = $true)][string]$PackagePath,
  [Parameter(Mandatory = $true)][string]$PackageSha256,
  [string]$InstallDir = 'C:\Users\liamg\AppData\Local\Programs\Apex Sim Coach\Apex Career Sim',
  [switch]$CloseApp,
  [switch]$NonInteractive,
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
$ProductName = 'Apex Career Sim'
$ProcessName = 'Apex Career Sim'

function Write-Step([string]$Message) { Write-Host "[apex-update] $Message" }

function Get-Sha256([string]$Path) {
  return (Get-FileHash -Algorithm SHA256 -Path $Path).Hash.ToLowerInvariant()
}

function Get-AsarEntrySha256([string]$Asar, $Index, $Entry) {
  $stream = [IO.File]::OpenRead($Asar)
  try {
    $stream.Position = $Index.Base + [int64]$Entry.Offset
    $sha = [Security.Cryptography.SHA256]::Create()
    $buffer = New-Object byte[] 1048576
    $left = [int64]$Entry.Size
    while ($left -gt 0) {
      $take = [Math]::Min([int64]$buffer.Length, $left)
      $n = $stream.Read($buffer, 0, [int]$take)
      if ($n -le 0) { throw "Could not read an app.asar entry" }
      [void]$sha.TransformBlock($buffer, 0, $n, $null, 0)
      $left -= $n
    }
    [void]$sha.TransformFinalBlock(@(), 0, 0)
    return ([BitConverter]::ToString($sha.Hash) -replace '-', '').ToLowerInvariant()
  } finally {
    $stream.Close()
  }
}

function Test-AllowedCurrent([string]$Actual, $Allowed, [bool]$AllowAbsent, [bool]$Present) {
  if (-not $Present) { return $AllowAbsent }
  foreach ($hash in @($Allowed)) {
    if ($Actual -eq ([string]$hash).ToLowerInvariant()) { return $true }
  }
  return $false
}

function Read-AsarIndex([string]$Path) {
  $stream = [IO.File]::OpenRead($Path)
  try {
    $sizeBuf = New-Object byte[] 8
    [void]$stream.Read($sizeBuf, 0, 8)
    $headerSize = [BitConverter]::ToUInt32($sizeBuf, 4)
    $headerBuf = New-Object byte[] $headerSize
    [void]$stream.Read($headerBuf, 0, $headerSize)
    $stringSize = [BitConverter]::ToUInt32($headerBuf, 4)
    $json = [Text.Encoding]::UTF8.GetString($headerBuf, 8, $stringSize)
    $header = $json | ConvertFrom-Json
    return @{ Header = $header; Base = 8 + $headerSize }
  } finally {
    $stream.Close()
  }
}

function Get-AsarFiles($Node, [string]$Prefix, $Files) {
  foreach ($prop in $Node.files.PSObject.Properties) {
    $rel = if ($Prefix) { "$Prefix/$($prop.Name)" } else { $prop.Name }
    if ($prop.Value.files) { Get-AsarFiles $prop.Value $rel $Files }
    elseif (-not $prop.Value.unpacked) { $Files.Add([pscustomobject]@{ Path = $rel; Size = [int64]$prop.Value.size; Offset = [int64]$prop.Value.offset }) }
  }
}

function Get-AsarNode($Header, [string]$Path) {
  $node = $Header
  foreach ($part in $Path.Split('/')) { $node = $node.files.$part }
  return $node
}

function Set-AsarNode($Header, [string]$Path, $Value) {
  $parts = $Path.Split('/')
  $node = $Header
  for ($i = 0; $i -lt $parts.Length - 1; $i++) {
    if (-not $node.files.($parts[$i])) {
      $node.files | Add-Member -NotePropertyName $parts[$i] -NotePropertyValue ([pscustomobject]@{ files = [pscustomobject]@{} })
    }
    $node = $node.files.($parts[$i])
  }
  $node.files | Add-Member -NotePropertyName $parts[-1] -NotePropertyValue $Value -Force
}

function Remove-AsarNode($Header, [string]$Path) {
  $parts = $Path.Split('/')
  $node = $Header
  for ($i = 0; $i -lt $parts.Length - 1; $i++) { $node = $node.files.($parts[$i]) }
  $node.files.PSObject.Properties.Remove($parts[-1])
}

function Get-EntryIntegrity([string]$Path) {
  $sha = [Security.Cryptography.SHA256]::Create()
  $stream = [IO.File]::OpenRead($Path)
  try {
    $hash = ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant()
  } finally { $stream.Close(); $sha.Dispose() }
  $blocks = New-Object System.Collections.Generic.List[string]
  $stream = [IO.File]::OpenRead($Path)
  try {
    $buffer = New-Object byte[] 4194304
    while (($n = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
      $piece = [Security.Cryptography.SHA256]::Create()
      $blocks.Add((([BitConverter]::ToString($piece.ComputeHash($buffer, 0, $n)) -replace '-', '').ToLowerInvariant()))
      $piece.Dispose()
    }
    if (($stream.Length % 4194304) -eq 0) {
      $piece = [Security.Cryptography.SHA256]::Create()
      $blocks.Add((([BitConverter]::ToString($piece.ComputeHash([byte[]]@())) -replace '-', '').ToLowerInvariant()))
      $piece.Dispose()
    }
  } finally { $stream.Close() }
  return [pscustomobject]@{ algorithm = 'SHA256'; hash = $hash; blockSize = 4194304; blocks = $blocks }
}

function Write-AsarPatch([string]$OldAsar, [string]$EntryRoot, $Entries, $Removals, [string]$Dest) {
  $old = Read-AsarIndex $OldAsar
  $oldFiles = New-Object System.Collections.Generic.List[object]
  Get-AsarFiles $old.Header '' $oldFiles
  $oldMap = @{}
  foreach ($item in $oldFiles) { $oldMap[$item.Path] = $item }
  $header = $old.Header
  $writes = @{}
  foreach ($entry in @($Entries)) {
    if (-not $entry) { continue }
    $present = $oldMap.ContainsKey([string]$entry.path)
    if ([string]$entry.mode -eq 'addIfAbsent' -and $present) { continue }
    $payload = Join-Path $EntryRoot (([string]$entry.path) -replace '/', '\')
    if (-not (Test-Path -LiteralPath $payload)) { throw "Update package is missing asar entry $($entry.path)" }
    $writes[[string]$entry.path] = $payload
    $info = Get-Item -LiteralPath $payload
    $node = [pscustomobject]@{ size = [int64]$info.Length; offset = '0'; integrity = (Get-EntryIntegrity $payload) }
    Set-AsarNode $header ([string]$entry.path) $node
  }
  foreach ($entry in @($Removals)) {
    if ($entry -and $oldMap.ContainsKey([string]$entry.path)) { Remove-AsarNode $header ([string]$entry.path) }
  }
  $ordered = New-Object System.Collections.Generic.List[object]
  Get-AsarFiles $header '' $ordered
  $offset = [int64]0
  foreach ($item in $ordered) {
    $node = Get-AsarNode $header $item.Path
    $node.offset = [string]$offset
    $size = if ($writes.ContainsKey($item.Path)) { (Get-Item -LiteralPath $writes[$item.Path]).Length } else { $oldMap[$item.Path].Size }
    $node.size = [int64]$size
    $offset += [int64]$size
  }
  $json = $header | ConvertTo-Json -Compress -Depth 100
  $jsonBytes = [Text.Encoding]::UTF8.GetBytes($json)
  $payloadSize = 4 + $jsonBytes.Length
  $padded = [int](($payloadSize + 3) -band (-bnot 3))
  $headerSize = 4 + $padded
  $out = [IO.File]::Create($Dest)
  $oldStream = [IO.File]::OpenRead($OldAsar)
  try {
    $prefix = New-Object byte[] 16
    [BitConverter]::GetBytes([uint32]4).CopyTo($prefix, 0)
    [BitConverter]::GetBytes([uint32]$headerSize).CopyTo($prefix, 4)
    [BitConverter]::GetBytes([uint32]$padded).CopyTo($prefix, 8)
    [BitConverter]::GetBytes([uint32]$jsonBytes.Length).CopyTo($prefix, 12)
    $out.Write($prefix, 0, 16)
    $out.Write($jsonBytes, 0, $jsonBytes.Length)
    if ($padded -gt $payloadSize) { $out.Write((New-Object byte[] ($padded - $payloadSize)), 0, $padded - $payloadSize) }
    $buffer = New-Object byte[] 1048576
    foreach ($item in $ordered) {
      if ($writes.ContainsKey($item.Path)) {
        $in = [IO.File]::OpenRead($writes[$item.Path])
        try { while (($n = $in.Read($buffer, 0, $buffer.Length)) -gt 0) { $out.Write($buffer, 0, $n) } }
        finally { $in.Close() }
      } else {
        $src = $oldMap[$item.Path]
        $oldStream.Position = $old.Base + $src.Offset
        $left = $src.Size
        while ($left -gt 0) {
          $take = [Math]::Min([int64]$buffer.Length, $left)
          $n = $oldStream.Read($buffer, 0, [int]$take)
          if ($n -le 0) { throw "Could not read $($item.Path) from the installed app.asar" }
          $out.Write($buffer, 0, $n)
          $left -= $n
        }
      }
    }
  } finally {
    $oldStream.Close()
    $out.Close()
  }
}

function Test-Writable([string]$Dir) {
  try {
    $probe = Join-Path $Dir ('.apex-write-probe-' + [guid]::NewGuid().ToString('n'))
    [IO.File]::WriteAllText($probe, 'ok')
    Remove-Item -LiteralPath $probe -Force
    return $true
  } catch {
    return $false
  }
}

function Find-UninstallKey {
  $roots = @(
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  foreach ($root in $roots) {
    $hits = Get-ItemProperty $root -ErrorAction SilentlyContinue | Where-Object {
      $_.DisplayName -eq $ProductName -or $_.DisplayName -like "$ProductName*"
    }
    if ($hits) { return @($hits)[0] }
  }
  return $null
}

function Find-InstallDir([string]$Requested) {
  if ($Requested) {
    if (-not (Test-Path -LiteralPath $Requested)) { throw "Install directory not found: $Requested" }
    return (Resolve-Path -LiteralPath $Requested).Path
  }
  $key = Find-UninstallKey
  if ($key -and $key.InstallLocation -and (Test-Path -LiteralPath $key.InstallLocation)) {
    return (Resolve-Path -LiteralPath $key.InstallLocation).Path
  }
  $defaults = @(
    (Join-Path ${env:ProgramFiles} $ProductName),
    (Join-Path ${env:LocalAppData} "Programs\$ProductName")
  )
  foreach ($candidate in $defaults) {
    if ($candidate -and (Test-Path -LiteralPath (Join-Path $candidate "$ProductName.exe"))) {
      return (Resolve-Path -LiteralPath $candidate).Path
    }
  }
  throw 'Could not find the Apex Career Sim install. Pass -InstallDir.'
}

function Get-InstalledVersion([string]$Dir) {
  $key = Find-UninstallKey
  if ($key -and $key.DisplayVersion) { return [string]$key.DisplayVersion }
  $asar = Join-Path $Dir 'resources\app.asar'
  if (Test-Path -LiteralPath $asar) {
    $index = Read-AsarIndex $asar
    $files = New-Object System.Collections.Generic.List[object]
    Get-AsarFiles $index.Header '' $files
    $pkg = $files | Where-Object { $_.Path -eq 'package.json' } | Select-Object -First 1
    if ($pkg) {
      $stream = [IO.File]::OpenRead($asar)
      try {
        $stream.Position = $index.Base + $pkg.Offset
        $bytes = New-Object byte[] $pkg.Size
        [void]$stream.Read($bytes, 0, $bytes.Length)
      } finally { $stream.Close() }
      $text = [Text.Encoding]::UTF8.GetString($bytes)
      $match = [regex]::Match($text, '"version"\s*:\s*"([^"]+)"')
      if ($match.Success) { return $match.Groups[1].Value }
    }
  }
  throw 'Could not read the installed version.'
}

function Set-InstalledVersion([string]$Version) {
  $key = Find-UninstallKey
  if (-not $key) { throw 'Uninstall registry key was not found, so DisplayVersion was not updated.' }
  Set-ItemProperty -LiteralPath $key.PSPath -Name DisplayVersion -Value $Version
}

function Assert-AppClosed([switch]$AllowClose) {
  $running = Get-Process -Name $ProcessName -ErrorAction SilentlyContinue
  if (-not $running) { return }
  if ($AllowClose) {
    Write-Step 'Closing Apex Career Sim.'
    $running | Stop-Process -Force
    Start-Sleep -Seconds 2
    if (Get-Process -Name $ProcessName -ErrorAction SilentlyContinue) { throw 'Apex Career Sim is still running.' }
    return
  }
  if ($NonInteractive) { throw 'Apex Career Sim is running. Close it and run the updater again.' }
  $answer = Read-Host 'Apex Career Sim is running. Close it and continue? [y/N]'
  if ($answer -notmatch '^[Yy]') { throw 'Update cancelled because the app is running.' }
  Get-Process -Name $ProcessName -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Seconds 2
  if (Get-Process -Name $ProcessName -ErrorAction SilentlyContinue) { throw 'Apex Career Sim is still running.' }
}

function Invoke-Rollback([string]$BackupDir) {
  $script = Join-Path $BackupDir 'ROLLBACK.ps1'
  if (-not (Test-Path -LiteralPath $script)) { throw "Rollback script missing: $script" }
  Write-Step "Rolling back from $BackupDir"
  & powershell -ExecutionPolicy Bypass -File $script
  if ($LASTEXITCODE -ne 0) { throw 'Rollback failed.' }
}

# Elevate only when the install directory is not writable. This is a normal UAC prompt.
$resolvedPackage = (Resolve-Path -LiteralPath $PackagePath).Path
$install = Find-InstallDir $InstallDir
if (-not (Test-Writable $install)) {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $isAdmin) {
    Write-Step 'The install folder needs administrator approval. Requesting a normal UAC prompt.'
    $argList = @(
      '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath,
      '-PackagePath', $resolvedPackage,
      '-PackageSha256', $PackageSha256,
      '-InstallDir', $install
    )
    if ($CloseApp) { $argList += '-CloseApp' }
    if ($NonInteractive) { $argList += '-NonInteractive' }
    if ($CheckOnly) { $argList += '-CheckOnly' }
    $elevated = Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argList -Wait -PassThru
    exit $elevated.ExitCode
  }
  throw "Install directory is not writable: $install"
}

$manifestPreview = $null
$work = Join-Path $env:TEMP ('apex-update-' + [guid]::NewGuid().ToString('n'))
New-Item -ItemType Directory -Path $work | Out-Null
$backup = $null
try {
  $actualPackageHash = Get-Sha256 $resolvedPackage
  if ($actualPackageHash -ne $PackageSha256.ToLowerInvariant()) {
    throw "Package SHA256 mismatch. Expected $PackageSha256, got $actualPackageHash."
  }

  & tar.exe -xf $resolvedPackage -C $work
  if ($LASTEXITCODE -ne 0) { throw 'Could not extract the update package.' }
  $manifestPath = Join-Path $work 'manifest.json'
  if (-not (Test-Path -LiteralPath $manifestPath)) { throw 'Package is missing manifest.json.' }
  $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
  $fromVersion = [string]$manifest.fromVersion
  $toVersion = [string]$manifest.toVersion
  $installed = Get-InstalledVersion $install
  if ($installed -ne $fromVersion) {
    throw "Installed version is $installed. This package only updates $fromVersion."
  }

  if (-not $CheckOnly) { Assert-AppClosed -AllowClose:$CloseApp }

  $unknown = New-Object System.Collections.Generic.List[string]
  foreach ($file in $manifest.files) {
    if ($file.asarPatch) {
      $asarPath = Join-Path $install 'resources\app.asar'
      $index = Read-AsarIndex $asarPath
      $installedEntries = New-Object System.Collections.Generic.List[object]
      Get-AsarFiles $index.Header '' $installedEntries
      $installedMap = @{}
      foreach ($item in $installedEntries) { $installedMap[$item.Path] = $item }
      foreach ($entry in @($file.entries) + @($file.removals)) {
        if (-not $entry) { continue }
        $present = $installedMap.ContainsKey([string]$entry.path)
        $actual = ''
        if ($present) { $actual = Get-AsarEntrySha256 $asarPath $index $installedMap[[string]$entry.path] }
        if ([string]$entry.mode -eq 'addIfAbsent' -and $present) { continue }
        $targetHash = if ($entry.sha256) { ([string]$entry.sha256).ToLowerInvariant() } else { '' }
        $alreadyTarget = $present -and $targetHash -and $actual -eq $targetHash
        if (-not $alreadyTarget -and -not (Test-AllowedCurrent $actual $entry.allowedCurrent ([bool]$entry.allowAbsent) $present)) {
          $shown = if ($present) { $actual } else { 'absent' }
          $unknown.Add("$($entry.path) $shown")
        }
      }
      continue
    }
    if ($file.allowedCurrent) {
      $target = Join-Path $install ($file.path -replace '/', '\')
      if (-not (Test-Path -LiteralPath $target)) {
        $unknown.Add("$($file.path) absent")
      } else {
        $actual = Get-Sha256 $target
        $targetHash = ([string]$file.sha256).ToLowerInvariant()
        if ($actual -ne $targetHash -and -not (Test-AllowedCurrent $actual $file.allowedCurrent $false $true)) {
          $unknown.Add("$($file.path) $actual")
        }
      }
    }
  }
  if ($unknown.Count -gt 0) {
    throw ("Refusing to update. Unknown current entries:`n" + ($unknown -join "`n"))
  }
  if ($CheckOnly) {
    Write-Step 'CheckOnly passed. Nothing was written.'
    exit 0
  }

  foreach ($file in $manifest.files) {
    if ($file.asarPatch) {
      $headerPath = Join-Path $work 'payload\resources\app.asar.header'
      if (-not (Test-Path -LiteralPath $headerPath)) { throw 'Package is missing the app.asar header.' }
      if ((Get-Sha256 $headerPath) -ne ([string]$file.headerSha256).ToLowerInvariant()) { throw 'Hash mismatch before copy: app.asar header' }
      foreach ($entry in $file.entries) {
        $entryPath = Join-Path $work ('payload\resources\app.asar.d\' + ($entry.path -replace '/', '\'))
        if (-not (Test-Path -LiteralPath $entryPath)) { throw "Package file missing: $($entry.path)" }
        if ((Get-Sha256 $entryPath) -ne ([string]$entry.sha256).ToLowerInvariant()) { throw "Hash mismatch before copy: $($entry.path)" }
      }
      continue
    }
    $payload = Join-Path $work ('payload\' + ($file.path -replace '/', '\'))
    if (-not (Test-Path -LiteralPath $payload)) { throw "Package file missing: $($file.path)" }
    $hash = Get-Sha256 $payload
    if ($hash -ne ([string]$file.sha256).ToLowerInvariant()) {
      throw "Hash mismatch before copy: $($file.path)"
    }
  }

  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backup = Join-Path $install ("apex-update-backup-$stamp")
  New-Item -ItemType Directory -Path $backup | Out-Null
  $rollbackLines = @(
    '$ErrorActionPreference = ''Stop''',
    "`$install = '$($install -replace '''', '''''')'",
    "`$backup = '$($backup -replace '''', '''''')'"
  )

  foreach ($file in $manifest.files) {
    $relative = $file.path -replace '/', '\'
    $target = Join-Path $install $relative
    $saved = Join-Path $backup $relative
    $savedParent = Split-Path -Parent $saved
    if (-not (Test-Path -LiteralPath $savedParent)) { New-Item -ItemType Directory -Path $savedParent | Out-Null }
    if (Test-Path -LiteralPath $target) {
      Copy-Item -LiteralPath $target -Destination $saved -Force
      $rollbackLines += "New-Item -ItemType Directory -Force -Path (Split-Path -Parent '$($target -replace '''', '''''')') | Out-Null"
      $rollbackLines += "Copy-Item -LiteralPath '$($saved -replace '''', '''''')' -Destination '$($target -replace '''', '''''')' -Force"
    } else {
      $rollbackLines += "if (Test-Path -LiteralPath '$($target -replace '''', '''''')') { Remove-Item -LiteralPath '$($target -replace '''', '''''')' -Force }"
    }
  }
  $key = Find-UninstallKey
  if ($key) {
    $rollbackLines += "Set-ItemProperty -LiteralPath '$($key.PSPath -replace '''', '''''')' -Name DisplayVersion -Value '$fromVersion'"
  }
  $rollbackPath = Join-Path $backup 'ROLLBACK.ps1'
  Set-Content -LiteralPath $rollbackPath -Value ($rollbackLines -join "`r`n") -Encoding UTF8

  foreach ($file in $manifest.files) {
    $relative = $file.path -replace '/', '\'
    $payload = Join-Path $work ('payload\' + $relative)
    $target = Join-Path $install $relative
    $parent = Split-Path -Parent $target
    if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent | Out-Null }
    $temp = "$target.apex-tmp"
    if ($file.asarPatch) {
      Write-AsarPatch $target (Join-Path $work 'payload\resources\app.asar.d') $file.entries $file.removals $temp
    } else {
      Copy-Item -LiteralPath $payload -Destination $temp -Force
    }
    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
    Move-Item -LiteralPath $temp -Destination $target -Force
  }

  Set-InstalledVersion $toVersion

  foreach ($file in $manifest.files) {
    $relative = $file.path -replace '/', '\'
    $target = Join-Path $install $relative
    if ($file.asarPatch) {
      $index = Read-AsarIndex $target
      $installedEntries = New-Object System.Collections.Generic.List[object]
      Get-AsarFiles $index.Header '' $installedEntries
      $installedMap = @{}
      foreach ($item in $installedEntries) { $installedMap[$item.Path] = $item }
      foreach ($entry in @($file.entries)) {
        if (-not $entry) { continue }
        if ([string]$entry.mode -eq 'addIfAbsent' -and $installedMap.ContainsKey([string]$entry.path)) {
          $actual = Get-AsarEntrySha256 $target $index $installedMap[[string]$entry.path]
          if ($actual -eq ([string]$entry.sha256).ToLowerInvariant()) { continue }
          continue
        }
        if (-not $installedMap.ContainsKey([string]$entry.path)) { throw "Hash mismatch after copy: $($entry.path)" }
        $actual = Get-AsarEntrySha256 $target $index $installedMap[[string]$entry.path]
        if ($actual -ne ([string]$entry.sha256).ToLowerInvariant()) { throw "Hash mismatch after copy: $($entry.path)" }
      }
      foreach ($entry in @($file.removals)) {
        if ($entry -and $installedMap.ContainsKey([string]$entry.path)) { throw "Asar entry was not removed: $($entry.path)" }
      }
      continue
    }
    $hash = Get-Sha256 $target
    if ($hash -ne ([string]$file.sha256).ToLowerInvariant()) {
      throw "Hash mismatch after copy: $($file.path)"
    }
  }
  $after = Get-InstalledVersion $install
  if ($after -ne $toVersion) { throw "Installed version is $after after the update, expected $toVersion." }
  Write-Step "Updated $fromVersion to $toVersion. Backup and rollback script: $backup"
  exit 0
} catch {
  Write-Step $_.Exception.Message
  if ($backup -and (Test-Path -LiteralPath (Join-Path $backup 'ROLLBACK.ps1'))) {
    try { Invoke-Rollback $backup } catch { Write-Step "Automatic rollback failed: $($_.Exception.Message)" }
  }
  exit 1
} finally {
  if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}
