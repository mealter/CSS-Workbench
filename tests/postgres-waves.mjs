import {randomBytes,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
export async function runWave(origin,marker,size){
  assert.ok([1,5,10,20,30,50].includes(size));
  const local=/^http:\/\/localhost:\d+$/.test(origin);
  assert.ok(local||origin==='https://css-workbench-staging-a5859462c5.netlify.app');
  assert.match(marker,/^[a-f0-9]{32}$/);
  let stopped=false,sent=0,failed=0,verified=0;
  const durations=[],workflow=[],errors=new Set();
  async function api(action,data={},cookie=''){
    if(stopped)throw Error('stopped');
    const start=performance.now();sent++;
    try{
      const response=await fetch(origin+'/api/workbench',{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),headers:{origin,'content-type':'application/json','x-workbench-staging':marker,cookie},body:JSON.stringify({action,...data})});
      if(!response.ok)throw Error(action+' HTTP '+response.status);
      return {body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
    }catch(e){failed++;stopped=true;errors.add(e.message);throw e;}
    finally{durations.push(Math.round(performance.now()-start));}
  }
  // A deployed Google gateway must never receive this workload.
  assert.deepEqual((await api('stagingInfo')).body,{staging:marker,protocol:2,storage:'postgres'});
  const users=[];
  for(let i=0;i<size;i++){
    const username='pgstage_'+randomBytes(8).toString('hex'),password=randomBytes(20).toString('hex');
    await api('register',{username,password,confirmation:password});users.push({username,password});
  }
  await Promise.allSettled(users.map(async u=>{
    try{
      const start=performance.now(),{cookie}=await api('login',u),expectedUser=u.username;
      assert.ok(cookie);
      const state={code:{'borders/border-style':expectedUser,'html-intro/greeting':expectedUser},answers:{},done:{}};
      const attemptId=randomUUID();
      await Promise.all([api('saveProgress',{expectedUser,revision:0,state},cookie),api('weeklySubmit',{expectedUser,testId:'week-1',answers:{},attemptId},cookie)]);
      const p=await api('getProgress',{expectedUser},cookie),w=await api('weeklyLatest',{expectedUser,testId:'week-1'},cookie);
      assert.deepEqual(p.body.state,state);assert.equal(p.body.revision,1);assert.equal(w.body.result.attemptId,attemptId);
      verified++;workflow.push(Math.round(performance.now()-start));
    }catch(e){stopped=true;errors.add(e.name==='AssertionError'?'consistency':e.message);}
  }));
  const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(.95*a.length)-1]??null;
  const report={environment:local?'local-postgresql':'hosted-staging',students:size,requests:sent,failed,verified,requestP95ms:p95(durations),workflowP95ms:p95(workflow),errors:[...errors]};
  console.log(JSON.stringify(report));assert.equal(verified,size);return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  await runWave(process.env.STAGING_ORIGIN,process.env.WORKBENCH_STAGING_ID,Number(process.argv[2]));
}
