# Objective 10: rollback rehearsal on the ISOLATED staging site using Netlify "restore deploy".
# normal(write rev+1) -> restore recovery (verify, write rev+1) -> restore normal (verify). Booleans only.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
$recoveryId = '6b1637026e8c12249c7f5056'; $normalId = '6b16372913dfff61833ab032'
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
$site = Get-Content "$r\staging-site.json" -Raw | ConvertFrom-Json
$nc = Get-Content "$env:APPDATA\netlify\Config\config.json" -Raw | ConvertFrom-Json
$head = @{Authorization = "Bearer " + $nc.users.($nc.userId).auth.token}
$base = 'https://api.netlify.com/api/v1'
$live = Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head
if($live.name -ne 'css-workbench-staging-a5859462c5' -or $live.account_id -ne $site.account_id){ throw 'Site pin mismatch' }
$log = New-Object System.Collections.Generic.List[string]; function W($s){ $log.Add([string]$s); Write-Output $s }
function Restore-Deploy($id){
  $null = Invoke-RestMethod "$base/sites/$($site.site_id)/deploys/$id/restore" -Headers $head -Method Post
  for($i=0;$i -lt 30;$i++){ $s = Invoke-RestMethod "$base/sites/$($site.site_id)" -Headers $head; if($s.published_deploy.id -eq $id){ return $true }; Start-Sleep 2 }
  throw "Restore of $id not published"
}
$payload = @{ synthetic = (Open-RawBlob "$r\synthetic.dpapi" | ConvertFrom-Json); marker = (Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID }
$js = @'
let raw='';for await(const c of process.stdin)raw+=c;
raw=raw.replace(/^﻿/,'').trim();
let parsed;try{parsed=JSON.parse(raw)}catch{console.log(JSON.stringify({stdinParse:false,len:raw.length,first:raw.charCodeAt(0)}));process.exit(1)}
const {synthetic:s,marker,phase,tag}=parsed;
const origin='https://css-workbench-staging-a5859462c5.netlify.app';
async function api(action,data={},cookie=''){
  const r=await fetch(origin+'/api/workbench',{method:'POST',redirect:'error',headers:{origin,'content-type':'application/json','x-workbench-staging':marker,cookie},body:JSON.stringify({action,...data})});
  let body=null;try{body=await r.json()}catch{}
  return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
const out={phase};
const info=await api('stagingInfo');out.postgres=info.body?.storage==='postgres'&&info.body?.staging===marker;
const login=await api('login',{username:s.username,password:s.password});out.login=login.status;
const expectedUser=login.body?.username??s.username;
const p=await api('getProgress',{expectedUser},login.cookie);out.revBefore=p.body?.revision;
const key='borders/border-style';const code=p.body?.state?.code?.[key]??'';
out.priorRollbackMarkers=(code.match(/rollback-rehearsal:/g)||[]).length;
const state=structuredClone(p.body.state);state.code={...state.code,[key]:code+'\n/* rollback-rehearsal:'+tag+' */'};
const save=await api('saveProgress',{expectedUser,revision:p.body.revision,state},login.cookie);out.save=save.status;
const back=await api('getProgress',{expectedUser},login.cookie);out.revAfter=back.body?.revision;
out.writeReadback=back.body?.state?.code?.[key]===state.code[key];
const w=await api('weeklyLatest',{expectedUser,testId:'week-1'},login.cookie);out.attemptIdPreserved=w.body?.result?.attemptId===s.attemptId;
console.log(JSON.stringify(out));
'@
$tmp = Join-Path $env:TEMP "wb-rb-$PID.mjs"; Set-Content $tmp $js -Encoding UTF8
function Invoke-Phase($phase){ $payload.phase=$phase; $payload.tag="$phase-$(Get-Date -Format HHmmss)"; ($payload | ConvertTo-Json -Compress) | node $tmp 2>&1 | Out-String }
$ErrorActionPreference = 'Continue'
try {
  W "published before: $($live.published_deploy.id)"
  W ("normal:   " + (Invoke-Phase 'normal').Trim())
  $null = Restore-Deploy $recoveryId; W "restored recovery $recoveryId"
  W ("recovery: " + (Invoke-Phase 'recovery').Trim())
  $null = Restore-Deploy $normalId; W "restored normal $normalId"
  W ("normal2:  " + (Invoke-Phase 'normal2').Trim())
} finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
"generated: $(Get-Date -Format o)`n" + ($log -join "`n") | Set-Content (Join-Path $PSScriptRoot 'reports\07-rollback.txt') -Encoding UTF8
