// Authenticated end-to-end check of the LIVE site with the owner's canary student account.
// A deploy counts as working only after this passes: static pages and unauthenticated 401s prove nothing
// (the 2026-12-07 outage answered both while every authenticated call returned 503).
//
// Run by the owner in their own terminal; the password is typed hidden and never stored or printed.
//   node ops/canary/check.mjs <canary-username> [--register] [--url https://css-mashqlar.netlify.app]
//
// Checks: published deploy (production context, locked, unchanged during the run) → [register] → wrong password 401
// → login (session 1) → read progress → save a marker (revision +1) → independent login (session 2) reads the marker
// back from storage → stale-revision save from session 1 is refused (409) → session 2 restores the original lesson
// code → logout both. Writes ops/reports/13-canary-<host>.json (no password, no cookies).
import fs from 'node:fs';
import path from 'node:path';
const args=process.argv.slice(2);
const user=(args.find(a=>!a.startsWith('--')&&args[args.indexOf(a)-1]!=='--url')||'').normalize('NFKC').trim().toLowerCase();
const site=new URL(args.includes('--url')?args[args.indexOf('--url')+1]:'https://css-mashqlar.netlify.app').origin;
const register=args.includes('--register');
if(!user){console.error('usage: node ops/canary/check.mjs <canary-username> [--register] [--url <origin>]');process.exit(2);}
const SITES={'https://css-mashqlar.netlify.app':'b28a458d-a253-497e-baf5-ec3c0e919fab'};
const KEY='borders/border-style';

