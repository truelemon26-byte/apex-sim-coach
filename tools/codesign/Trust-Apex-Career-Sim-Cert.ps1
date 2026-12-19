<#
  Trust-Apex-Career-Sim-Cert.ps1  (Apex Career Sim v1.5.42, new signing certificate)

  One-time step: tells Windows on THIS PC to trust installers and apps signed with the
  new self-signed "Apex Career Sim" code-signing certificate issued for 1.5.42.
  A PC that trusted the previous certificate must trust this new one once.

  What it does
    1. Reads Apex-Career-Sim-CodeSign.cer from the same folder as this script.
       That file is the PUBLIC certificate only. It contains no private key and cannot sign anything.
    2. Adds it to your user's "Trusted Root Certification Authorities" and "Trusted Publishers" stores
       (Cert:\CurrentUser\Root and Cert:\CurrentUser\TrustedPublisher).
       Windows shows a security prompt for the Root store: check the thumbprint matches the one
       printed below and in the release notes, then click Yes.
    3. If you run it as Administrator, it also adds it for the whole PC
       (Cert:\LocalMachine\Root and Cert:\LocalMachine\TrustedPublisher).
    4. Prints the certificate thumbprint and, if Apex-Career-Sim-1.5.42.exe is in the same folder,
       checks its signature with Get-AuthenticodeSignature.

  How to run
    Right-click the script > "Run with PowerShell", or in PowerShell:
      powershell -ExecutionPolicy Bypass -File .\Trust-Apex-Career-Sim-Cert.ps1

  To undo later: certmgr.msc > Trusted Root Certification Authorities / Trusted Publishers >
  Certificates > delete "Apex Career Sim".
#>

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cerPath = Join-Path $here 'Apex-Career-Sim-CodeSign.cer'
$exePath = Join-Path $here 'Apex-Career-Sim-1.5.42.exe'
$expectedSubject = 'CN=Apex Career Sim, O=Apex Career Sim, C=GB'

Write-Host ''
Write-Host 'Apex Career Sim - one-time certificate trust' -ForegroundColor Cyan
Write-Host '---------------------------------------------'

if (-not (Test-Path -LiteralPath $cerPath)) {
    Write-Host "Couldn't find Apex-Career-Sim-CodeSign.cer next to this script." -ForegroundColor Red
    Write-Host "Please download it from the same GitHub release into: $here"
    exit 1
}

# Load the certificate and sanity-check it before trusting anything.
$cert = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2($cerPath)
if ($cert.HasPrivateKey) {
    Write-Host 'This file contains a private key, which it never should. Stopping without changing anything.' -ForegroundColor Red
    exit 1
}
if ($cert.Subject -ne $expectedSubject) {
    Write-Host "Unexpected certificate subject: $($cert.Subject)" -ForegroundColor Red
    Write-Host "Expected: $expectedSubject. Stopping without changing anything."
    exit 1
}
$isCodeSigning = $false
foreach ($ext in $cert.Extensions) {
    if ($ext -is [System.Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]) {
        foreach ($oid in $ext.EnhancedKeyUsages) { if ($oid.Value -eq '1.3.6.1.5.5.7.3.3') { $isCodeSigning = $true } }
    }
}
if (-not $isCodeSigning) {
    Write-Host 'This certificate is not a code-signing certificate. Stopping without changing anything.' -ForegroundColor Red
    exit 1
}

Write-Host "Certificate : $($cert.Subject)"
Write-Host "Thumbprint  : $($cert.Thumbprint)" -ForegroundColor Yellow
Write-Host "Valid       : $($cert.NotBefore.ToString('d MMM yyyy')) to $($cert.NotAfter.ToString('d MMM yyyy'))"
Write-Host 'Check that thumbprint matches the one in the release notes before you continue.'
Write-Host ''

function Add-ToStore([string]$store) {
    $existing = Get-ChildItem -Path $store -ErrorAction SilentlyContinue | Where-Object { $_.Thumbprint -eq $cert.Thumbprint }
    if ($existing) {
        Write-Host "  Already trusted in $store" -ForegroundColor Green
        return
    }
    Import-Certificate -FilePath $cerPath -CertStoreLocation $store | Out-Null
    Write-Host "  Added to $store" -ForegroundColor Green
}

$stores = @('Cert:\CurrentUser\Root', 'Cert:\CurrentUser\TrustedPublisher')
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
    $stores += @('Cert:\LocalMachine\Root', 'Cert:\LocalMachine\TrustedPublisher')
    Write-Host 'Running as Administrator: trusting it for every user on this PC as well as for you.'
} else {
    Write-Host 'Trusting it for your Windows user. (Run as Administrator to trust it for the whole PC too.)'
}

$failed = $false
foreach ($s in $stores) {
    try { Add-ToStore $s }
    catch {
        $failed = $true
        Write-Host "  Couldn't add to $($s): $($_.Exception.Message)" -ForegroundColor Red
        Write-Host '  (If Windows asked "Do you want to install this certificate?", you need to click Yes.)'
    }
}

if (Test-Path -LiteralPath $exePath) {
    Write-Host ''
    Write-Host 'Checking the installer signature...'
    $sig = Get-AuthenticodeSignature -FilePath $exePath
    Write-Host "  Status     : $($sig.Status)"
    if ($sig.SignerCertificate) { Write-Host "  Signed by  : $($sig.SignerCertificate.Subject)"; Write-Host "  Thumbprint : $($sig.SignerCertificate.Thumbprint)" }
    if ($sig.TimeStamperCertificate) { Write-Host "  Timestamp  : $($sig.TimeStamperCertificate.Subject)" }
    if ($sig.Status -eq 'Valid' -and $sig.SignerCertificate.Thumbprint -eq $cert.Thumbprint) {
        Write-Host '  The installer is signed with this certificate and Windows trusts it.' -ForegroundColor Green
    } else {
        Write-Host '  Windows does not report this installer as validly signed by this certificate. Do not run it; re-download it from the GitHub release.' -ForegroundColor Red
        $failed = $true
    }
}

Write-Host ''
if ($failed) {
    Write-Host 'Finished with problems (see above). Nothing else on your PC was changed.' -ForegroundColor Yellow
    exit 1
}
Write-Host 'All done. You only need to do this once on this PC.' -ForegroundColor Green
Write-Host 'Note: SmartScreen may still show "Windows protected your PC" for a brand-new download until it has a reputation;'
Write-Host 'click More info, check the publisher reads "Apex Career Sim", then Run anyway.'
exit 0
