# Objective 9: logical backup (pg_dump -Fc, owner session pooler) + restore into a SEPARATE EMPTY target + verification.
# Usage: powershell -ExecutionPolicy Bypass -File ops\10-backup-restore.ps1 -Target postgresql://postgres@127.0.0.1:<port>/postgres [-Env staging|production]
#   -Target : owner URL of an empty, disposable PostgreSQL 17 cluster on 127.0.0.1 (restore target; a new database is created there)
#   -Env    : which DPAPI owner URL to back up. "production" expects %LOCALAPPDATA%\css-workbench-production-pg.dpapi.
# The dump contains password verifiers and coursework: it is kept only DPAPI-encrypted (CurrentUser) under
# %LOCALAPPDATA%\WorkbenchBackup\db\, never in the repo. Plaintext exists only during this run.
# Read-only on the hosted database. Prints counts/booleans only.
param([Parameter(Mandatory)][string]$Target, [ValidateSet('staging','production')][string]$Env = 'staging')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$root = Split-Path -Parent $PSScriptRoot
$bin = "$env:LOCALAPPDATA\WorkbenchTools\pgsql\bin"
if(-not (Test-Path "$bin\pg_dump.exe")){ throw "pg_dump 17 not found in $bin" }
if(([Uri]$Target).Host -ne '127.0.0.1'){ throw 'Restore target must be a local disposable cluster (127.0.0.1)' }
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
$ownerFile = if($Env -eq 'staging'){ "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi" } else { "$env:LOCALAPPDATA\css-workbench-production-pg.dpapi" }
$owner = [Uri](Open-SecureBlob $ownerFile)
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dir = "$env:LOCALAPPDATA\WorkbenchBackup\db"; New-Item -ItemType Directory -Force $dir | Out-Null
$plain = Join-Path $env:TEMP "wb-$Env-$stamp-$PID.dump"
$sealed = Join-Path $dir "$Env-$stamp.dump.dpapi"
$log = [ordered]@{ env = $Env; generated = (Get-Date -Format o) }
try {
  # 1. Backup (custom format, workbench schema only; Supabase-managed schemas are not ours).
  $env:PGPASSWORD = [Uri]::UnescapeDataString($owner.UserInfo.Split(':',2)[1])
  $env:PGSSLMODE = 'verify-full'; $env:PGSSLROOTCERT = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
  $sw = [Diagnostics.Stopwatch]::StartNew()
  & "$bin\pg_dump.exe" --host $owner.Host --port $owner.Port --username ([Uri]::UnescapeDataString($owner.UserInfo.Split(':')[0])) --dbname $owner.AbsolutePath.TrimStart('/') `
      --format=custom --schema=workbench --file $plain --no-password 2> "$plain.err"
  if($LASTEXITCODE){ throw "pg_dump failed (exit $LASTEXITCODE): $((Get-Content "$plain.err" -Raw) -replace 'postgres(ql)?://\S+','<url>')" }
  $log.backup_seconds = [math]::Round($sw.Elapsed.TotalSeconds,1)
  $log.backup_bytes = (Get-Item $plain).Length
  $log.backup_sha256 = (Get-FileHash $plain -Algorithm SHA256).Hash.ToLower()
  Remove-Item Env:PGPASSWORD,Env:PGSSLMODE,Env:PGSSLROOTCERT
  [IO.File]::WriteAllBytes($sealed,[Security.Cryptography.ProtectedData]::Protect([IO.File]::ReadAllBytes($plain),$null,'CurrentUser'))
  $log.sealed = $sealed
  $toc = & "$bin\pg_restore.exe" --list $plain
  $log.toc_tables = @($toc | Where-Object { $_ -match ' TABLE workbench ' }).Count
  $log.toc_table_data = @($toc | Where-Object { $_ -match ' TABLE DATA workbench ' }).Count

  # 2. Restore into a NEW empty database on the local target, from the DECRYPTED sealed copy (proves the stored artifact works).
  Remove-Item $plain
  [IO.File]::WriteAllBytes($plain,[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($sealed),$null,'CurrentUser'))
  if((Get-FileHash $plain -Algorithm SHA256).Hash.ToLower() -ne $log.backup_sha256){ throw 'sealed copy does not round-trip' }
  $t = [Uri]$Target; $restoreDb = "wb_restore_$($stamp -replace '-','_')"
  $tArgs = @('--host',$t.Host,'--port',$t.Port,'--username',$t.UserInfo.Split(':')[0],'--no-password')
  & "$bin\psql.exe" @tArgs --dbname postgres -v ON_ERROR_STOP=1 -q -c "CREATE DATABASE $restoreDb" | Out-Null
  # Roles are cluster objects (not in pg_dump); recreate the ones the ACLs reference, no login, no password.
  foreach($role in 'workbench_runtime','anon','authenticated','service_role'){
    & "$bin\psql.exe" @tArgs --dbname postgres -q -c "DO `$`$BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='$role') THEN CREATE ROLE $role NOLOGIN; END IF; END`$`$" | Out-Null
  }
  $sw.Restart()
  & "$bin\pg_restore.exe" @tArgs --dbname $restoreDb --exit-on-error --single-transaction --no-owner $plain 2> "$plain.err"
  if($LASTEXITCODE){ throw "pg_restore failed: $(Get-Content "$plain.err" -Raw)" }
  $log.restore_seconds = [math]::Round($sw.Elapsed.TotalSeconds,1)
  $log.restore_db = $restoreDb

  # 3. Verify: identical rows per table (count + ordered md5), sequences, installation pin; then the app reads it.
  $env:WB_SRC = $owner.OriginalString; $env:WB_DST = ([UriBuilder]$t | ForEach-Object { $_.Path = "/$restoreDb"; $_.Uri.AbsoluteUri })
  $env:NODE_EXTRA_CA_CERTS = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
  $js = @'
import pg from 'pg';import {connectionOptions} from './server/postgres.mjs';
const open=async u=>{const c=new pg.Client(u.includes('127.0.0.1')?{connectionString:u}:connectionOptions(u));await c.connect();await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await c.query("SET LOCAL TimeZone='UTC'");await c.query('SET LOCAL extra_float_digits=3');return c;};
const src=await open(process.env.WB_SRC),dst=await open(process.env.WB_DST);
const tables=(await src.query("SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE nspname='workbench' AND relkind='r' ORDER BY 1")).rows.map(r=>r.relname);
const fp=async(c,t)=>(await c.query(`SELECT count(*)::int n, coalesce(md5(string_agg(x::text,'|' ORDER BY x::text)),'') h FROM workbench.${t} x`)).rows[0];
const out={tables:{},mismatches:[]};
for(const t of tables){const a=await fp(src,t),b=await fp(dst,t);out.tables[t]=a.n;if(a.n!==b.n||a.h!==b.h)out.mismatches.push(t);}
const seq=async c=>(await c.query("SELECT sequencename s, last_value v FROM pg_sequences WHERE schemaname='workbench' ORDER BY 1")).rows.map(r=>r.s+'='+r.v).join(',');
out.sequencesMatch=(await seq(src))===(await seq(dst));
const objs=async c=>(await c.query("SELECT count(*)::int n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE nspname='workbench'")).rows[0].n;
out.objectsMatch=(await objs(src))===(await objs(dst));
const grants=async c=>(await c.query("SELECT string_agg(table_name||':'||privilege_type,',' ORDER BY table_name,privilege_type) g FROM information_schema.role_table_grants WHERE table_schema='workbench' AND grantee='workbench_runtime'")).rows[0].g;
{const g1=await grants(src),g2=await grants(dst);out.runtimeGrantsMatch=g1===g2;if(g1!==g2)out.grants={src:g1,dst:g2};}
out.installationMatch=JSON.stringify((await src.query('SELECT * FROM workbench.installation')).rows)===JSON.stringify((await dst.query('SELECT * FROM workbench.installation')).rows);
await src.end();await dst.end();console.log(JSON.stringify(out));
'@
  $mjs = Join-Path $root ".br-$PID.mjs"; Set-Content $mjs $js -Encoding UTF8
  $ErrorActionPreference = 'Continue'; Push-Location $root
  try { $v = node $mjs 2>&1 | Out-String } finally { Pop-Location; Remove-Item $mjs -ErrorAction SilentlyContinue; $ErrorActionPreference = 'Stop' }
  $log.verify = ($v.Trim() | ConvertFrom-Json)
} finally {
  Remove-Item $plain,"$plain.err" -ErrorAction SilentlyContinue
  Remove-Item Env:PGPASSWORD,Env:PGSSLMODE,Env:PGSSLROOTCERT,Env:WB_SRC,Env:WB_DST,Env:NODE_EXTRA_CA_CERTS -ErrorAction SilentlyContinue
}
$text = $log | ConvertTo-Json -Depth 5
$text | Set-Content (Join-Path $PSScriptRoot "reports\10-backup-restore-$Env.txt") -Encoding UTF8
Write-Output $text
