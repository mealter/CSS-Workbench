# Production cutover procedure (Google Sheets -> Supabase PostgreSQL), one stage per invocation.
# See docs/PRODUCTION-CUTOVER.md for the order, gates and rollback. Validated on staging + a local database.
#
#   -Site staging|production   Netlify site pin (production = css-mashqlar). Required for every stage.
#   -Stage store-secrets       OWNER runs this in a terminal: prompts for the Supabase owner session-pooler URI and the
#                              teacher login/password; stores them DPAPI-encrypted (the password itself is not stored).
#   -Stage prepare-db          Empty target: schema, installation marker, restricted login role (random password, DPAPI).
#   -Stage freeze              Back up Netlify env, set PostgreSQL env + WORKBENCH_MAINTENANCE=1, draft-deploy, publish.
#   -Stage import -Snapshot <file> -SourceId <spreadsheet id>
#                              Seal the snapshot (DPAPI), importer apply -> verify -> activate.
#   -Stage open                Remove maintenance, build recovery + normal drafts, publish normal (production: lock it).
#   -Stage publish -DeployId <id>   Publish (restore) a recorded deploy. Rollback = this.
#   -LocalOwnerUrl <url>       Rehearsal only: run prepare-db/import against a disposable 127.0.0.1 database.
# Secrets live only in DPAPI files and process memory. Reports contain no secrets.
param(
  [Parameter(Mandatory)][ValidateSet('staging','production')][string]$Site,
  [Parameter(Mandatory)][ValidateSet('store-secrets','prepare-db','freeze','import','open','publish')][string]$Stage,
  [string]$Snapshot, [string]$SourceId, [string]$DeployId, [string]$LocalOwnerUrl
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$root = Split-Path -Parent $PSScriptRoot
$pins = @{
  staging    = @{ id='73145ab9-79f0-497b-9514-3418f6be2d8c'; name='css-workbench-staging-a5859462c5'; origin='https://css-workbench-staging-a5859462c5.netlify.app'; private="$env:LOCALAPPDATA\WorkbenchRehearsal-a5859462c5"; owner="$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi" }
  production = @{ id='b28a458d-a253-497e-baf5-ec3c0e919fab'; name='css-mashqlar'; origin='https://css-mashqlar.netlify.app'; private="$env:LOCALAPPDATA\WorkbenchProduction"; owner="$env:LOCALAPPDATA\css-workbench-production-pg.dpapi" }
}
$pin = $pins[$Site]; New-Item -ItemType Directory -Force $pin.private | Out-Null
$account = '67975213b0b4ee21260d8b5e'
$marker = if($Site -eq 'production'){ 'production' } else { $null }
$log = Join-Path $PSScriptRoot "reports\12-cutover-$Site.txt"
function W($s){ Add-Content -LiteralPath $log -Value "$(Get-Date -Format o) [$Stage] $s" -Encoding UTF8; Write-Host $s }
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
function Save-SecureBlob($f,[Security.SecureString]$s){ [IO.File]::WriteAllText($f,(ConvertFrom-SecureString $s)) }
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
function Save-RawBlob($f,$text){ [IO.File]::WriteAllBytes($f,[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($text),$null,'CurrentUser')) }
function Invoke-Node($js,$envs){
  $mjs = Join-Path $root ".cut-$PID.mjs"; Set-Content $mjs $js -Encoding UTF8
  foreach($k in $envs.Keys){ Set-Item "Env:$k" $envs[$k] }
  $ErrorActionPreference = 'Continue'; Push-Location $root
  try { $o = node $mjs 2>&1 | Out-String; $code = $LASTEXITCODE } finally { Pop-Location; Remove-Item $mjs -ErrorAction SilentlyContinue; foreach($k in $envs.Keys){ Remove-Item "Env:$k" -ErrorAction SilentlyContinue }; $ErrorActionPreference = 'Stop' }
  if($code){ throw "node step failed: $(($o -replace 'postgres(ql)?://\S+','<url>').Trim())" }
  return $o.Trim()
}
function Get-OwnerUrl(){ if($LocalOwnerUrl){ if(([Uri]$LocalOwnerUrl).Host -ne '127.0.0.1'){ throw 'LocalOwnerUrl must be 127.0.0.1' }; return $LocalOwnerUrl }; return Open-SecureBlob $pin.owner }
$dbFiles = if($LocalOwnerUrl){ "$($pin.private)\rehearsal-local" } else { $pin.private }; New-Item -ItemType Directory -Force $dbFiles | Out-Null

# ---------------- Netlify helpers (site pinned) ----------------
function Netlify(){
  $nc = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
  $script:head = @{Authorization = "Bearer " + $nc.users.($nc.userId).auth.token}; $script:base = 'https://api.netlify.com/api/v1'
  $s = Invoke-RestMethod "$base/sites/$($pin.id)" -Headers $head
  if($s.name -ne $pin.name -or $s.ssl_url -ne $pin.origin -or $s.account_id -ne $account){ throw 'Site pin mismatch' }
  $script:envEndpoint = "$base/accounts/$account/env"; $script:q = "?site_id=$($pin.id)"
  return $s
}
function Get-SiteEnv(){ @(Invoke-RestMethod ($envEndpoint + $q) -Headers $head) | ForEach-Object { $_ } }
function Set-SiteEnv($key,$value){
  $item = @{key=$key; values=@(@{context='all'; value=$value})}
  if(Get-SiteEnv | Where-Object key -eq $key){ $null = Invoke-RestMethod ($envEndpoint + '/' + $key + $q) -Headers $head -Method Put -ContentType 'application/json' -Body ($item | ConvertTo-Json -Compress -Depth 6) }
  else { $null = Invoke-RestMethod ($envEndpoint + $q) -Headers $head -Method Post -ContentType 'application/json' -Body (ConvertTo-Json -InputObject @($item) -Compress -Depth 6) }
}
function Remove-SiteEnv($key){ if(Get-SiteEnv | Where-Object key -eq $key){ $null = Invoke-RestMethod ($envEndpoint + '/' + $key + $q) -Headers $head -Method Delete } }
function Deploy-Draft($label){
  # Clean tree of the committed HEAD (never stray working-tree files).
  $commit = (git -C $root rev-parse HEAD).Trim()
  if(@(git -C $root status --porcelain -- public netlify server db package.json netlify.toml).Count){ throw 'Uncommitted application changes; commit first' }
  $dir = Join-Path $env:TEMP "wb-cutover-$label-$PID"; New-Item -ItemType Directory -Force $dir | Out-Null
  git -C $root archive --format=tar -o "$dir.tar" $commit; tar -xf "$dir.tar" -C $dir; Remove-Item "$dir.tar"
  $cli = "$env:LOCALAPPDATA\WorkbenchTools\netlify\node_modules\.bin\netlify.cmd"; $env:NETLIFY_TELEMETRY_DISABLED='1'; $env:NO_UPDATE_NOTIFIER='1'
  Push-Location $dir
  try {
    $ErrorActionPreference = 'Continue'; npm ci --omit=dev --no-audit --no-fund --loglevel=error *> "$dir.npm.log"
    $json = & $cli deploy --site $pin.id --dir public --functions netlify/functions --message "cutover $label $($commit.Substring(0,7)) (draft)" --json 2> "$dir.log"; $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
  } finally { Pop-Location }
  if($code){ throw "draft deploy failed; see $dir.log" }
  Remove-Item -Recurse -Force $dir
  $id = (($json -join "`n") | ConvertFrom-Json).deploy_id
  W "$label DRAFT deploy_id=$id commit=$commit"; return $id
}
function Publish($id){
  $d = Invoke-RestMethod "$base/deploys/$id" -Headers $head
  if($d.site_id -ne $pin.id -or $d.state -ne 'ready'){ throw "Deploy $id is not a ready deploy of $($pin.name)" }
  $was = (Invoke-RestMethod "$base/sites/$($pin.id)" -Headers $head).published_deploy.id
  $null = Invoke-RestMethod "$base/sites/$($pin.id)/deploys/$id/restore" -Headers $head -Method Post
  for($i=0;$i -lt 30;$i++){ if((Invoke-RestMethod "$base/sites/$($pin.id)" -Headers $head).published_deploy.id -eq $id){ W "LIVE: $id (was $was)"; Start-Sleep 3; return }; Start-Sleep 2 }
  throw "publish of $id not confirmed"
}
function Probe(){
  $res = [ordered]@{ static = (Invoke-WebRequest "$($pin.origin)/" -UseBasicParsing).StatusCode }
  $hdr = @{Origin=$pin.origin}; if($Site -eq 'staging'){ $hdr['x-workbench-staging'] = (Open-RawBlob "$($pin.private)\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID }
  try { $w = Invoke-WebRequest "$($pin.origin)/api/workbench" -Method Post -UseBasicParsing -ContentType 'application/json' -Headers $hdr -Body '{"action":"login","username":"cutover_probe","password":"not-a-real-password"}'; $res.api = [int]$w.StatusCode }
  catch { $res.api = [int]$_.Exception.Response.StatusCode; $sr = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream()); $res.maintenance = ($sr.ReadToEnd() -match 'yangilanmoqda') }
  W "probe: $($res | ConvertTo-Json -Compress)"; return $res
}

switch($Stage){
'store-secrets' {
  if($Site -ne 'production'){ throw 'store-secrets is for production only' }
  $u = Read-Host 'Supabase PRODUCTION owner session-pooler URI (postgresql://postgres.<ref>:<password>@...:5432/postgres)' -AsSecureString
  Save-SecureBlob $pin.owner $u
  $name = Read-Host 'Teacher login name (ADMIN_USERNAME)'
  $p1 = Read-Host 'Teacher password (>=14 chars, letters and non-letters)' -AsSecureString
  $p2 = Read-Host 'Repeat teacher password' -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p1))
  if($plain -ne [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p2))){ throw 'Passwords differ' }
  if($plain.Length -lt 14 -or $plain -notmatch '[A-Za-z]' -or $plain -notmatch '[^A-Za-z]'){ throw 'Teacher password too weak for production' }
  $hash = Invoke-Node @'
import {randomBytes,scryptSync} from 'node:crypto';const s=randomBytes(16).toString('hex');
console.log(['scrypt',32768,8,3,s,scryptSync(process.env.WB_P,s,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$'));
'@ @{WB_P=$plain}
  Save-RawBlob "$($pin.private)\teacher.dpapi" (@{ADMIN_USERNAME=$name.Trim().ToLower(); ADMIN_PASSWORD_HASH=$hash} | ConvertTo-Json -Compress)
  W "stored owner URI and teacher verifier (DPAPI); keep the teacher password in your password manager"
}
'prepare-db' {
  $owner = Get-OwnerUrl
  $runtimePw = -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
  $out = Invoke-Node @'
import fs from 'node:fs';import pg from 'pg';import {connectionOptions} from './server/postgres.mjs';
const u=process.env.WB_OWNER,local=new URL(u).hostname==='127.0.0.1';
const c=new pg.Client(local?{connectionString:u}:connectionOptions(u));await c.connect();
const empty=(await c.query("SELECT count(*)::int n FROM pg_namespace WHERE nspname='workbench'")).rows[0].n===0;
if(!empty)throw Error('target already has a workbench schema - refusing (never recreate existing infrastructure)');
const roleExists=(await c.query("SELECT 1 FROM pg_roles WHERE rolname='workbench_runtime'")).rowCount>0;
let sql=fs.readFileSync('db/001-workbench.sql','utf8');if(roleExists)sql=sql.replace(/^CREATE ROLE workbench_runtime[^;]*;/m,'');
await c.query('BEGIN');await c.query(sql);
await c.query('INSERT INTO workbench.installation(singleton,marker) VALUES(true,$1)',[process.env.WB_MARKER]);
const login=process.env.WB_LOGIN;
if((await c.query('SELECT 1 FROM pg_roles WHERE rolname=$1',[login])).rowCount)await c.query(`ALTER ROLE ${login} LOGIN PASSWORD '${process.env.WB_RPW}'`);
else await c.query(`CREATE ROLE ${login} LOGIN PASSWORD '${process.env.WB_RPW}'`);
await c.query(`GRANT workbench_runtime TO ${login}`);await c.query('COMMIT');
const deny=async s=>{try{await c.query('BEGIN');await c.query(`SET LOCAL ROLE ${login}`);await c.query(s);await c.query('ROLLBACK');return false}catch(e){await c.query('ROLLBACK');return e.code==='42501'}};
console.log(JSON.stringify({schema:true,marker:process.env.WB_MARKER,runtimeCannotReadArchive:await deny('SELECT 1 FROM workbench.source_archive'),runtimeCannotActivate:await deny('UPDATE workbench.installation SET ready=true')}));
await c.end();
'@ @{WB_OWNER=$owner; WB_MARKER=$(if($marker){$marker}else{throw 'prepare-db on staging is not supported (staging DB already exists)'}); WB_LOGIN='workbench_app'; WB_RPW=$runtimePw; NODE_EXTRA_CA_CERTS="$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"}
  Save-SecureBlob "$dbFiles\runtime.dpapi" (ConvertTo-SecureString $runtimePw -AsPlainText -Force)
  W "prepared: $out"
}
'freeze' {
  $s = Netlify; W "published before freeze: $($s.published_deploy.id)"
  $existing = Get-SiteEnv
  $backup = "$($pin.private)\netlify-env-before-cutover.dpapi"
  if(-not (Test-Path $backup)){ Save-RawBlob $backup ($existing | ConvertTo-Json -Depth 8 -Compress); W "env backup: $backup ($($existing.Count) keys)" }
  $val = { param($k) ($existing | Where-Object key -eq $k).values | Where-Object context -eq 'all' | Select-Object -First 1 -ExpandProperty value }
  if($Site -eq 'production'){
    $owner = [Uri](Open-SecureBlob $pin.owner); $ref = $owner.UserInfo.Split(':')[0].Split('.')[1]
    $dbUrl = "postgresql://workbench_app.${ref}:$(Open-SecureBlob "$($pin.private)\runtime.dpapi")@$($owner.Host):6543/postgres"
    $t = Open-RawBlob "$($pin.private)\teacher.dpapi" | ConvertFrom-Json
    $proof = & $val 'GAS_SECRET'; if(-not $proof){ throw 'production GAS_SECRET missing' }
    $set = [ordered]@{ WORKBENCH_STORAGE='postgres'; WORKBENCH_DATABASE_URL=$dbUrl; WORKBENCH_DATABASE_CA_PEM=[IO.File]::ReadAllText("$env:LOCALAPPDATA\css-workbench-supabase-ca.crt")
      WORKBENCH_PROOF_SECRET=$proof; ADMIN_USERNAME=$t.ADMIN_USERNAME; ADMIN_PASSWORD_HASH=$t.ADMIN_PASSWORD_HASH; WORKBENCH_RECOVERY_ONLY='0'; WORKBENCH_MAINTENANCE='1' }
  } else {
    if((& $val 'WORKBENCH_STORAGE') -ne 'postgres'){ throw 'staging is expected to be on PostgreSQL already' }
    $set = [ordered]@{ WORKBENCH_RECOVERY_ONLY='0'; WORKBENCH_MAINTENANCE='1' }
  }
  foreach($k in $set.Keys){ Set-SiteEnv $k $set[$k] }
  W "env set: $(($set.Keys) -join ',') (GAS_URL/GAS_SECRET/SESSION_SECRET/SITE_ORIGIN untouched)"
  $id = Deploy-Draft 'maintenance'; Publish $id
  $p = Probe; if($p.api -ne 503 -or -not $p.maintenance){ throw 'maintenance not effective' }
  W "FROZEN. Wait >= 10 minutes before exporting (legacy rate windows and write leases expire)."
}
'import' {
  if(-not $Snapshot -or -not $SourceId){ throw '-Snapshot and -SourceId are required' }
  $owner = Get-OwnerUrl
  $raw = [IO.File]::ReadAllText((Resolve-Path $Snapshot)) -replace '^﻿',''
  $sealed = "$dbFiles\snapshot-$(Get-Date -Format yyyyMMdd-HHmmss).json.dpapi"; Save-RawBlob $sealed $raw
  W "snapshot sealed: $sealed sha256=$((Get-FileHash (Resolve-Path $Snapshot) -Algorithm SHA256).Hash.ToLower())"
  $tmp = Join-Path $env:TEMP "wb-snap-$PID.json"; [IO.File]::WriteAllText($tmp,(Open-RawBlob $sealed))
  try {
    foreach($mode in 'apply','verify','activate'){
      $envs = @{WORKBENCH_MIGRATION_URL=$owner; WORKBENCH_TARGET_MARKER=$(if($marker){$marker}else{throw 'import on staging is not supported'}); WORKBENCH_SOURCE_ID=$SourceId; NODE_EXTRA_CA_CERTS="$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"}
      foreach($k in $envs.Keys){ Set-Item "Env:$k" $envs[$k] }
      $ErrorActionPreference = 'Continue'; Push-Location $root
      try { $o = node migration/import.mjs $mode $tmp 2>&1 | Out-String; $code = $LASTEXITCODE } finally { Pop-Location; foreach($k in $envs.Keys){ Remove-Item "Env:$k" -ErrorAction SilentlyContinue }; $ErrorActionPreference = 'Stop' }
      if($code){ W "$mode FAILED: $($o.Trim())"; throw "import $mode failed - stay frozen; rollback = publish the recorded Google-backed deploy" }
      $r = $o | ConvertFrom-Json
      $tables = ($r.tables.PSObject.Properties | ForEach-Object { "$($_.Name)=$($_.Value.sourceCount)/$($_.Value.destinationCount)$(if($_.Value.sourceChecksum -ne $_.Value.destinationChecksum){'!'})" }) -join ' '
      W "$mode OK: $tables"
    }
  } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
  W "IMPORTED + ACTIVATED. Next: backup (ops\10-backup-restore.ps1 -Env $Site), then -Stage open."
}
'open' {
  $s = Netlify
  Remove-SiteEnv 'WORKBENCH_MAINTENANCE'
  Set-SiteEnv 'WORKBENCH_RECOVERY_ONLY' '1'; $recovery = Deploy-Draft 'recovery'
  Set-SiteEnv 'WORKBENCH_RECOVERY_ONLY' '0'; $normal = Deploy-Draft 'normal'
  Publish $normal
  $p = Probe; if($p.api -ne 401){ throw "unexpected probe status $($p.api) (expected 401 for an unknown account)" }
  if($Site -eq 'production'){ $null = Invoke-RestMethod "$base/deploys/$normal/lock" -Headers $head -Method Post; W "locked $normal" }
  W "OPEN. recovery=$recovery normal=$normal. Run the canary checks now."
}
'publish' {
  if($DeployId -notmatch '^[0-9a-f]{24}$'){ throw '-DeployId required' }
  $null = Netlify; Publish $DeployId; $null = Probe
}
}
