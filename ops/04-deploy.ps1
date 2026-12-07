# Deploy the current working tree to the ISOLATED staging site only (pinned by ID). Usage: -Label recovery|normal
param([Parameter(Mandatory)][ValidateSet('recovery','normal')][string]$Label)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
$site = Get-Content "$r\staging-site.json" -Raw | ConvertFrom-Json
if($site.name -ne 'css-workbench-staging-a5859462c5'){ throw 'Site pin mismatch' }
$cli = "$env:LOCALAPPDATA\WorkbenchTools\netlify\node_modules\.bin\netlify.cmd"
$env:NETLIFY_TELEMETRY_DISABLED = '1'; $env:NO_UPDATE_NOTIFIER = '1'
Push-Location $root
try {
  $json = & $cli deploy --site $site.site_id --prod --dir public --functions netlify/functions --message "pg-$Label $(Get-Date -Format s)" --json 2> "$r\pg-$Label-release.log"
  $code = $LASTEXITCODE
} finally { Pop-Location }
$json | Set-Content "$r\pg-$Label-release.json" -Encoding UTF8
if($code){ throw "Deploy failed ($code); see $r\pg-$Label-release.log" }
$d = ($json -join "`n") | ConvertFrom-Json
$line = "generated: $(Get-Date -Format o)`nlabel: $Label`ndeploy_id: $($d.deploy_id)`nsite: $($d.site_name)`nurl: $($d.url)"
$line | Set-Content (Join-Path $PSScriptRoot "reports\04-deploy-$Label.txt") -Encoding UTF8
Write-Output $line
