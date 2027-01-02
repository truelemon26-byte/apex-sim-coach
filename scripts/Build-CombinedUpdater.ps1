# Builds the combined Free Roam + 1.0.57 delta on this Windows machine.
# Uses a temporary 1.0.56 copy for stock / 1.0.57 / 01k asars. CheckOnly runs
# against the live install and does not write to it. Career saves are never touched.
param(
  [string]$InstallDir = 'C:\Users\liamg\AppData\Local\Programs\Apex Sim Coach\Apex Career Sim',
  [string]$RepoDir = '',
  [string]$WorkDir = '',
  [string]$OutDir = '',
  [switch]$SkipCheckOnly
)

$ErrorActionPreference = 'Stop'
$env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
if (-not $RepoDir) { $RepoDir = Split-Path -Parent $PSScriptRoot }
if (-not $WorkDir) { $WorkDir = Join-Path $env:USERPROFILE 'Desktop\apex-updater-work' }
if (-not $OutDir) { $OutDir = Join-Path $env:USERPROFILE 'Desktop\Apex-Career-Sim-Update-1.0.56-to-1.0.57-freeroam' }

$StockInstallerSha = 'd3071ce39899b58be6132dd3496c63bca0579983d223ff37189eda060aaefb22'
$StockExeSha = '576dcf4134c8a331f6a8699533f7029768ae19aee34acfd28f78d484e10a0fcc'
$LaptopAsarSha = '97c17294567102dde32fec89e0d8935d77529276e50263b95db45b49312bb623'
$Updater01kSha = '141fea7db8a1c7ff948f29063a52c822b047317e62b0b8b729f2967baebc7745'
$FromVersion = '1.0.56'
$ToVersion = '1.0.57-freeroam'
$TempInstall = Join-Path $WorkDir 'ApexCareerSim1056'

function Write-Step([string]$Message) { Write-Host "[apex-desktop] $Message" }
function Get-Sha256([string]$Path) { (Get-FileHash -Algorithm SHA256 -Path $Path).Hash.ToLowerInvariant() }

function Assert-FreeSpace {
  $drive = ([IO.Path]::GetPathRoot($WorkDir)).Substring(0, 1)
  $free = (Get-PSDrive $drive).Free
  if ($free -lt 30GB) {
    throw "Need at least 30 GB free on ${drive}:, have $([math]::Round($free / 1GB, 1)) GB."
  }
  Write-Step ("Free space on ${drive}: {0:N1} GB" -f ($free / 1GB))
}

function Invoke-Curl([string]$Url, [string]$OutFile) {
  if (Test-Path -LiteralPath $OutFile) { return }
  Write-Step "Download $Url"
  & curl.exe -L --fail --retry 3 --retry-delay 4 -o $OutFile $Url
  if ($LASTEXITCODE -ne 0) { throw "Download failed: $Url" }
}

New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Set-Location $RepoDir
Assert-FreeSpace

$asar = Join-Path $InstallDir 'resources\app.asar'
$exe = Join-Path $InstallDir 'Apex Career Sim.exe'
if (-not (Test-Path -LiteralPath $asar)) { throw "Live install asar missing: $asar" }
if (-not (Test-Path -LiteralPath $exe)) { throw "Live install exe missing: $exe" }
$liveAsar = Get-Sha256 $asar
$liveExe = Get-Sha256 $exe
Write-Step "Live asar $liveAsar"
Write-Step "Live exe  $liveExe"
if ($liveExe -ne $StockExeSha) { throw "Live exe hash mismatch: $liveExe" }
if ($liveAsar -ne $LaptopAsarSha) {
  Write-Step "Live asar is not the recorded laptop hash $LaptopAsarSha. Building against the files that are on disk."
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js is not on PATH. Install Node 22 and re-run.' }
Write-Step "Node $(& node -v)"

Write-Step 'npm ci'
& npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "npm ci exited $LASTEXITCODE" }

$spotwheel = Join-Path $RepoDir 'release-artifacts\spotwheel'
New-Item -ItemType Directory -Force -Path $spotwheel | Out-Null
$installedSpot = Join-Path $InstallDir 'resources\spotwheel'
if (Test-Path -LiteralPath $installedSpot) {
  Copy-Item -Path (Join-Path $installedSpot '*') -Destination $spotwheel -Force
}
Copy-Item -LiteralPath (Join-Path $RepoDir 'resources\spotify-watch.ps1') -Destination (Join-Path $spotwheel 'spotify-watch.ps1') -Force
if (-not (Test-Path -LiteralPath (Join-Path $spotwheel 'SpotWheel.exe'))) {
  $gpp = Get-Command g++ -ErrorAction SilentlyContinue
  if ($gpp) {
    Write-Step 'Build SpotWheel.exe'
    & g++ -O2 -municode -mwindows -static -static-libgcc -static-libstdc++ (Join-Path $RepoDir 'spotwheel\SpotWheel.cpp') -ldinput8 -ldxguid -lole32 -luuid -lshell32 -luser32 -o (Join-Path $spotwheel 'SpotWheel.exe')
  }
}
if (-not (Test-Path -LiteralPath (Join-Path $spotwheel 'SpotWheel.exe'))) {
  Write-Step 'SpotWheel.exe is still missing; electron-builder extraResources may fail. Continuing.'
}