function ask(q){
  return new Promise(resolve=>{
    const i=process.stdin;process.stdout.write(q);
    if(!i.isTTY){console.error('\nrun this in an interactive terminal');process.exit(2);}
    i.setRawMode(true);i.resume();let s='';
    const on=buf=>{for(const c of buf.toString('utf8')){
      if(c==='\r'||c==='\n'){i.setRawMode(false);i.pause();i.off('data',on);process.stdout.write('\n');return resolve(s);}
      if(c==='\u0003'){process.stdout.write('\n');process.exit(130);}
      if(c==='\u007f'||c==='\b'){s=s.slice(0,-1);continue;}
      s+=c;
    }};
    i.on('data',on);
  });
}
async function netlifyDeploy(){
  const id=SITES[site];if(!id)return null;
  try{
    const cfg=JSON.parse(fs.readFileSync(path.join(process.env.APPDATA,'netlify','Config','config.json'),'utf8'));
    const token=cfg.users[cfg.userId].auth.token;
    const s=await (await fetch('https://api.netlify.com/api/v1/sites/'+id,{headers:{Authorization:'Bearer '+token}})).json();
    const d=s.published_deploy;return {id:d.id,context:d.context,locked:d.locked,commit:d.commit_ref};
  }catch{return null;}
}
class Session{
  cookies=new Map();
  async call(action,data={}){
    const r=await fetch(site+'/api/workbench',{method:'POST',headers:{'content-type':'application/json',origin:site,
      cookie:[...this.cookies].map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(45000)});
    for(const c of r.headers.getSetCookie()){const [kv]=c.split(';');const i=kv.indexOf('=');this.cookies.set(kv.slice(0,i),kv.slice(i+1));}
    let body=null;try{body=await r.json();}catch{}
    return {status:r.status,body};
  }
}
const report={site,user,startedAt:new Date().toISOString(),checks:[]};
let failed=false;
function record(name,ok,detail=''){report.checks.push({name,ok,detail});console.log((ok?'PASS ':'FAIL ')+name+(detail?' — '+detail:''));if(!ok)failed=true;return ok;}
function must(name,ok,detail){if(!record(name,ok,detail))throw Error('stop');}

// CANARY_TEST_PASSWORD exists only for the loopback self-test of this script; it is ignored for any other site.
const local=/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(site)&&process.env.CANARY_TEST_PASSWORD;
const password=local||await ask('Canary password for '+user+' (hidden): ');
if(register&&!local&&(await ask('Repeat password (hidden): '))!==password){console.error('passwords differ');process.exit(2);}
try{
  const before=await netlifyDeploy();report.deploy=before;
  if(SITES[site])must('published deploy is a locked production-context build',!!before&&before.context==='production'&&before.locked===true,
    before?before.id+' context='+before.context+' locked='+before.locked+' commit='+before.commit:'Netlify API unavailable');
  const s1=new Session(),s2=new Session();const t=Date.now();
  if(register){
    const r=await s1.call('register',{username:user,password,confirmation:password});
    must('register',r.status===200&&r.body?.user===user,'HTTP '+r.status+(r.body?.message?' '+r.body.message:''));
    await s1.call('logout');s1.cookies.clear();
  }
  const bad=await new Session().call('login',{username:user,password:password+'#wrong'});
  must('wrong password refused',bad.status===401,'HTTP '+bad.status+(bad.body?.message?' '+bad.body.message:''));
  const l1=await s1.call('login',{username:user,password});
  must('login (session 1)',l1.status===200&&l1.body?.user===user&&s1.cookies.size>0,'HTTP '+l1.status+(l1.body?.message?' '+l1.body.message:'')+' '+(Date.now()-t)+' ms');
  if(l1.body?.mustChangePassword)must('canary has no pending forced password change',false,'log in on the website once and change it');
  const g1=await s1.call('getProgress',{expectedUser:user});
  must('authenticated read (session 1)',g1.status===200&&typeof g1.body?.revision==='number'&&!!g1.body?.state?.code,'HTTP '+g1.status+' revision='+g1.body?.revision);
  const r0=g1.body.revision,original=g1.body.state.code[KEY],marker='/* canary '+new Date().toISOString()+' */';
  const w1=await s1.call('saveProgress',{expectedUser:user,revision:r0,state:{...g1.body.state,code:{...g1.body.state.code,[KEY]:marker}}});
  must('authenticated write (session 1)',w1.status===200&&w1.body?.revision===r0+1,'HTTP '+w1.status+' revision '+r0+'→'+w1.body?.revision+(w1.body?.message?' '+w1.body.message:''));
  const l2=await s2.call('login',{username:user,password});
  must('login (session 2, independent)',l2.status===200&&l2.body?.user===user,'HTTP '+l2.status);
  const g2=await s2.call('getProgress',{expectedUser:user});
  must('session 2 reads the saved write back from storage',g2.status===200&&g2.body?.revision===r0+1&&g2.body?.state?.code?.[KEY]===marker,'HTTP '+g2.status+' revision='+g2.body?.revision);
  const stale=await s1.call('saveProgress',{expectedUser:user,revision:r0,state:g1.body.state});
  must('stale save refused (no silent overwrite)',stale.status===409,'HTTP '+stale.status);
  const code={...g2.body.state.code};if(original===undefined)delete code[KEY];else code[KEY]=original;
  const w2=await s2.call('saveProgress',{expectedUser:user,revision:r0+1,state:{...g2.body.state,code}});
  must('session 2 write restores the original lesson code',w2.status===200&&w2.body?.revision===r0+2,'HTTP '+w2.status+' revision='+w2.body?.revision);
  const g3=await s1.call('getProgress',{expectedUser:user});
  must('session 1 sees session 2\'s write',g3.status===200&&g3.body?.revision===r0+2&&g3.body?.state?.code?.[KEY]===original,'HTTP '+g3.status+' revision='+g3.body?.revision);
  for(const s of [s1,s2]){const o=await s.call('logout');record('logout',o.status===200,'HTTP '+o.status);}
  const after=await netlifyDeploy();
  if(SITES[site])must('published deploy unchanged during the run',after?.id===before?.id,after?.id||'');
}catch(e){if(e.message!=='stop')record('unexpected error',false,e.message);}
report.finishedAt=new Date().toISOString();report.result=failed?'FAIL':'PASS';
const dir=path.join(import.meta.dirname,'..','reports');fs.mkdirSync(dir,{recursive:true});
const file=path.join(dir,'13-canary-'+new URL(site).hostname+'.json');
fs.writeFileSync(file,JSON.stringify(report,null,1));
console.log('\n'+report.result+' — report: '+file);
process.exitCode=failed?1:0;
