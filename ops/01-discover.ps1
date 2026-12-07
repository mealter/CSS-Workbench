# CSS Workbench - read-only discovery. Decrypts NOTHING and prints no file contents.
# Run from PowerShell:  powershell -ExecutionPolicy Bypass -File "D:\Downloads\CSS PLATFORM\ops\01-discover.ps1"
$ErrorActionPreference = 'Continue'
$root   = Split-Path -Parent $PSScriptRoot
$report = Join-Path $PSScriptRoot 'reports\01-discover.txt'
$out = New-Object System.Collections.Generic.List[string]
function W($s){ $out.Add([string]$s) }
W "generated: $(Get-Date -Format o)"
W "user: $env:USERNAME  host: $env:COMPUTERNAME  ps: $($PSVersionTable.PSVersion)"
W ''
W '== tools =='
foreach($t in 'node','npm','npx','git','netlify','psql','pg_dump','pg_restore','clasp','supabase'){
  $c = Get-Command $t -ErrorAction SilentlyContinue
  if($c){ $v = try { (& $t --version 2>&1 | Select-Object -First 1) } catch { '?' }; W "$t : $($c.Source) : $v" } else { W "$t : MISSING" }
}
Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue | ForEach-Object { W "PostgreSQL install: $($_.FullName)" }
W ''
W '== netlify link (no secrets) =='
$state = Join-Path $root '.netlify\state.json'
W "project .netlify\state.json exists: $(Test-Path $state)"
$nc = Join-Path $env:APPDATA 'netlify\Config\config.json'
W "netlify CLI config exists (logged in?): $(Test-Path $nc)"
W ''
W '== DPAPI-protected candidates (path, size, modified only) =='
$sigs = @('AQAAANCMnd8BFdERjHoAwE','01000000d08c9ddf0115d1118c7a00c04fc297eb','<SS>')
$places = @($env:USERPROFILE, 'D:\Downloads') | Where-Object { $_ -and (Test-Path $_) }
$skip = '\\(node_modules|\.git|AppData\\Local\\(Microsoft|Google|Packages|Temp)|AppData\\Roaming\\(Microsoft|Code)|\.vscode|\.cache)\\'
$since = (Get-Date).AddDays(-14)
foreach($p in $places){
  Get-ChildItem -LiteralPath $p -Recurse -File -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.Length -gt 0 -and $_.Length -lt 262144 -and $_.LastWriteTime -gt $since -and $_.FullName -notmatch $skip } |
    ForEach-Object {
      $f = $_
      try { $txt = [IO.File]::ReadAllText($f.FullName) } catch { return }
      foreach($s in $sigs){ if($txt.Contains($s)){ W ("{0} | {1} B | {2:yyyy-MM-dd HH:mm}" -f $f.FullName,$f.Length,$f.LastWriteTime); break } }
    }
}
W ''
W '== files named like staging/workbench/snapshot outside the project (last 14 days) =='
foreach($p in $places){
  Get-ChildItem -LiteralPath $p -Recurse -File -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -gt $since -and $_.Name -match '(?i)workbench|staging|snapshot|supabase|a5859462c5|snophsnaj' -and $_.FullName -notmatch $skip -and $_.FullName -notlike "$root*" } |
    ForEach-Object { W ("{0} | {1} B | {2:yyyy-MM-dd HH:mm}" -f $_.FullName,$_.Length,$_.LastWriteTime) }
}
$out | Set-Content -LiteralPath $report -Encoding UTF8
Write-Host "Done. Report written to $report (contains no secrets)."
