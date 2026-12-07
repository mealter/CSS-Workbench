# Objective 2: hosted administrator dashboard on STAGING (tests/postgres-dashboard.mjs).
# The original staging bootstrap password is unknown, so on first run this rotates the STAGING teacher
# credential exactly like the dashboard's own rotation (teacher.verifier + version bump, session cleared).
# Previous teacher row -> teacher-before-rotation.dpapi; new password -> staging-teacher.dpapi (DPAPI, CurrentUser).
# Never touches production. Prints booleans only.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
function Save-RawBlob($f,$s){ [IO.File]::WriteAllBytes($f,[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($s),$null,'CurrentUser')) }
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
$staging = Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json
$env:WB_OWNER = Open-SecureBlob "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi"
$env:NODE_EXTRA_CA_CERTS = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
$env:WB_MARKER = $staging.WORKBENCH_STAGING_ID
$teacherFile = "$r\staging-teacher.dpapi"
$log = @()
$ErrorActionPreference = 'Continue'
Push-Location $root
try {
  if(-not (Test-Path $teacherFile)){
    $js = @'
import pg from 'pg';import {randomBytes,scryptSync} from 'node:crypto';import {connectionOptions} from './server/postgres.mjs';
const c=new pg.Client(connectionOptions(process.env.WB_OWNER));await c.connect();
const [inst]=(await c.query('SELECT marker FROM workbench.installation')).rows;
if(inst.marker!==process.env.WB_MARKER)throw Error('marker mismatch: not the staging database');
const password='Stg-'+randomBytes(18).toString('base64url')+'7';
const salt=randomBytes(16).toString('hex');
const verifier=['scrypt',32768,8,3,salt,scryptSync(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
await c.query('BEGIN');
const [before]=(await c.query('SELECT verifier,version,named FROM workbench.teacher WHERE singleton FOR UPDATE')).rows;
await c.query('UPDATE workbench.teacher SET verifier=$1,version=$2,session_tag=NULL,expires=NULL',[verifier,String(Number(before.version)+1)]);
await c.query('COMMIT');await c.end();
console.log(JSON.stringify({before,password}));
'@
    $mjs = Join-Path $root ".rot-$PID.mjs"; Set-Content $mjs $js -Encoding UTF8
    try { $res = (node $mjs) | Out-String } finally { Remove-Item $mjs -ErrorAction SilentlyContinue }
    $o = $res.Trim() | ConvertFrom-Json
    if(-not $o.password){ throw 'rotation failed' }
    Save-RawBlob "$r\teacher-before-rotation.dpapi" ($o.before | ConvertTo-Json -Compress)
    Save-RawBlob $teacherFile (@{name=$staging.ADMIN_USERNAME; password=$o.password} | ConvertTo-Json -Compress)
    $log += "rotated staging teacher credential (previous version $($o.before.version), had_verifier=$([bool]$o.before.verifier)); saved staging-teacher.dpapi"
  }
  $t = Open-RawBlob $teacherFile | ConvertFrom-Json
  $env:STAGING_TEACHER_NAME = $t.name; $env:STAGING_TEACHER_PASSWORD = $t.password
  $env:STAGING_ORIGIN = 'https://css-workbench-staging-a5859462c5.netlify.app'
  $env:WORKBENCH_STAGING_ID = $staging.WORKBENCH_STAGING_ID
  $env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
  $env:NODE_PATH = "$env:LOCALAPPDATA\WorkbenchTools\test-tools\node_modules"
  Remove-Item Env:WB_OWNER -ErrorAction SilentlyContinue
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $res = node tests/postgres-dashboard.mjs 2>&1 | Out-String
  $log += "exit=$LASTEXITCODE seconds=$([int]$sw.Elapsed.TotalSeconds)"
  # Never echo anything that could contain the password.
  $log += ($res -replace [regex]::Escape($t.password),'<redacted>')
} finally {
  Pop-Location
  Remove-Item Env:WB_OWNER,Env:WB_MARKER,Env:NODE_EXTRA_CA_CERTS,Env:STAGING_TEACHER_NAME,Env:STAGING_TEACHER_PASSWORD -ErrorAction SilentlyContinue
}
$text = "generated: $(Get-Date -Format o)`n" + ($log -join "`n")
$text | Set-Content (Join-Path $PSScriptRoot 'reports\09-dashboard.txt') -Encoding UTF8
Write-Output $text
