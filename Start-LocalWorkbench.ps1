<#
  Starts the local test copy of Web Workbench (classic and the new React interface) with one command:
    powershell -ExecutionPolicy Bypass -File "D:\Downloads\CSS PLATFORM\.claude\worktrees\frontend-modernization\Start-LocalWorkbench.ps1"
  1. starts the disposable local PostgreSQL cluster (or reuses it if it is already running);
  2. starts the app on http://localhost:4173 (or just opens the browser if it is already running);
  3. prints the addresses and the synthetic test accounts.
  Local only: the database is on 127.0.0.1 and is never the production database. Nothing is installed, built or deployed.
  Options: -Port 4173  -NoBrowser
#>
param([int]$Port = 4173, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'

$Root    = $PSScriptRoot
$PgBin   = Join-Path $env:LOCALAPPDATA 'WorkbenchTools\pgsql\bin'
$PgData  = 'D:\Downloads\wb-pg-v2-phase0'
$PgPort  = 55432
$PgLog   = Join-Path $PgData 'server.log'
$DbUrl   = "postgres://postgres@127.0.0.1:$PgPort/postgres"

function Fail($message) { Write-Host ''; Write-Host "ERROR: $message" -ForegroundColor Red; Write-Host ''; exit 1 }
function Step($message) { Write-Host "-> $message" -ForegroundColor Cyan }
function PortOpen($p) { try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $p); $c.Close(); $true } catch { $false } }

# --- Prerequisites (checked, never installed automatically) ---
Step 'Checking prerequisites'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'Node.js is not installed or not on PATH. Install Node.js 20, then run this again.' }
if (-not (Test-Path (Join-Path $PgBin 'pg_ctl.exe'))) { Fail "PostgreSQL tools not found in $PgBin." }
if (-not (Test-Path (Join-Path $PgData 'PG_VERSION'))) { Fail "The local test database folder $PgData is missing." }
foreach ($f in 'tests\v2-stack.mjs', 'ops\local-app.mjs', 'public\v2\index.html', 'netlify\functions\api.mjs') {
  if (-not (Test-Path (Join-Path $Root $f))) { Fail "Missing $f in $Root." }
}
Push-Location $Root
try {
  node -e "require.resolve('pg')" 2>$null
  if ($LASTEXITCODE -ne 0) { Fail "The Node package 'pg' cannot be found (expected in D:\Downloads\CSS PLATFORM\node_modules). Run 'npm install' in D:\Downloads\CSS PLATFORM." }
} finally { Pop-Location }

# --- App already running? ---
if (PortOpen $Port) {
  try { $r = Invoke-WebRequest "http://localhost:$Port/v2/" -UseBasicParsing -TimeoutSec 5 } catch { $r = $null }
  if ($r -and $r.StatusCode -eq 200) {
    Write-Host "Web Workbench is already running: http://localhost:$Port/v2/" -ForegroundColor Green
    Write-Host 'The test accounts are in local-test-accounts.json in this folder.'
    if (-not $NoBrowser) { Start-Process "http://localhost:$Port/v2/" }
    exit 0
  }
  Fail "Port $Port is used by another program. Close it, or run with -Port 4174."
}

# --- Database ---
Step 'Starting the local test database'
& (Join-Path $PgBin 'pg_isready.exe') -h 127.0.0.1 -p $PgPort -q
if ($LASTEXITCODE -eq 0) {
  Write-Host '   already running.'
} else {
  # Started as a separate hidden process: the server must not inherit this window's output, or this script would
  # wait on it forever. After a power cut the database first recovers, which can take a minute.
  Start-Process -FilePath (Join-Path $PgBin 'pg_ctl.exe') -WindowStyle Hidden `
    -ArgumentList @('-D', "`"$PgData`"", '-o', "`"-p $PgPort -h 127.0.0.1`"", '-l', "`"$PgLog`"", 'start')
  $ready = $false
  for ($i = 0; $i -lt 90 -and -not $ready; $i++) {
    Start-Sleep -Seconds 2
    & (Join-Path $PgBin 'pg_isready.exe') -h 127.0.0.1 -p $PgPort -q
    $ready = ($LASTEXITCODE -eq 0)
    if (-not $ready -and $i -eq 5) { Write-Host '   still starting (recovering after an unexpected shutdown can take a minute)...' }
  }
  if (-not $ready) {
    Write-Host 'Last lines of the database log:' -ForegroundColor Yellow
    if (Test-Path $PgLog) { Get-Content $PgLog -Tail 15 }
    Fail "The local database did not start. If another PostgreSQL uses port $PgPort, stop it first."
  }
  Write-Host '   started.'
}

# --- App (runs in this window; Ctrl+C stops it) ---
Step "Starting Web Workbench on http://localhost:$Port"
$env:WORKBENCH_LOCAL_TEST_URL = $DbUrl
$env:PORT = "$Port"
$env:WB_NO_BROWSER = if ($NoBrowser) { '1' } else { '0' }
Push-Location $Root
try {
  node ops\local-app.mjs
  if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne $null) { Fail "The app stopped with exit code $LASTEXITCODE (see the messages above)." }
} finally { Pop-Location }
# The database keeps running (it is tiny). To stop it:  & "$PgBin\pg_ctl.exe" -D "$PgData" stop
