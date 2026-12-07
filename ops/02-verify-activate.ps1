# Verify (and optionally activate) the hosted staging import. Secrets stay in this process only.
# Usage: powershell -ExecutionPolicy Bypass -File ops\02-verify-activate.ps1 verify|activate
param([ValidateSet('verify','activate')][string]$Mode = 'verify')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = $OutputEncoding
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
$snapshotText = Open-RawBlob "$r\staging-snapshot.dpapi"
$cfg = Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json
try {
  $env:WORKBENCH_MIGRATION_URL = Open-SecureBlob "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi"
  $env:WORKBENCH_TARGET_MARKER = $cfg.WORKBENCH_STAGING_ID
  $env:WORKBENCH_SOURCE_ID = ($snapshotText | ConvertFrom-Json).source
  $env:NODE_EXTRA_CA_CERTS = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
  Push-Location $root
  $out = $snapshotText | node ops/import-stdin.mjs $Mode 2>&1 | Out-String
  $code = $LASTEXITCODE
  Pop-Location
} finally {
  Remove-Item Env:WORKBENCH_MIGRATION_URL,Env:WORKBENCH_TARGET_MARKER,Env:WORKBENCH_SOURCE_ID,Env:NODE_EXTRA_CA_CERTS -ErrorAction SilentlyContinue
  Remove-Variable snapshotText,cfg -ErrorAction SilentlyContinue
}
$report = Join-Path $PSScriptRoot "reports\02-$Mode.txt"
"generated: $(Get-Date -Format o)`nexit: $code`n$out" | Set-Content -LiteralPath $report -Encoding UTF8
Write-Output $out
exit $code
