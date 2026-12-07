// Phase B of the production-migration fidelity test (synthetic data only, disposable 127.0.0.1 cluster).
// Prepares an empty target exactly like the production runbook, runs the real importer CLI
// (apply/verify/activate, marker "production", no staging ID), then logs every student into the
// protocol-2 gateway with the ORIGINAL password and compares progress, weekly attempts and ranking
// with what the live Google-backed release returned before the export.
// Usage: node ops/fidelity/postgres-target.mjs <phaseA outDir> <ownerUrl on 127.0.0.1>
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomBytes,scryptSync} from 'node:crypto';
import pg from 'pg';

const [dir,ownerUrl]=process.argv.slice(2);
const root=path.resolve(import.meta.dirname,'..','..');
// Hosted mode (FIDELITY_RUNTIME_URL set): the snapshot was already imported into the hosted target by
// ops/12-cutover.ps1 -Stage import; only the gateway checks run, against that database.
const hosted=!!process.env.FIDELITY_RUNTIME_URL;
const url=hosted?null:new URL(ownerUrl);if(!hosted)assert.equal(url.hostname,'127.0.0.1');
const snapshotFile=path.join(dir,'snapshot.json');
const expected=JSON.parse(fs.readFileSync(path.join(dir,'expected.json'),'utf8'));
let owner,appRole,appPass;const out={};
if(!hosted){
const dbName='wb_fidelity_'+randomBytes(4).toString('hex');
const admin=new pg.Client({connectionString:url.href});await admin.connect();
await admin.query('CREATE DATABASE '+dbName);
if(!(await admin.query("SELECT 1 FROM pg_roles WHERE rolname='workbench_runtime'")).rowCount)await admin.query('CREATE ROLE workbench_runtime NOLOGIN');
await admin.end();
url.pathname='/'+dbName;
owner=new pg.Client({connectionString:url.href});await owner.connect();
// Runbook "isolated setup" step 3, with the production marker.
await owner.query(fs.readFileSync(path.join(root,'db','001-workbench.sql'),'utf8').replace(/^CREATE ROLE workbench_runtime[^;]*;/m,''));
await owner.query("INSERT INTO workbench.installation(singleton,marker) VALUES(true,'production')");
appRole='wb_app_'+randomBytes(4).toString('hex');appPass=randomBytes(24).toString('hex');
await owner.query(`CREATE ROLE ${appRole} LOGIN PASSWORD '${appPass}' IN ROLE workbench_runtime`);

const cli=mode=>JSON.parse(execFileSync(process.execPath,[path.join(root,'migration','import.mjs'),mode,snapshotFile],
  {cwd:root,env:{...process.env,WORKBENCH_MIGRATION_URL:url.href,WORKBENCH_TARGET_MARKER:'production',WORKBENCH_SOURCE_ID:expected.sheetId},encoding:'utf8'}));
const applied=cli('apply');
out.reapplyIdempotent=JSON.stringify(cli('apply'))===JSON.stringify(applied);
cli('verify');cli('activate');
out.tables=Object.fromEntries(Object.entries(applied.tables).map(([t,v])=>[t,v.sourceCount===v.destinationCount&&v.sourceChecksum===v.destinationChecksum?v.sourceCount:'MISMATCH']));
out.ready=(await owner.query('SELECT ready FROM workbench.installation')).rows[0].ready;
}

// Production gateway configuration after cutover (runbook: same SESSION_SECRET, GAS_SECRET -> PROOF_SECRET).
let runtime;if(hosted)runtime=new URL(process.env.FIDELITY_RUNTIME_URL);else{runtime=new URL(url.href);runtime.username=appRole;runtime.password=appPass;}
const teacherPassword='Teacher-'+randomBytes(8).toString('hex'),salt=randomBytes(16).toString('hex');
Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,SITE_ORIGIN:'http://localhost',
  // Production keeps its (unreadable) GAS_SECRET/GAS_URL; no WORKBENCH_PROOF_SECRET is set. GAS_URL points nowhere
  // reachable to prove PostgreSQL mode never calls Google.
  SESSION_SECRET:expected.secrets.SESSION_SECRET,GAS_SECRET:expected.secrets.GAS_SECRET,GAS_URL:'https://script.invalid/exec',ADMIN_USERNAME:'teacher',
  ADMIN_PASSWORD_HASH:['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$')});