Write-Step 'electron-vite build'
& node scripts/check-narration.mjs
& node scripts/ensure-sharp-stub.mjs
& node scripts/ensure-win-natives.mjs
& npx.cmd electron-vite build
if ($LASTEXITCODE -ne 0) { throw "electron-vite exited $LASTEXITCODE" }
Write-Step 'electron-builder --win dir'
& npx.cmd electron-builder --win dir --x64 --publish never
if ($LASTEXITCODE -ne 0) { throw "electron-builder exited $LASTEXITCODE" }
$unpacked = Join-Path $RepoDir 'release-artifacts\win-unpacked'
if (-not (Test-Path -LiteralPath (Join-Path $unpacked 'resources\app.asar'))) {
  throw "electron-builder did not write $unpacked\resources\app.asar"
}

$stockAsar = Join-Path $WorkDir 'stock.asar'
$releaseAsar = Join-Path $WorkDir 'release-1057.asar'
$patchAsar = Join-Path $WorkDir 'patched-01k.asar'
$needBaselines = -not ((Test-Path $stockAsar) -and (Test-Path $releaseAsar) -and (Test-Path $patchAsar))
if ($needBaselines) {
  $setup = Join-Path $WorkDir 'Setup.exe'
  if (-not (Test-Path -LiteralPath $setup)) {
    $base = 'https://github.com/truelemon26-byte/apex-sim-coach/releases/download/v1.0.56-drive-22'
    Invoke-Curl "$base/Apex-Career-Sim-Drive-1.0.56-drive-22-Setup.exe.part00" (Join-Path $WorkDir 'part00')
    Invoke-Curl "$base/Apex-Career-Sim-Drive-1.0.56-drive-22-Setup.exe.part01" (Join-Path $WorkDir 'part01')
    cmd /c "copy /b `"$WorkDir\part00`"+`"$WorkDir\part01`" `"$setup`""
    if ($LASTEXITCODE -ne 0) { throw 'Could not join the 1.0.56 installer parts.' }
  }
  $setupHash = Get-Sha256 $setup
  if ($setupHash -ne $StockInstallerSha) { throw "1.0.56 installer hash mismatch: $setupHash" }

  if (-not (Test-Path -LiteralPath (Join-Path $TempInstall 'resources\app.asar'))) {
    Write-Step "Silent-install 1.0.56 to $TempInstall"
    $proc = Start-Process -FilePath $setup -ArgumentList '/S', "/D=$TempInstall" -PassThru
    if (-not $proc.WaitForExit(1200000)) {
      Stop-Process -Id $proc.Id -Force
      throw '1.0.56 installer did not finish within 20 minutes.'
    }
    if ($proc.ExitCode -ne 0) { throw "1.0.56 installer exited $($proc.ExitCode)" }
  }
  $tempExe = Get-Sha256 (Join-Path $TempInstall 'Apex Career Sim.exe')
  if ($tempExe -ne $StockExeSha) { throw "Temp 1.0.56 exe hash mismatch: $tempExe" }
  Copy-Item (Join-Path $TempInstall 'resources\app.asar') $stockAsar -Force

  $relBase = 'https://github.com/truelemon26-byte/apex-sim-coach/releases/download/v1.0.57-drive-22'
  $zip1057 = Join-Path $WorkDir 'update-1057.zip'
  $apply1057 = Join-Path $WorkDir 'Apply-1057.ps1'
  Invoke-Curl "$relBase/Apex-Career-Sim-Update-1.0.56-to-1.0.57.zip" $zip1057
  Invoke-Curl "$relBase/Apply-ApexCareerSimUpdate.ps1" $apply1057
  $zipHashFile = Join-Path $WorkDir 'update-1057.zip.sha256'
  Invoke-Curl "$relBase/Apex-Career-Sim-Update-1.0.56-to-1.0.57.zip.sha256" $zipHashFile
  $hash1057 = ((Get-Content -LiteralPath $zipHashFile -Raw).Trim() -split '\s+')[0].ToLowerInvariant()
  Write-Step 'Apply 1.0.57 onto the temp 1.0.56 copy'
  & powershell -ExecutionPolicy Bypass -File $apply1057 -PackagePath $zip1057 -PackageSha256 $hash1057 -InstallDir $TempInstall -CloseApp -NonInteractive
  if ($LASTEXITCODE -ne 0) { throw '1.0.57 baseline update failed' }
  Copy-Item (Join-Path $TempInstall 'resources\app.asar') $releaseAsar -Force
  $backup = Get-ChildItem $TempInstall -Directory -Filter 'apex-update-backup-*' | Sort-Object Name | Select-Object -Last 1
  if (-not $backup) { throw '1.0.57 backup folder was not created.' }
  & powershell -ExecutionPolicy Bypass -File (Join-Path $backup.FullName 'ROLLBACK.ps1')
  if ($LASTEXITCODE -ne 0) { throw '1.0.57 baseline rollback failed' }
  Remove-Item $backup.FullName -Recurse -Force

  $updater01k = Join-Path $WorkDir 'updater-01k.exe'
  Invoke-Curl 'https://github.com/truelemon26-byte/apex-sim-coach/releases/download/v1.0.56-media-career-2027-01-01k/updater.exe' $updater01k
  if ((Get-Sha256 $updater01k) -ne $Updater01kSha) { throw "01k updater hash mismatch" }
  Write-Step 'Apply 01k onto the temp 1.0.56 copy'
  & $updater01k -dir $TempInstall -yes
  if ($LASTEXITCODE -ne 0) { throw "01k updater exited $LASTEXITCODE" }
  Copy-Item (Join-Path $TempInstall 'resources\app.asar') $patchAsar -Force
  Get-ChildItem (Join-Path $env:USERPROFILE 'Documents\ApexCareerSim_Backups') -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force
}

