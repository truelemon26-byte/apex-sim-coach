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
    $text = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes($asar))
    $match = [regex]::Match($text, '"version"\s*:\s*"(\d+\.\d+\.\d+)"')
    if ($match.Success) { return $match.Groups[1].Value }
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
    Copy-Item -LiteralPath $payload -Destination $temp -Force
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