for(const k of ['WORKBENCH_PROOF_SECRET','WORKBENCH_STAGING_ID','WORKBENCH_RECOVERY_ONLY','WORKBENCH_MAINTENANCE'])delete process.env[k];
const {default:handler}=await import('../../netlify/functions/api.mjs');
const {closeDatabase}=await import('../../server/postgres.mjs');
const api=(data,cookie='')=>handler(new Request('http://localhost/api/workbench',{method:'POST',headers:{origin:'http://localhost','content-type':'application/json',cookie},body:JSON.stringify(data)}),{ip:'127.0.0.1'});
const body=async r=>{try{return await r.json();}catch{return null;}};
const strip=({syncedAt,...rest})=>rest;
out.students={};
let teacherCookie;
{const r=await api({action:'teacherLogin',username:'teacher',password:teacherPassword});out.teacherLogin=r.status;teacherCookie=r.headers.get('set-cookie')?.split(';')[0];}
for(const s of expected.students){
  const o=out.students[s.user]={};
  o.legacyCookie=(await api({action:'getProgress',expectedUser:s.user},s.legacyCookie)).status;
  o.wrongPassword=(await api({action:'login',username:s.user,password:s.password+'x'})).status;
  const login=await api({action:'login',username:s.user,password:s.password});o.login=login.status;
  const lb=await body(login);o.forcedChange=!!lb?.mustChangePassword;
  const cookie=login.headers.get('set-cookie')?.split(';')[0];
  const now=await body(await api({action:'getProgress',expectedUser:s.user},cookie));
  const was=s.legacy;
  o.state=JSON.stringify(now?.state)===JSON.stringify(was.state)||assert.deepEqual(now?.state,was.state)||true;
  o.revision=now?.revision===was.revision;
  o.cssPercent=now?.percentage===was.percentage;
  o.totalSteps=now?.totalSteps===was.totalSteps;
  o.lastUpdated=new Date(now?.lastUpdated).toISOString()===new Date(was.lastUpdated).toISOString();
  o.htmlPercent=now?.htmlPercentage===was.htmlPercentage&&now?.htmlTotal===was.htmlTotal&&now?.htmlMarks===was.htmlMarks;
  const latest=(await body(await api({action:'weeklyLatest',expectedUser:s.user,testId:'week-1'},cookie)))?.result??null;
  o.weekly=s.latest===null?latest===null:(latest?.attemptId===s.latest.attemptId&&latest.score===s.latest.score&&latest.attemptNumber===s.latest.attemptNumber&&latest.submittedAt===s.latest.submittedAt);
  const save=await api({action:'saveProgress',expectedUser:s.user,revision:now.revision,state:{...now.state,code:{...now.state.code,'borders/border-style':'/* after cutover */'}}},cookie);
  o.saveAfterCutover=save.status===200&&(await body(save)).revision===now.revision+1;
  if(!o.state||!o.revision)o.diff={keys:Object.keys(now||{}),was:Object.keys(was)};
}
const ranking=await body(await api({action:'getWeeklyLeaderboard',expectedUser:expected.students[0].user,testId:'week-1',mode:'best'},
  (await api({action:'login',username:expected.students[0].user,password:expected.students[0].password})).headers.get('set-cookie').split(';')[0]));
const pick=r=>r.participants.map(p=>[p.username,p.score,p.rank]);
out.leaderboard=JSON.stringify(pick(ranking))===JSON.stringify(pick(expected.ranking));
if(!out.leaderboard)out.leaderboardDetail={now:pick(ranking),was:pick(expected.ranking)};
const snap=await body(await api({action:'teacherList'},teacherCookie));
out.teacherSeesStudents=snap?.accounts?.length;
await closeDatabase();await owner?.end();
console.log(JSON.stringify(out,null,1));
