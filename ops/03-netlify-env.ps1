# Switch the ISOLATED staging Netlify site env to PostgreSQL. Never touches any other site.
# Usage: powershell -ExecutionPolicy Bypass -File ops\03-netlify-env.ps1 -RecoveryOnly 1|0
param([ValidateSet('0','1')][string]$RecoveryOnly = '1')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
$out = New-Object System.Collections.Generic.List[string]; function W($s){ $out.Add([string]$s); Write-Output $s }
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
function Save-RawBlob($f,$text){ [IO.File]::WriteAllBytes($f,[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($text),$null,'CurrentUser')) }
function Get-Sha($s){ if($null -eq $s){return 'null'}; -join ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($s)) | ForEach-Object { $_.ToString('x2') }) }

$site = Get-Content "$r\staging-site.json" -Raw | ConvertFrom-Json
$nc = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
$head = @{Authorization = "Bearer " + $nc.users.($nc.userId).auth.token}
$base = 'https://api.netlify.com/api/v1'
$live = Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head
if($live.name -ne 'css-workbench-staging-a5859462c5' -or $live.ssl_url -ne $site.origin -or $live.account_id -ne $site.account_id){ throw 'Site pin mismatch' }
W "site pin OK: $($live.name)"

$endpoint = "$base/accounts/$($site.account_id)/env"; $q = "?site_id=$($site.site_id)"
$existing = @(Invoke-RestMethod ($endpoint + $q) -Headers $head) | ForEach-Object { $_ }
function Get-EnvValue($k){ $i = $existing | Where-Object key -eq $k; if($i){ ($i.values | Where-Object context -eq 'all' | Select-Object -First 1).value } }

# 1. One-time encrypted backup of the pre-postgres env (restores the Google staging pairing).
$backup = "$r\netlify-env-before-postgres.dpapi"
if(-not (Test-Path $backup)){
  Save-RawBlob $backup ($existing | ConvertTo-Json -Depth 8 -Compress)
  W "backup written: $backup ($($existing.Count) keys)"
} else { W "backup already exists, kept: $backup" }

# 2. Build values; secrets never printed.
$cfg = Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json
$owner = [Uri](Open-SecureBlob "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi")
$ref = $owner.UserInfo.Split(':')[0].Split('.')[1]
$appPw = Open-SecureBlob "$r\postgres-runtime.dpapi"
$dbUrl = "postgresql://workbench_app.${ref}:$appPw@$($owner.Host):6543/postgres"
$ca = [IO.File]::ReadAllText("$env:LOCALAPPDATA\css-workbench-supabase-ca.crt")
$gasSecret = Get-EnvValue 'GAS_SECRET'; if(-not $gasSecret){ $gasSecret = Get-EnvValue 'WORKBENCH_PROOF_SECRET' }
if(-not $gasSecret){ $gasSecret = $cfg.GAS_SECRET }
W "GAS_SECRET(netlify)==dpapi: $((Get-Sha $gasSecret) -eq (Get-Sha $cfg.GAS_SECRET))"
W "SESSION_SECRET(netlify)==dpapi: $((Get-Sha (Get-EnvValue 'SESSION_SECRET')) -eq (Get-Sha $cfg.SESSION_SECRET))"
W "WORKBENCH_STAGING_ID(netlify)==dpapi: $((Get-EnvValue 'WORKBENCH_STAGING_ID') -eq $cfg.WORKBENCH_STAGING_ID)"
W "ADMIN_PASSWORD_HASH(netlify)==dpapi: $((Get-Sha (Get-EnvValue 'ADMIN_PASSWORD_HASH')) -eq (Get-Sha $cfg.ADMIN_PASSWORD_HASH))"
W "SITE_ORIGIN==pin: $((Get-EnvValue 'SITE_ORIGIN') -eq $site.origin)"

# 3. Prove the restricted runtime URL works before publishing it.
$env:WORKBENCH_DATABASE_URL = $dbUrl; $env:WORKBENCH_DATABASE_CA_PEM = $ca
Push-Location $root
$probe = node -e "import('./server/postgres.mjs').then(async m=>{const pg=(await import('pg')).default;const c=new pg.Client(m.connectionOptions(process.env.WORKBENCH_DATABASE_URL));await c.connect();const r=await c.query('SELECT marker,ready,current_user AS u FROM workbench.installation WHERE singleton');const x=r.rows[0];console.log(JSON.stringify({user:x.u,ready:x.ready,markerMatch:x.marker===process.argv[1]}));await c.end()}).catch(e=>{console.log('probe failed '+(e.code||e.name));process.exit(1)})" $cfg.WORKBENCH_STAGING_ID 2>&1 | Out-String
$probeCode = $LASTEXITCODE
Pop-Location
Remove-Item Env:WORKBENCH_DATABASE_URL,Env:WORKBENCH_DATABASE_CA_PEM
W "runtime probe: $($probe.Trim())"
if($probeCode){ throw 'Runtime connection probe failed; env unchanged' }

# 4. Apply env.
$set = [ordered]@{
  WORKBENCH_STORAGE = 'postgres'
  WORKBENCH_DATABASE_URL = $dbUrl
  WORKBENCH_DATABASE_CA_PEM = $ca
  WORKBENCH_PROOF_SECRET = $gasSecret
  WORKBENCH_RECOVERY_ONLY = $RecoveryOnly
}
foreach($key in $set.Keys){
  $item = @{key=$key; values=@(@{context='all'; value=$set[$key]})}
  $known = $existing | Where-Object key -eq $key
  try {
    if($known){ $null = Invoke-RestMethod ($endpoint + '/' + $key + $q) -Headers $head -Method Put -ContentType 'application/json' -Body ($item | ConvertTo-Json -Compress -Depth 6) }
    else { $null = Invoke-RestMethod ($endpoint + $q) -Headers $head -Method Post -ContentType 'application/json' -Body (ConvertTo-Json -InputObject @($item) -Compress -Depth 6) }
    W "set $key"
  } catch { throw "Setting $key failed HTTP $([int]$_.Exception.Response.StatusCode)" }
}
foreach($key in 'GAS_URL','GAS_SECRET'){
  if($existing | Where-Object key -eq $key){
    try { $null = Invoke-RestMethod ($endpoint + '/' + $key + $q) -Headers $head -Method Delete; W "removed $key (value kept in backup)" }
    catch { throw "Removing $key failed HTTP $([int]$_.Exception.Response.StatusCode)" }
  }
}
$after = @(Invoke-RestMethod ($endpoint + $q) -Headers $head) | ForEach-Object { $_.key }
W "env keys now: $($after -join ', ')"
Remove-Variable cfg,appPw,dbUrl,ca,gasSecret,set -ErrorAction SilentlyContinue
"generated: $(Get-Date -Format o)`n" + ($out -join "`n") | Set-Content -LiteralPath (Join-Path $PSScriptRoot "reports\03-netlify-env-recovery$RecoveryOnly.txt") -Encoding UTF8
