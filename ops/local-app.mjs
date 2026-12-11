// Personal local testing of the integrated interface (classic /, React /v2/, teacher dashboard, leaderboard).
// Starts tests/v2-stack.mjs (real API code, fresh throwaway database on the disposable 127.0.0.1 cluster) with stable,
// synthetic credentials in local-test-accounts.json (project folder, git-ignored), seeds a few fictional students, and opens the browser.
// Run through Start-LocalWorkbench.ps1. Ctrl+C stops the server and drops its throwaway database.
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,scryptSync} from 'node:crypto';
import {exec} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {startStack} from '../tests/v2-stack.mjs';

// Kept in the project folder (git-ignored), where the owner can open it.
const credFile=fileURLToPath(new URL('../local-test-accounts.json',import.meta.url));
let cred;
try{cred=JSON.parse(fs.readFileSync(credFile,'utf8'));}catch{}
if(!cred?.teacherPassword||!cred?.studentPassword){
  cred={note:'Synthetic local-only accounts for the disposable test database. Not used anywhere else.',
    teacherPassword:'Ustoz-'+randomBytes(6).toString('hex')+'Z',studentPassword:'oquvchi-'+randomBytes(4).toString('hex')};
}
cred={...cred,teacher:'teacher',students:['test_oquvchi1','test_oquvchi2','test_oquvchi3'],address:'http://localhost:'+(Number(process.env.PORT)||4173)+'/v2/'};
fs.writeFileSync(credFile,JSON.stringify(cred,null,2));

const port=Number(process.env.PORT)||4173;
const s=await startStack({port});
// Same scrypt format as tests/v2-stack.mjs; the API reads the teacher verifier on every request.
const salt=randomBytes(16).toString('hex');
process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(cred.teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');

// Fictional students, some with progress so the dashboard and the leaderboard have something to show.
const solutions=JSON.parse(fs.readFileSync(new URL('../tests/reference-solutions.json',import.meta.url),'utf8'));
const keys=Object.keys(solutions);
const students=[['test_oquvchi1',0],['test_oquvchi2',12],['test_oquvchi3',30]];
for(const [i,[user,done]] of students.entries()){
  const ip='10.77.0.'+(i+1);
  const r=await s.call({action:'register',username:user,password:cred.studentPassword,confirmation:cred.studentPassword},{ip});
  if(r.status!==200){console.error('Could not create '+user+': '+JSON.stringify(r.body));continue;}
  if(done){
    const state={done:{},code:{},answers:{}};for(const k of keys.slice(0,done)){state.done[k]=true;state.code[k]=solutions[k];}
    await s.call({action:'saveProgress',expectedUser:user,state,revision:r.body?.revision??0},{cookie:r.cookie,ip});
  }
}

const o=s.origin;
console.log(`
Web Workbench — local test copy is running (fresh database each launch; everything is deleted when you stop it).

  New interface (student):   ${o}/v2/
  Teacher dashboard (new):   ${o}/v2/admin.html
  Class leaderboard (new):   ${o}/v2/leaderboard.html
  Classic interface:         ${o}/        (teacher: ${o}/admin.html)

  Students:  ${students.map(x=>x[0]).join(', ')}   password: ${cred.studentPassword}
             (or register new ones on the sign-in screen)
  Teacher:   teacher   password: ${cred.teacherPassword}
  Saved in:  ${path.resolve(credFile)}

Press Ctrl+C to stop.`);
if(process.env.WB_NO_BROWSER!=='1')exec('start "" "'+o+'/v2/"',{shell:'cmd.exe'});

let stopping=false;
const stop=async()=>{if(stopping)return;stopping=true;console.log('Stopping...');try{await s.close();}catch{}process.exit(0);};
process.on('SIGINT',stop);process.on('SIGTERM',stop);process.on('SIGBREAK',stop);
