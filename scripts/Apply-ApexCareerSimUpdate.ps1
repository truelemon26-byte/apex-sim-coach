# Applies a verified Apex Career Sim delta package to an existing install.
# Does not touch career saves. Those stay in %APPDATA%\Apex Sim Coach and are never opened or copied.
# Usage:
#   powershell -ExecutionPolicy Bypass -File Apply-ApexCareerSimUpdate.ps1 -PackagePath .\Apex-Career-Sim-Update-1.0.56-to-1.0.57.zip -PackageSha256 <hex>
param(
  [Parameter(Mandatory = $true)][string]$PackagePath,
  [Parameter(Mandatory = $true)][string]$PackageSha256,
  [string]$InstallDir = '',
  [switch]$CloseApp,
  [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
$ProductName = 'Apex Career Sim'
$ProcessName = 'Apex Career Sim'

function Write-Step([string]$Message) { Write-Host "[apex-update] $Message" }

function Get-Sha256([string]$Path) {
  return (Get-FileHash -Algorithm SHA256 -Path $Path).Hash.ToLowerInvariant()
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

function Write-AsarPatch([string]$OldAsar, [string]$HeaderPath, [string]$EntryRoot, [string]$Dest) {
  $old = Read-AsarIndex $OldAsar
  $oldFiles = New-Object System.Collections.Generic.List[object]
  Get-AsarFiles $old.Header '' $oldFiles
  $oldMap = @{}
  foreach ($item in $oldFiles) { $oldMap[$item.Path] = $item }
  $headerBytes = [IO.File]::ReadAllBytes($HeaderPath)
  $headerSize = [BitConverter]::ToUInt32($headerBytes, 4)
  $stringSize = [BitConverter]::ToUInt32($headerBytes, 12)
  $json = [Text.Encoding]::UTF8.GetString($headerBytes, 16, $stringSize)
  $newHeader = $json | ConvertFrom-Json
  $newFiles = New-Object System.Collections.Generic.List[object]
  Get-AsarFiles $newHeader '' $newFiles
  $out = [IO.File]::Create($Dest)
  $oldStream = [IO.File]::OpenRead($OldAsar)
  try {
    $out.Write($headerBytes, 0, $headerBytes.Length)
    $buffer = New-Object byte[] 1048576
    foreach ($item in $newFiles) {
      $entry = Join-Path $EntryRoot ($item.Path -replace '/', '\')
      if (Test-Path -LiteralPath $entry) {
        $in = [IO.File]::OpenRead($entry)
        try { while (($n = $in.Read($buffer, 0, $buffer.Length)) -gt 0) { $out.Write($buffer, 0, $n) } }
        finally { $in.Close() }
      } elseif ($oldMap.ContainsKey($item.Path)) {
        $src = $oldMap[$item.Path]
        if ($src.Size -ne $item.Size) { throw "Unchanged asar entry changed size: $($item.Path)" }
        $oldStream.Position = $old.Base + $src.Offset
        $left = $src.Size
        while ($left -gt 0) {
          $take = [Math]::Min($buffer.Length, $left)
          $n = $oldStream.Read($buffer, 0, $take)
          if ($n -le 0) { throw "Could not read $($item.Path) from the installed app.asar" }
          $out.Write($buffer, 0, $n)
          $left -= $n
        }
      } else {
        throw "Update package is missing asar entry $($item.Path)"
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
      $match = [regex]::Match($text, '"version"\s*:\s*"(\d+\.\d+\.\d+)"')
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

  Assert-AppClosed -AllowClose:$CloseApp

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
      Write-AsarPatch $target (Join-Path $work 'payload\resources\app.asar.header') (Join-Path $work 'payload\resources\app.asar.d') $temp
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
