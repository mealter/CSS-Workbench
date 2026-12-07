# Production-procedure rehearsal on STAGING (pinned): the cutover freeze and the per-deploy env snapshot rollback relies on.
#  1. WORKBENCH_MAINTENANCE=1 -> draft deploy -> publish        => API 503 "maintenance", static pages 200
#  2. remove WORKBENCH_MAINTENANCE -> republish normal deploy    => login 200 (no rebuild)
#  3. republish the maintenance deploy AFTER the variable was removed => still 503 (env is frozen per deploy;
#     production rollback to the Google-backed deploy depends on this)
#  4. republish normal => login 200. Leaves staging on the normal deploy with its original env.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
$site = Get-Content "$r\staging-site.json" -Raw | ConvertFrom-Json
$normal = '6b16372913dfff61833ab032'
$nc = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
$head = @{Authorization = "Bearer " + $nc.users.($nc.userId).auth.token}; $base = 'https://api.netlify.com/api/v1'
$live = Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head
if($live.name -ne 'css-workbench-staging-a5859462c5' -or $live.account_id -ne $site.account_id){ throw 'Site pin mismatch' }
if($live.published_deploy.id -ne $normal){ throw "Staging is not on the recorded normal deploy ($($live.published_deploy.id))" }
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
$marker = (Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID
$syn = Open-RawBlob "$r\synthetic.dpapi" | ConvertFrom-Json
$endpoint = "$base/accounts/$($site.account_id)/env"; $q = "?site_id=$($site.site_id)"
$out = [ordered]@{}
function Publish($id){ $null = Invoke-RestMethod "$base/sites/$($site.site_id)/deploys/$id/restore" -Headers $head -Method Post
  for($i=0;$i -lt 30;$i++){ if((Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head).published_deploy.id -eq $id){ Start-Sleep 3; return }; Start-Sleep 2 }; throw "publish $id not confirmed" }
function Probe(){
  $o = $site.origin; $res = [ordered]@{}
  $res.static = (Invoke-WebRequest "$o/" -UseBasicParsing).StatusCode
  $body = @{action='login';username=$syn.username;password=$syn.password} | ConvertTo-Json -Compress
  try { $w = Invoke-WebRequest "$o/api/workbench" -Method Post -UseBasicParsing -ContentType 'application/json' -Headers @{Origin=$o;'x-workbench-staging'=$marker} -Body $body; $res.login = [int]$w.StatusCode }
  catch { $res.login = [int]$_.Exception.Response.StatusCode; $s = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream()); $res.maintenanceMessage = ($s.ReadToEnd() -match 'yangilanmoqda') }
  return $res
}
try {
  # 1
  $null = Invoke-RestMethod ($endpoint + $q) -Headers $head -Method Post -ContentType 'application/json' -Body (ConvertTo-Json -InputObject @(@{key='WORKBENCH_MAINTENANCE';values=@(@{context='all';value='1'})}) -Compress -Depth 6)
  $cli = "$env:LOCALAPPDATA\WorkbenchTools\netlify\node_modules\.bin\netlify.cmd"; $env:NETLIFY_TELEMETRY_DISABLED='1'; $env:NO_UPDATE_NOTIFIER='1'
  Push-Location $root
  try { $json = & $cli deploy --site $site.site_id --dir public --functions netlify/functions --message "pg-maintenance (draft) $(Get-Date -Format s)" --json 2> "$r\pg-maintenance.log"; $code = $LASTEXITCODE } finally { Pop-Location }
  if($code){ throw "maintenance draft failed; see $r\pg-maintenance.log" }
  $maint = (($json -join "`n") | ConvertFrom-Json).deploy_id; $out.maintenance_deploy = $maint
  Publish $maint; $out.step1_maintenance = Probe
} finally {
  # 2 (always: never leave the variable set)
  try { $null = Invoke-RestMethod ($endpoint + '/WORKBENCH_MAINTENANCE' + $q) -Headers $head -Method Delete } catch {}
  Publish $normal; $out.step2_normal = Probe
}
# 3 + 4
Publish $maint; $out.step3_maintenance_after_env_removed = Probe
Publish $normal; $out.step4_normal = Probe
$out.env_keys_after = (@(Invoke-RestMethod ($endpoint + $q) -Headers $head) | ForEach-Object { $_ } | ForEach-Object key | Sort-Object) -join ','
$out.published_after = (Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head).published_deploy.id
$text = "generated: $(Get-Date -Format o)`n" + ($out | ConvertTo-Json -Depth 4)
$text | Set-Content (Join-Path $PSScriptRoot 'reports\11-maintenance-rehearsal.txt') -Encoding UTF8
Write-Output $text
