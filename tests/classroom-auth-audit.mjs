import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fixture} from './local-backend.mjs';

// Real gateway, crypto and Apps Script. Shared IP, synchronous memory sheet and simulated transit.
const f=fixture(),transport=global.fetch;
global.fetch=async(...args)=>{await new Promise(r=>setTimeout(r,30));return transport(...args);};
try{
  const password=randomUUID(),pupils=Array.from({length:100},(_,i)=>'classroom'+i);
  for(const username of pupils)assert.equal((await f.api({action:'register',username,password,confirmation:password})).status,200);
  const revisions=new Map(),attempts=new Map();
  for(const size of [20,30,50,100]){
    const times=[],outcomes=await Promise.allSettled(pupils.slice(0,size).map(async username=>{
      const start=performance.now(),login=await f.api({action:'login',username,password});
      assert.equal(login.status,200);
      const cookie=login.headers.get('set-cookie').split(';')[0];
      const call=(action,extra)=>f.api({action,expectedUser:username,...extra},cookie);
      const state={code:{'borders/border-style':username+size,'html-intro/greeting':username},answers:{},done:{'borders/border-style':true}};
      const revision=revisions.get(username)||0;
      const [save,weekly]=await Promise.all([call('saveProgress',{revision,state}),call('weeklySubmit',{testId:'week-1',attemptId:randomUUID(),answers:{}})]);
      assert.equal(save.status,200);assert.equal(weekly.status,200);
      assert.equal((await weekly.json()).result.attemptNumber,(attempts.get(username)||0)+1);
      attempts.set(username,(attempts.get(username)||0)+1);
      const snapshot=await (await call('getProgress',{})).json();
      assert.deepEqual(snapshot.state,state);assert.equal(snapshot.revision,revision+1);
      revisions.set(username,revision+1);times.push(performance.now()-start);
    }));
    const failed=outcomes.filter(r=>r.status==='rejected').length;
    times.sort((a,b)=>a-b);
    console.log(JSON.stringify({size,failed,consistent:times.length,p95WorkflowMs:Math.round(times[Math.ceil(times.length*.95)-1])}));
    assert.equal(failed,0);
  }
}finally{f.close();}
