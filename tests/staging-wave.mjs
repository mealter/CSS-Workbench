// Operator launches one wave at a time against a separately provisioned staging site.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
const {STAGING_ORIGIN:origin,WORKBENCH_STAGING_ID:stage}=process.env;
const size=Number(process.argv[2]);
assert.ok([1,5,10,20,30,50].includes(size));
assert.ok(/^https:\/\/[a-z0-9-]+\.netlify\.app$/.test(origin||'') && /^[a-f0-9]{32}$/.test(stage||''));
const cap=Number(process.env.STAGING_MAX_REQUESTS_IN_FLIGHT||2);
assert.ok(Number.isInteger(cap)&&cap>=1&&cap<=2);
let stopped=false,requests=0,inFlight=0,peak=0,failedRequests=0;
const waiting=[];
async function call(action,fields={},cookie=''){
  if(stopped)throw Error('wave stopped');
  while(inFlight>=cap){
    await new Promise(resolve=>waiting.push(resolve));
    if(stopped)throw Error('wave stopped');
  }
  requests++;inFlight++;peak=Math.max(peak,inFlight);
  try{
    const r=await fetch(origin+'/api/workbench',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{origin,'Content-Type':'application/json','x-workbench-staging':stage,cookie},body:JSON.stringify({action,...fields})});
    if(!r.ok)throw Error(action+' HTTP '+r.status);
    return {body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
  }catch(e){stopped=true;failedRequests++;throw e;}finally{inFlight--;if(stopped){for(const wake of waiting.splice(0))wake();}else waiting.shift()?.();}
}
assert.deepEqual((await call('stagingInfo')).body,{staging:stage,protocol:2});
const users=[];
for(let i=0;i<size;i++){
  const username='stage_'+randomBytes(8).toString('hex'),password=randomBytes(20).toString('hex');
  await call('register',{username,password,confirmation:password});users.push({username,password});
}
const results=await Promise.allSettled(users.map(async credentials=>{
  const start=performance.now(),{cookie}=await call('login',credentials);
  assert.ok(cookie);
  const expectedUser=credentials.username,state={code:{'borders/border-style':expectedUser,'html-intro/greeting':expectedUser},answers:{},done:{}};
  const [,weekly]=await Promise.all([call('saveProgress',{expectedUser,state,revision:0},cookie),
    call('weeklySubmit',{expectedUser,testId:'week-1',answers:{},attemptId:randomUUID()},cookie)]);
  assert.equal(weekly.body.result.attemptNumber,1);
  const {body}=await call('getProgress',{expectedUser},cookie);assert.deepEqual(body.state,state);
  return Math.round(performance.now()-start);
}).map(task=>task.catch(error=>{stopped=true;for(const wake of waiting.splice(0))wake();throw error;})));
const times=results.filter(r=>r.status==='fulfilled').map(r=>r.value).sort((a,b)=>a-b);
console.log(JSON.stringify({students:size,requestCap:cap,peakInFlight:peak,failedRequests,requests,verified:times.length,workflowFailures:size-times.length,
  p95ms:times[Math.ceil(times.length*.95)-1],errors:[...new Set(results.filter(r=>r.status==='rejected').map(r=>r.reason.name==='AssertionError'?'consistency':r.reason.message))]}));
if(times.length!==size)process.exitCode=1;
