# Production cutover procedure (Google Sheets -> Supabase PostgreSQL), one stage per invocation.
# See docs/PRODUCTION-CUTOVER.md for the order, gates and rollback. Validated on staging + a local database.
#
#   -Site staging|production   Netlify site pin (production = css-mashqlar). Required for every stage.
#   -Stage store-secrets       OWNER runs this in a terminal: prompts for the Supabase owner session-pooler URI and the
#                              teacher login/password; stores them DPAPI-encrypted (the password itself is not stored).
#   -Stage convert-db [-RehearsalSourceId <id>]
#                              Owner decision 2026-12-07: production REUSES the css-workbench-staging Supabase project.
#                              Guarded: production site must still be on the Google deploy, a verified backup < 2 h old
#                              must exist, DB must carry the staging marker (or 'production' with rehearsal data only).
#                              One transaction: empty all data tables, reset teacher row, marker -> 'production'
#                              (not ready), rotate the workbench_app password (old one revoked). Schema/grants kept.
#   -Stage prepare-db          (Only for a brand-new empty project; not used with the reuse decision.)
#   -Stage freeze              Back up Netlify env, set PostgreSQL env + WORKBENCH_MAINTENANCE=1, draft-deploy, publish.
#   -Stage import -Snapshot <file> -SourceId <spreadsheet id>
#                              Seal the snapshot (DPAPI), importer apply -> verify -> activate.
#   -Stage open                Remove maintenance, build recovery + normal drafts, publish normal (production: lock it).
#   -Stage release             After the cutover: build recovery + normal production deploys of origin/master (no maintenance),
#                              publish normal and lock it. Same canary/confirm gate as open.
#   -Stage publish -DeployId <id>   Publish (restore) a recorded deploy. Rollback = this.
#   -LocalOwnerUrl <url>       Rehearsal only: run prepare-db/import against a disposable 127.0.0.1 database.
# Secrets live only in DPAPI files and process memory. Reports contain no secrets.
param(
  [Parameter(Mandatory)][ValidateSet('staging','production')][string]$Site,
  [Parameter(Mandatory)][ValidateSet('store-secrets','convert-db','prepare-db','freeze','import','open','release','publish','confirm')][string]$Stage,
  [string]$Snapshot, [string]$SourceId, [string]$DeployId, [string]$LocalOwnerUrl, [string]$RehearsalSourceId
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
  if($Site -eq 'production'){ return Build-Production $label }
  # Staging only (all-context env). Clean tree of the committed HEAD (never stray working-tree files).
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
function Build-Production($label){
  # Production secrets (GAS_SECRET, SESSION_SECRET) exist ONLY in the production deploy context. CLI drafts run as
  # deploy-preview (empty secrets -> every API call 503; root cause of the 2026-12-07 outage) and the CLI refuses
  # --prod while publishing is locked. So: Netlify's own production build of master, which the lock keeps unpublished.
  $commit = (git -C $root rev-parse HEAD).Trim()
  $remote = ((git -C $root ls-remote origin refs/heads/master) -split '\s+')[0]
  if($remote -ne $commit){ throw "origin/master ($remote) is not the cutover commit $commit; push it to master first (publishing is locked)" }
  # Pages must reference the current content-stamped assets and version.json (open pages compare it to detect updates).
  & node (Join-Path $root 'ops/stamp-assets.mjs') --check | Out-Host; if($LASTEXITCODE){ throw 'REFUSED: stale asset stamps; run node ops/stamp-assets.mjs, commit and push' }
  $before = (Invoke-RestMethod "$base/sites/$($pin.id)" -Headers $head).published_deploy
  if(-not $before.locked){ throw 'REFUSED: production publishing is not locked' }
  $build = Invoke-RestMethod "$base/sites/$($pin.id)/builds" -Headers $head -Method Post
  $id = $build.deploy_id; W "$label build requested: deploy $id"
  for($i=0;$i -lt 90;$i++){
    $d = Invoke-RestMethod "$base/deploys/$id" -Headers $head
    if($d.state -eq 'ready'){ break }; if($d.state -eq 'error'){ throw "build $id failed: $($d.error_message)" }; Start-Sleep 10
  }
  if($d.state -ne 'ready'){ throw "build $id not ready" }
  if($d.context -ne 'production' -or $d.commit_ref -ne $commit){ throw "build $id has context=$($d.context) commit=$($d.commit_ref); refusing" }
  if((Invoke-RestMethod "$base/sites/$($pin.id)" -Headers $head).published_deploy.id -ne $before.id){ throw 'lock did not hold: published deploy changed' }
  W "$label PRODUCTION BUILD deploy_id=$id commit=$commit (unpublished, locked)"; return $id
}
function Publish($id){
  $d = Invoke-RestMethod "$base/deploys/$id" -Headers $head
  if($Site -eq 'production' -and $d.context -ne 'production'){ throw "REFUSED: $id is a $($d.context) deploy; production needs a production-context build (secrets)" }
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

# A production deploy counts as working only after the owner's canary account has logged in, read, written and read
# back through a second session (ops/canary/check.mjs, run by the owner; the report holds no password). Unauthenticated
# probes and static pages are not enough: the 2026-12-07 outage passed both.
function Assert-Canary([datetime]$afterUtc){
  if($Site -ne 'production'){ return }
  $f = Join-Path $PSScriptRoot 'reports\13-canary-css-mashqlar.netlify.app.json'
  $live = (Netlify).published_deploy.id
  if(-not (Test-Path $f)){ throw "REFUSED: no canary report. Owner runs: node ops\canary\check.mjs <canary-username>" }
  $r = Get-Content $f -Raw | ConvertFrom-Json
  $done = [datetime]::Parse([string]$r.finishedAt,$null,[Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime()
  if($r.result -ne 'PASS' -or $r.deploy.id -ne $live -or $done -lt $afterUtc.ToUniversalTime()){
    throw "REFUSED: canary report $($r.result) for deploy $($r.deploy.id) at $($r.finishedAt); need PASS for live $live after $($afterUtc.ToUniversalTime().ToString('o')). Owner runs: node ops\canary\check.mjs <canary-username>"
  }
  W "canary PASS for live $live at $($r.finishedAt) ($(@($r.checks).Count) checks)"
}

# Fingerprint of all student-owned data except the canary account ('test'): accounts and credentials, progress
# (revision, work, teacher awards), weekly attempts, corrections and teacher actions. Any change = a real write.
function Get-WriteFingerprint(){
  Invoke-Node @'
import pg from 'pg';
const c=new pg.Client({connectionString:process.env.WB_OWNER,ssl:{rejectUnauthorized:true}});await c.connect();
const r=(await c.query(`SET search_path=workbench; SELECT
 (SELECT count(*) FROM students WHERE id<>'test')::text AS students,
 (SELECT coalesce(md5(string_agg(id||'|'||login||'|'||verifier||'|'||credential_version,',' ORDER BY id)),'') FROM students WHERE id<>'test') AS credentials,
 (SELECT coalesce(md5(string_agg(student||'|'||revision||'|'||md5(original::text)||'|'||md5(overrides::text),',' ORDER BY student)),'') FROM progress WHERE student<>'test') AS progress,
 (SELECT count(*) FROM attempts WHERE student<>'test')::text AS attempts,
 (SELECT count(*) FROM corrections WHERE student<>'test')::text AS corrections,
 (SELECT count(*) FROM admin_history WHERE student IS DISTINCT FROM 'test')::text AS admin`)).at(-1).rows[0];
console.log(JSON.stringify(r));await c.end();
'@ @{WB_OWNER=(Get-OwnerUrl); NODE_EXTRA_CA_CERTS="$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"}
}

switch($Stage){
'store-secrets' {
  if($Site -ne 'production'){ throw 'store-secrets is for production only' }
  if(-not (Test-Path $pin.owner)){
    $u = Read-Host 'Supabase PRODUCTION owner session-pooler URI (postgresql://postgres.<ref>:<password>@...:5432/postgres)' -AsSecureString
    Save-SecureBlob $pin.owner $u
  } else { W "owner URI already stored ($($pin.owner)); only the teacher credential is requested" }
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
'convert-db' {
  if($Site -ne 'production' -or $LocalOwnerUrl){ throw 'convert-db applies only to the hosted production target' }
  $googleDeploy = '6b1644e224f24e617d0f4742'  # production-context Git build of fd46507 (6b16423e was a broken deploy-preview draft)
  $s = Netlify
  if($s.published_deploy.id -ne $googleDeploy){ throw "REFUSED: production is not on the Google-backed deploy ($($s.published_deploy.id)); the database may hold real student data" }
  $stagingOwnerFile = "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi"
  $ownerFile = if(Test-Path $pin.owner){ $pin.owner } elseif(Test-Path $stagingOwnerFile){ $stagingOwnerFile } else { throw 'no owner URI file' }
  $recent = Get-ChildItem "$env:LOCALAPPDATA\WorkbenchBackup\db" -Filter '*.dump.dpapi' | Where-Object { $_.LastWriteTime -gt (Get-Date).AddHours(-2) } | Sort-Object LastWriteTime | Select-Object -Last 1
  $rep = Get-ChildItem (Join-Path $PSScriptRoot 'reports') -Filter '10-backup-restore-*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1
  $repJson = if($rep){ Get-Content $rep.FullName -Raw | ConvertFrom-Json }
  if(-not $recent -or -not $repJson -or $repJson.sealed -ne $recent.FullName -or @($repJson.verify.mismatches).Count -or -not $repJson.verify.sequencesMatch){ throw 'REFUSED: run ops\10-backup-restore.ps1 first (verified backup < 2 h old required)' }
  W "backup gate OK: $($recent.Name)"
  $stagingMarker = (Open-RawBlob "$env:LOCALAPPDATA\WorkbenchRehearsal-a5859462c5\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID
  $oldRuntimeFile = if(Test-Path "$($pin.private)\runtime.dpapi"){ "$($pin.private)\runtime.dpapi" } else { "$env:LOCALAPPDATA\WorkbenchRehearsal-a5859462c5\postgres-runtime.dpapi" }
  $newPw = -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
  $out = Invoke-Node @'
import pg from 'pg';import {connectionOptions} from './server/postgres.mjs';
const c=new pg.Client(connectionOptions(process.env.WB_OWNER));await c.connect();
const q=async(s,p)=>(await c.query(s,p)).rows;
const [inst]=await q('SELECT marker,ready FROM workbench.installation');
const archive=await q("SELECT snapshot->>'source' AS source FROM workbench.source_archive");
const rehearsal=inst.marker==='production'&&archive.every(a=>a.source===process.env.WB_REHEARSAL)&&(archive.length===0||process.env.WB_REHEARSAL);
if(!(inst.marker===process.env.WB_STAGING_MARKER||rehearsal))throw Error('REFUSED: database marker/archive is not staging or rehearsal data');
const grants=async()=>JSON.stringify(await q("SELECT table_name,privilege_type,grantee FROM information_schema.role_table_grants WHERE table_schema='workbench' ORDER BY 1,2,3"));
const before=await grants();
const counts=async()=>Object.fromEntries((await q("SELECT c.relname n FROM pg_class c JOIN pg_namespace s ON s.oid=c.relnamespace WHERE s.nspname='workbench' AND c.relkind='r' ORDER BY 1")).map(r=>r.n)
  .map(n=>[n,null]));
const removed={};for(const t of Object.keys(await counts()))removed[t]=Number((await q(`SELECT count(*) n FROM workbench.${t}`))[0].n);
await c.query('BEGIN');
await c.query('TRUNCATE workbench.checkpoints,workbench.source_archive,workbench.corrections,workbench.admin_history,workbench.attempts,workbench.progress,workbench.diagnostics,workbench.rate_limits,workbench.students RESTART IDENTITY');
await c.query("UPDATE workbench.teacher SET verifier=NULL,version='0',named=false,session_tag=NULL,expires=NULL,actor=NULL");
await c.query("UPDATE workbench.installation SET marker='production',ready=false");
await c.query(`ALTER ROLE workbench_app PASSWORD '${process.env.WB_NEWPW}'`);
await c.query('COMMIT');
await q("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE usename='workbench_app'");
const after={};for(const t of Object.keys(removed))after[t]=Number((await q(`SELECT count(*) n FROM workbench.${t}`))[0].n);
const [i2]=await q('SELECT marker,ready FROM workbench.installation');const [t2]=await q('SELECT * FROM workbench.teacher');
const [p]=await q("SELECT has_schema_privilege('anon','workbench','USAGE') a, has_schema_privilege('authenticated','workbench','USAGE') b");
console.log(JSON.stringify({removed,after,installation:i2,teacherReset:t2.verifier===null&&t2.version==='0'&&!t2.named,grantsUnchanged:before===await grants(),anonNoUsage:!p.a,authenticatedNoUsage:!p.b}));
await c.end();
'@ @{WB_OWNER=(Open-SecureBlob $ownerFile); WB_STAGING_MARKER=$stagingMarker; WB_REHEARSAL=$RehearsalSourceId; WB_NEWPW=$newPw; NODE_EXTRA_CA_CERTS="$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"}
  Save-SecureBlob "$($pin.private)\runtime.dpapi" (ConvertTo-SecureString $newPw -AsPlainText -Force)
  W "converted: $out"
  # Prove the new runtime credential works and the previous one is revoked (via the transaction pooler, as Netlify connects).
  $owner = [Uri](Open-SecureBlob $ownerFile); $ref = $owner.UserInfo.Split(':')[0].Split('.')[1]
  $mk = { param($pw) "postgresql://workbench_app.${ref}:$pw@$($owner.Host):6543/postgres" }
  $probe = Invoke-Node @'
import pg from 'pg';import {connectionOptions} from './server/postgres.mjs';
const tryUrl=async u=>{const c=new pg.Client({...connectionOptions(u),connectionTimeoutMillis:15000});try{await c.connect();const r=(await c.query('SELECT marker,ready FROM workbench.installation')).rows[0];await c.end();return r;}catch(e){return {error:e.code||e.message.slice(0,40)};}};
const fresh=await tryUrl(process.env.WB_NEW),old=await tryUrl(process.env.WB_OLD);
console.log(JSON.stringify({newCredential:fresh,oldCredentialRejected:!!old.error,oldError:old.error}));
'@ @{WB_NEW=(& $mk $newPw); WB_OLD=(& $mk (Open-SecureBlob $oldRuntimeFile)); NODE_EXTRA_CA_CERTS="$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"}
  W "runtime credential check: $probe"
  # The owner URI now belongs to production: move it to the production pin so staging tooling can no longer open it.
  if($ownerFile -eq $stagingOwnerFile){ Copy-Item $stagingOwnerFile $pin.owner; Remove-Item $stagingOwnerFile; W "owner URI moved to $($pin.owner) (staging file removed)" }
  W "CONVERTED. Database is empty, marker 'production', not ready. Production site untouched."
}
'freeze' {
  Assert-Canary ((Get-Date).ToUniversalTime().AddHours(-24))   # the Google-backed site must be verified working before the window
  $s = Netlify; W "published before freeze: $($s.published_deploy.id)"
  $existing = Get-SiteEnv
  $backup = "$($pin.private)\netlify-env-before-cutover.dpapi"
  if(-not (Test-Path $backup)){ Save-RawBlob $backup ($existing | ConvertTo-Json -Depth 8 -Compress); W "env backup: $backup ($($existing.Count) keys)" }
  $val = { param($k) ($existing | Where-Object key -eq $k).values | Where-Object context -eq 'all' | Select-Object -First 1 -ExpandProperty value }
  if($Site -eq 'production'){
    $owner = [Uri](Open-SecureBlob $pin.owner); $ref = $owner.UserInfo.Split(':')[0].Split('.')[1]
    $dbUrl = "postgresql://workbench_app.${ref}:$(Open-SecureBlob "$($pin.private)\runtime.dpapi")@$($owner.Host):6543/postgres"
    $t = Open-RawBlob "$($pin.private)\teacher.dpapi" | ConvertFrom-Json
    # GAS_SECRET and SESSION_SECRET are production-context Netlify secrets (unreadable via API). They stay as they are:
    # PostgreSQL mode uses GAS_SECRET as the proof secret when WORKBENCH_PROOF_SECRET is unset (server/auth.mjs).
    if(-not ($existing | Where-Object key -eq 'GAS_SECRET') -or -not ($existing | Where-Object key -eq 'SESSION_SECRET')){ throw 'production GAS_SECRET/SESSION_SECRET missing' }
    if($existing | Where-Object key -eq 'WORKBENCH_PROOF_SECRET'){ throw 'unexpected WORKBENCH_PROOF_SECRET on production; it must be unset' }
    $set = [ordered]@{ WORKBENCH_STORAGE='postgres'; WORKBENCH_DATABASE_URL=$dbUrl; WORKBENCH_DATABASE_CA_PEM=[IO.File]::ReadAllText("$env:LOCALAPPDATA\css-workbench-supabase-ca.crt")
      ADMIN_USERNAME=$t.ADMIN_USERNAME; ADMIN_PASSWORD_HASH=$t.ADMIN_PASSWORD_HASH; WORKBENCH_RECOVERY_ONLY='0'; WORKBENCH_MAINTENANCE='1' }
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
  $fp = Get-WriteFingerprint; [IO.File]::WriteAllText("$dbFiles\post-import-fingerprint.json",$fp); W "post-import fingerprint: $fp"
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
  W "OPEN (NOT CONFIRMED). recovery=$recovery normal=$normal. Owner: node ops\canary\check.mjs <canary-username>; then -Stage confirm."
}
'release' {
  $was = (Netlify).published_deploy.id
  $storage = ((Get-SiteEnv | Where-Object key -eq 'WORKBENCH_STORAGE').values | Select-Object -First 1).value
  if($storage -ne 'postgres' -or (Get-SiteEnv | Where-Object key -eq 'WORKBENCH_MAINTENANCE')){ throw "REFUSED: release is only for the open PostgreSQL site (storage=$storage)" }
  Set-SiteEnv 'WORKBENCH_RECOVERY_ONLY' '1'; $recovery = Deploy-Draft 'recovery'
  Set-SiteEnv 'WORKBENCH_RECOVERY_ONLY' '0'; $normal = Deploy-Draft 'normal'
  Publish $normal
  $p = Probe; if($p.api -ne 401){ W "probe $($p.api); rolling back to $was"; Publish $was; throw "unexpected probe status $($p.api); restored $was" }
  if($Site -eq 'production'){ $null = Invoke-RestMethod "$base/deploys/$normal/lock" -Headers $head -Method Post; W "locked $normal" }
  W "RELEASED (NOT CONFIRMED). recovery=$recovery normal=$normal previous=$was. Owner: node ops\canary\check.mjs <canary-username>; then -Stage confirm. Rollback: -Stage publish -DeployId $was"
}
'publish' {
  if($DeployId -notmatch '^[0-9a-f]{24}$'){ throw '-DeployId required' }
  $null = Netlify
  # Rollback to Google Sheets would drop everything written to PostgreSQL after the import. Refuse it once any
  # student data (canary excluded) differs from the post-import fingerprint; the PostgreSQL recovery deploy (same DB) keeps those writes.
  $fpFile = "$dbFiles\post-import-fingerprint.json"
  if($Site -eq 'production' -and (Test-Path $fpFile)){
    $target = Invoke-RestMethod "$base/deploys/$DeployId" -Headers $head
    $cutoverStart = (Get-Item $fpFile).LastWriteTimeUtc
    if([datetime]::Parse([string]$target.created_at,$null,[Globalization.DateTimeStyles]::RoundtripKind).ToUniversalTime() -lt $cutoverStart.AddHours(-6) -or $target.commit_ref -eq 'fd4650785241f2f756548dbfcf08aa177eb0f25f'){
      $now = Get-WriteFingerprint; $was = [IO.File]::ReadAllText($fpFile)
      if($now -ne $was){ throw "REFUSED: PostgreSQL has accepted student writes since the import ($was -> $now). Publishing the Google-backed deploy $DeployId would lose them. Publish the PostgreSQL recovery deploy instead (same database)." }
      W "no student writes since import (fingerprint unchanged); Google rollback allowed"
    }
  }
  Publish $DeployId; $null = Probe
  W "PUBLISHED (NOT CONFIRMED). Owner: node ops\canary\check.mjs <canary-username>; then -Stage confirm."
}
'confirm' {
  $live = (Netlify).published_deploy.id
  $at = [datetime]::Parse([string](Invoke-RestMethod "$base/deploys/$live" -Headers $head).published_at,$null,[Globalization.DateTimeStyles]::RoundtripKind)
  Assert-Canary $at
  W "CONFIRMED: $live passed the authenticated canary check after it was published."
}
}
