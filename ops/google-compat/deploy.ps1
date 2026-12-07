# Production deploy of the Google-compatible release (owner-approved 2026-12-07).
# -Stage drafts : RETIRED. CLI drafts run in the deploy-preview context, which has no GAS_SECRET/SESSION_SECRET
#   (production-context-only secrets): publishing one caused the 2026-12-07 outage (all API calls 503).
#   Production builds come only from Netlify Git builds of master (production context).
# -Stage publish -DeployId <id> : publish a production-context deploy (Netlify restore), wait until live
# Never changes env vars, Apps Script, or site settings.
param([Parameter(Mandatory)][ValidateSet('drafts','publish')][string]$Stage, [string]$DeployId)
$ErrorActionPreference = 'Stop'
$siteId = 'b28a458d-a253-497e-baf5-ec3c0e919fab'
$nc = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
$head = @{Authorization = "Bearer " + $nc.users.($nc.userId).auth.token}
$base = 'https://api.netlify.com/api/v1'
$site = Invoke-RestMethod "$base/sites/$siteId" -Headers $head
if($site.name -ne 'css-mashqlar' -or $site.ssl_url -ne 'https://css-mashqlar.netlify.app'){ throw 'Production site pin mismatch' }
$log = Join-Path $PSScriptRoot '..\reports\10-production-deploy.txt'
function W($s){ $line = "$(Get-Date -Format o) $s"; Add-Content -LiteralPath $log -Value $line -Encoding UTF8; Write-Output $s }

function Test-Manifest($dir){
  $lines = Get-Content (Join-Path $dir 'RELEASE-MANIFEST.txt') | Where-Object { $_ -match '^[0-9a-f]{64}  ' }
  $bad = 0
  foreach($l in $lines){ $h,$rel = $l -split '  ',2; if((Get-FileHash (Join-Path $dir $rel) -Algorithm SHA256).Hash.ToLower() -ne $h){ $bad++ } }
  $extra = @(Get-ChildItem $dir -Recurse -File | Where-Object { $_.Name -ne 'RELEASE-MANIFEST.txt' }).Count - $lines.Count
  if($bad -or $extra){ throw "Manifest mismatch in $dir (changed=$bad extra=$extra)" }
  return $lines.Count
}

if($Stage -eq 'drafts'){
  throw 'drafts stage retired: CLI drafts lack production secrets (2026-12-07 outage). Push master; Netlify builds it unpublished under the lock.'
  W "published before: $($site.published_deploy.id) commit=$($site.published_deploy.commit_ref)"
  $cli = "$env:LOCALAPPDATA\WorkbenchTools\netlify\node_modules\.bin\netlify.cmd"
  $env:NETLIFY_TELEMETRY_DISABLED = '1'; $env:NO_UPDATE_NOTIFIER = '1'
  foreach($pair in @(@('release', (Get-Content "$env:LOCALAPPDATA\WorkbenchRelease\latest.txt")), @('rollback-safe', (Get-Content "$env:LOCALAPPDATA\WorkbenchRelease\latest-rollback.txt")))){
    $label, $dir = $pair
    W "$label manifest OK: $(Test-Manifest $dir) files ($dir)"
    $tmp = "$env:TEMP\wb-deploy-$label-$(Get-Date -Format HHmmss)"; Copy-Item $dir $tmp -Recurse   # CLI may write .netlify/ into cwd
    Push-Location $tmp
    try { $json = & $cli deploy --site $siteId --dir public --functions netlify/functions --message "google-compat $label (draft)" --json 2> "$tmp.log"; $code = $LASTEXITCODE }
    finally { Pop-Location }
    if($code){ throw "Draft upload failed for $label; see $tmp.log" }
    $d = ($json -join "`n") | ConvertFrom-Json
    W "$label DRAFT deploy_id=$($d.deploy_id) url=$($d.deploy_url)"
    Remove-Item -Recurse -Force $tmp
  }
  $now = Invoke-RestMethod "$base/sites/$siteId" -Headers $head
  W "published after drafts (must be unchanged): $($now.published_deploy.id)"
}

if($Stage -eq 'publish'){
  if($DeployId -notmatch '^[0-9a-f]{24}$'){ throw 'DeployId required' }
  $d = Invoke-RestMethod "$base/deploys/$DeployId" -Headers $head
  if($d.site_id -ne $siteId -or $d.state -ne 'ready'){ throw "Deploy $DeployId not a ready deploy of css-mashqlar" }
  if($d.context -ne 'production'){ throw "REFUSED: $DeployId is a $($d.context) deploy without production secrets" }
  W "publishing $DeployId (was $($site.published_deploy.id))"
  $null = Invoke-RestMethod "$base/sites/$siteId/deploys/$DeployId/restore" -Headers $head -Method Post
  for($i=0;$i -lt 30;$i++){ $s = Invoke-RestMethod "$base/sites/$siteId" -Headers $head; if($s.published_deploy.id -eq $DeployId){ W "LIVE: $DeployId (NOT CONFIRMED until the owner runs: node ops/canary/check.mjs <canary-username>)"; exit 0 }; Start-Sleep 2 }
  throw "Publish of $DeployId not confirmed"
}
