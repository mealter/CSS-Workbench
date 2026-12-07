# Objective 3: the MIGRATED synthetic student logs in on hosted staging with its original credentials.
# Prints booleans/counts only. Usage: powershell -ExecutionPolicy Bypass -File ops\05-migrated-login.ps1 [-Tag recovery]
param([string]$Tag = 'run')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
function Open-RawBlob($f){ [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($f),$null,'CurrentUser')) }
$payload = @{ synthetic = (Open-RawBlob "$r\synthetic.dpapi" | ConvertFrom-Json); marker = (Open-RawBlob "$r\staging.dpapi" | ConvertFrom-Json).WORKBENCH_STAGING_ID } | ConvertTo-Json -Compress
$js = @'
let raw='';for await(const c of process.stdin)raw+=c;
raw=raw.replace(/^﻿/,'').trim();
let parsed;try{parsed=JSON.parse(raw)}catch{console.log(JSON.stringify({stdinParse:false,len:raw.length,first:raw.charCodeAt(0)}));process.exit(1)}
const {synthetic:s,marker}=parsed;
const origin='https://css-workbench-staging-a5859462c5.netlify.app';
async function api(action,data={},cookie=''){
  const t=performance.now();
  const r=await fetch(origin+'/api/workbench',{method:'POST',redirect:'error',headers:{origin,'content-type':'application/json','x-workbench-staging':marker,cookie},body:JSON.stringify({action,...data})});
  let body=null;try{body=await r.json()}catch{}
  return {status:r.status,body,cookie:r.headers.get('set-cookie')?.split(';')[0],ms:Math.round(performance.now()-t)};
}
const out={};
const info=await api('stagingInfo');out.stagingInfo=info.status===200&&info.body.staging===marker&&info.body.storage==='postgres';
const wrong=await api('login',{username:s.username,password:s.password+'x'});out.wrongPasswordRejected=wrong.status>=400;out.wrongPasswordStatus=wrong.status;
const login=await api('login',{username:s.username,password:s.password});
out.loginStatus=login.status;out.loginMs=login.ms;out.cookieIssued=!!login.cookie;
const expectedUser=login.body?.username??s.username;
out.forcedChange=!!(login.body?.mustChange||login.body?.forceChange||login.body?.temporary);
if(login.cookie){
  const p=await api('getProgress',{expectedUser},login.cookie);
  out.progressStatus=p.status;out.revision=p.body?.revision;out.codeKeys=Object.keys(p.body?.state?.code||{}).length;
  const w=await api('weeklyLatest',{expectedUser,testId:'week-1'},login.cookie);
  out.weeklyStatus=w.status;out.attemptIdPreserved=w.body?.result?.attemptId===s.attemptId;
}
console.log(JSON.stringify(out));
'@
$tmp = Join-Path $env:TEMP "wb-login-$PID.mjs"; Set-Content $tmp $js -Encoding UTF8
$ErrorActionPreference = 'Continue'
try { $res = $payload | node $tmp 2>&1 | Out-String } finally { Remove-Item $tmp -ErrorAction SilentlyContinue; Remove-Variable payload }
"generated: $(Get-Date -Format o)`ntag: $Tag`n$res" | Set-Content (Join-Path $PSScriptRoot "reports\05-migrated-login-$Tag.txt") -Encoding UTF8
Write-Output $res.Trim()
