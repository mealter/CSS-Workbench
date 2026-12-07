# Objective 11 (partial): privilege, exposure and integrity checks on hosted staging. Booleans only.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$root = Split-Path -Parent $PSScriptRoot
$r = Join-Path $env:LOCALAPPDATA 'WorkbenchRehearsal-a5859462c5'
function Open-SecureBlob($f){ $ss = ConvertTo-SecureString (([IO.File]::ReadAllText($f)).Trim()); [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)) }
$owner = Open-SecureBlob "$env:LOCALAPPDATA\css-workbench-staging-pg.dpapi"
$u = [Uri]$owner; $ref = $u.UserInfo.Split(':')[0].Split('.')[1]
$env:WB_OWNER = $owner
$env:WB_APP = "postgresql://workbench_app.${ref}:$(Open-SecureBlob "$r\postgres-runtime.dpapi")@$($u.Host):6543/postgres"
$env:NODE_EXTRA_CA_CERTS = "$env:LOCALAPPDATA\css-workbench-supabase-ca.crt"
$js = @'
import pg from 'pg';import {connectionOptions} from '../server/postgres.mjs';
const out={};
const app=new pg.Client(connectionOptions(process.env.WB_APP));await app.connect();
async function denied(sql){try{await app.query('BEGIN');await app.query(sql);await app.query('ROLLBACK');return false}catch(e){await app.query('ROLLBACK').catch(()=>{});return e.code==='42501'}}
out.app_cannot_read_source_archive=await denied('SELECT 1 FROM workbench.source_archive LIMIT 1');
out.app_cannot_update_installation=await denied('UPDATE workbench.installation SET ready=ready');
out.app_cannot_create_in_public=await denied('CREATE TABLE public.wb_probe(x int)');
out.app_cannot_create_in_workbench=await denied('CREATE TABLE workbench.wb_probe(x int)');
out.app_cannot_drop_students=await denied('DROP TABLE workbench.students');
out.app_cannot_truncate_attempts=await denied('TRUNCATE workbench.attempts');
const [who]=(await app.query("SELECT current_user u, rolsuper s, rolcreaterole cr, rolbypassrls b FROM pg_roles WHERE rolname=current_user")).rows;
out.app_role=who.u;out.app_not_super=!who.s;out.app_no_createrole=!who.cr;out.app_no_bypassrls=!who.b;
await app.end();
const o=new pg.Client(connectionOptions(process.env.WB_OWNER));await o.connect();
const q=async s=>(await o.query(s)).rows;
const [p]=await q("SELECT has_schema_privilege('anon','workbench','USAGE') anon_usage, has_schema_privilege('authenticated','workbench','USAGE') auth_usage");
out.anon_no_schema_usage=!p.anon_usage;out.authenticated_no_schema_usage=!p.auth_usage;
const exposed=(await q("SELECT setting FROM pg_settings WHERE name='pgrst.db_schemas'")).map(r=>r.setting);
const [inst]=await q("SELECT ready, length(marker) ml FROM workbench.installation");out.installation_ready=inst.ready;
const [dup]=await q("SELECT (SELECT count(*) FROM (SELECT lower(login) FROM workbench.students GROUP BY 1 HAVING count(*)>1) d)::int dup_usernames");
out.duplicate_usernames=dup.dup_usernames;
const [orph]=await q("SELECT (SELECT count(*) FROM workbench.progress p WHERE NOT EXISTS(SELECT 1 FROM workbench.students s WHERE s.id=p.student))::int orphan_progress,(SELECT count(*) FROM workbench.attempts a WHERE NOT EXISTS(SELECT 1 FROM workbench.students s WHERE s.id=a.student))::int orphan_attempts");
Object.assign(out,orph);
await o.end();console.log(JSON.stringify(out,null,1));
'@
$mjs = Join-Path $root "ops\.sec-$PID.mjs"; Set-Content $mjs $js -Encoding UTF8
$ErrorActionPreference = 'Continue'
Push-Location $root
try { $res = node $mjs 2>&1 | Out-String } finally { Pop-Location; Remove-Item $mjs -ErrorAction SilentlyContinue; Remove-Item Env:WB_OWNER,Env:WB_APP,Env:NODE_EXTRA_CA_CERTS -ErrorAction SilentlyContinue }
# HTTP surface
$o = 'https://css-workbench-staging-a5859462c5.netlify.app'
$h = (Invoke-WebRequest "$o/admin.html" -UseBasicParsing).Headers
$http = [ordered]@{
  admin_no_store = ($h['Cache-Control'] -match 'no-store'); admin_csp_default_self = ($h['Content-Security-Policy'] -match "default-src 'self'")
  frame_deny = ($h['X-Frame-Options'] -eq 'DENY'); nosniff = ($h['X-Content-Type-Options'] -eq 'nosniff')
}
try { Invoke-WebRequest "$o/api/workbench" -Method Post -ContentType 'application/json' -Headers @{Origin='https://evil.example'} -Body '{"action":"stagingInfo"}' -UseBasicParsing | Out-Null; $http.foreign_origin_rejected = $false } catch { $http.foreign_origin_rejected = ([int]$_.Exception.Response.StatusCode -eq 403) }
$leak = Get-ChildItem "$root\public" -Recurse -File -Include *.js,*.html,*.css | Select-String -Pattern 'postgres(ql)?://|pooler\.supabase|WORKBENCH_DATABASE|scrypt\$32768\$8\$3\$[0-9a-f]{32}|BEGIN CERTIFICATE' -List
$http.public_bundle_secret_patterns = @($leak).Count
$text = "generated: $(Get-Date -Format o)`n$res`nhttp: $($http | ConvertTo-Json -Compress)"
$text | Set-Content (Join-Path $PSScriptRoot 'reports\08-security.txt') -Encoding UTF8
Write-Output $text