$deltaDir = Join-Path $RepoDir 'release-artifacts\delta'
Write-Step 'Build delta package'
& node scripts/build-delta-update.mjs --from $InstallDir --to $unpacked --from-version $FromVersion --to-version $ToVersion --out $deltaDir --stock-asar $stockAsar --patch-asar $patchAsar --release-asar $releaseAsar
if ($LASTEXITCODE -ne 0) { throw "build-delta-update.mjs exited $LASTEXITCODE" }

Get-ChildItem $deltaDir -File | Copy-Item -Destination $OutDir -Force
$pkg = Get-ChildItem $OutDir -Filter 'Apex-Career-Sim-Update-*.zip' | Select-Object -First 1
if (-not $pkg) { throw 'Delta zip was not written.' }
$pkgHash = Get-Sha256 $pkg.FullName
$scriptPath = Join-Path $OutDir 'Apply-ApexCareerSimUpdate.ps1'
$scriptHash = Get-Sha256 $scriptPath
Write-Step "Package $($pkg.Name) $($pkg.Length) bytes sha256 $pkgHash"
Write-Step "Apply script sha256 $scriptHash"

$checkLog = Join-Path $OutDir 'checkonly.txt'
if (-not $SkipCheckOnly) {
  Write-Step 'CheckOnly against the live install (no writes)'
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList @(
    '-ExecutionPolicy', 'Bypass',
    '-File', $scriptPath,
    '-PackagePath', $pkg.FullName,
    '-PackageSha256', $pkgHash,
    '-InstallDir', $InstallDir,
    '-CheckOnly',
    '-NonInteractive'
  ) -Wait -PassThru -NoNewWindow -RedirectStandardOutput $checkLog -RedirectStandardError (Join-Path $OutDir 'checkonly.err.txt')
  $checkCode = $p.ExitCode
  Get-Content -LiteralPath $checkLog -ErrorAction SilentlyContinue | Write-Host
  Get-Content -LiteralPath (Join-Path $OutDir 'checkonly.err.txt') -ErrorAction SilentlyContinue | Write-Host
} else {
  $checkCode = 'skipped'
}

$results = @"
toVersion=$ToVersion
liveAsar=$liveAsar
liveExe=$liveExe
zip=$($pkg.FullName)
zipBytes=$($pkg.Length)
zipSha256=$pkgHash
applyScript=$scriptPath
applyScriptSha256=$scriptHash
checkOnlyExit=$checkCode
installDir=$InstallDir
"@
Set-Content -LiteralPath (Join-Path $OutDir 'RESULTS.txt') -Value $results -Encoding UTF8
Write-Host $results
if ($checkCode -notin @(0, 'skipped')) { throw "CheckOnly failed with exit $checkCode. Refused entries are in $checkLog" }
Write-Step "Done. Package is in $OutDir"
exit 0
