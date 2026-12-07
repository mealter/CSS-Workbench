# Objective 7/8: one hosted load wave with DB metrics before/after. Usage: -Size 1|5|10|20|30|50
param([Parameter(Mandatory)][ValidateSet('1','5','10','20','30','50')][string]$Size)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
$metricsJs = @'
import pg from 'pg';import {connectionOptions} from '../server/postgres.mjs';
const c=new pg.Client(connectionOptions(process.env.WORKBENCH_MIGRATION_URL));await c.connect();
const q=async s=>(await c.query(s)).rows;
const [db]=await q("SELECT pg_database_size(current_database())::bigint AS bytes, (SELECT setting::int FROM pg_settings WHERE name='max_connections') AS max_conn");
const conns=await q("SELECT usename, count(*)::int n, sum((state='active')::int)::int active FROM pg_stat_activity WHERE datname=current_database() GROUP BY 1 ORDER BY 1");
const [st]=await q("SELECT xact_commit::bigint, xact_rollback::bigint, deadlocks::bigint, conflicts::bigint FROM pg_stat_database WHERE datname=current_database()");
const [rows]=await q("SELECT (SELECT count(*) FROM workbench.students)::int students,(SELECT count(*) FROM workbench.progress)::int progress,(SELECT count(*) FROM workbench.attempts)::int attempts");
const locks=await q("SELECT count(*)::int waiting FROM pg_locks WHERE NOT granted");
console.log(JSON.stringify({dbBytes:Number(db.bytes),maxConn:db.max_conn,conns,stats:st,rows,lockWaitingNow:locks[0].waiting}));await c.end();
'@
$mjs = Join-Path $root "ops\.metrics-$PID.mjs"; Set-Content $mjs $metricsJs -Encoding UTF8
$env:WORKBENCH_MIGRATION_URL = Open-SecureBlob "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi"
$env:NODE_EXTRA_CA_CERTS = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
$env:STAGING_ORIGIN = 'https://css-workbench-staging-a5859462c5.netlify.app'
$env:WORKBENCH_STAGING_ID = (Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID
$ErrorActionPreference = 'Continue'
Push-Location $root
try {
  $before = node $mjs 2>&1 | Out-String
  $t0 = Get-Date
  $wave = node tests/postgres-waves.mjs $Size 2>&1 | Out-String
  $waveCode = $LASTEXITCODE
  $t1 = Get-Date
  $after = node $mjs 2>&1 | Out-String
} finally {
  Pop-Location; Remove-Item $mjs -ErrorAction SilentlyContinue
  Remove-Item Env:WORKBENCH_MIGRATION_URL,Env:NODE_EXTRA_CA_CERTS -ErrorAction SilentlyContinue
}
# Keep only the JSON report line from the wave output (assertion traces may include payloads).
$waveLine = ($wave -split "`n" | Where-Object { $_ -match '^\{"environment"' } | Select-Object -First 1)
if(-not $waveLine){ $waveLine = "no report line; exit=$waveCode" }
$text = "generated: $(Get-Date -Format o)`nsize: $Size`nwindow: $($t0.ToString('o')) .. $($t1.ToString('o'))`nexit: $waveCode`nwave: $waveLine`nbefore: $($before.Trim())`nafter: $($after.Trim())"
$text | Set-Content (Join-Path $PSScriptRoot "reports\06-wave-$Size.txt") -Encoding UTF8
Write-Output $text
exit $waveCode
