import {Worker,isMainThread,parentPort,workerData,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import vm from 'node:vm';
import fs from 'node:fs';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {fixture} from './local-backend.mjs';
import progress from '../server/progress.cjs';
import topics from '../public/curriculum.js';

// Optionally compare with a pre-update Code.gs exported from version control.
const scriptPath=process.argv[2]||new URL('../apps-script/Code.gs',import.meta.url);
const baseline=Boolean(process.argv[2]);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
if(!isMainThread){
  // Synchronous Apps Script calls from independent VMs share one spreadsheet,
  // properties collection and script lock hosted by the parent process.
  const {port,signal,mutex}=workerData;
  const wake=new Int32Array(signal),lock=new Int32Array(mutex);
  function call(op,...args){
    Atomics.store(wake,0,0);
    port.postMessage([op,args]);
    if(Atomics.wait(wake,0,0,10000)==='timed-out')throw Error('service timeout');
    const {value,error}=receiveMessageOnPort(port).message;
    if(error)throw Error(error);
    return value;
  }
  const sheet=name=>({
    getMaxRows:()=>call('sheet',name,'getMaxRows'),getMaxColumns:()=>call('sheet',name,'getMaxColumns'),
    getLastRow:()=>call('sheet',name,'getLastRow'),getLastColumn:()=>call('sheet',name,'getLastColumn'),
    appendRow:values=>call('append',name,values),
    getRange:(r,c,h=1,w=1)=>({
      getDisplayValues:()=>call('read',name,r,c,h,w).map(row=>row.map(String)),
      setNumberFormat(){return this;},
      getValues:()=>call('read',name,r,c,h,w),getValue:()=>call('read',name,r,c,1,1)[0][0],
      setValues(values){call('write',name,r,c,h,w,values);return this;},setFontWeight(){return this;},
      createTextFinder:user=>({matchEntireCell(){return this;},findNext(){
        const row=call('find',name,user);return row?{getRow:()=>row}:null;
      }})
    })
  });
  const ctx=vm.createContext({
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>call('prop',k),setProperty:(k,v)=>call('set',k,v),deleteProperty:k=>call('delete',k)})},
    SpreadsheetApp:{openById:()=>({getSheetByName:sheet}),flush:()=>call('flush')},
    LockService:{getScriptLock:()=>({
      waitLock(ms){const end=Date.now()+ms;while(Atomics.compareExchange(lock,0,0,1)!==0){
        if(Date.now()>=end)throw Error('lock timeout');Atomics.wait(lock,0,1,end-Date.now());
      }},
      releaseLock(){Atomics.store(lock,0,0);Atomics.notify(lock,0,1);}
    })},
    Utilities:{computeHmacSha256Signature:(v,k)=>[...createHmac('sha256',k).update(v).digest()]},
    ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>text})}
  });
  vm.runInContext(workerData.source,ctx);
  parentPort.on('message',body=>parentPort.postMessage(ctx.doPost({postData:{contents:body}})));
  parentPort.postMessage('ready');
}else{
  const f=fixture(), workers=[],idle=[],queue=[],mutex=new SharedArrayBuffer(4);
  const props=new Map([['GAS_SECRET',process.env.GAS_SECRET],['SHEET_ID','simulation']]);
  const users=[];
  try{
    for(let i=0;i<50;i++){
      const user='student'+i;
      const res=await f.api({action:'register',username:user,password:'school-pass',confirmation:'school-pass'});
      assert.equal(res.status,200);
      users.push({user,cookie:res.headers.get('set-cookie').split(';')[0],revision:0});
    }
    const weekly=f.ctx.SpreadsheetApp.openById('simulation').insertSheet('WeeklyTests');
    weekly.appendRow(['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics']);
    const source=fs.readFileSync(scriptPath,'utf8');
    await Promise.all(Array.from({length:30},async()=>{
      const {port1,port2}=new MessageChannel(),signal=new SharedArrayBuffer(4);
      port1.on('message',async([op,args])=>{
        await pause(['read','write','find','flush','sheet','append'].includes(op)?8:2);
        try{
          const [k,...rest]=args,tab=f.tabs[k];let value;
          if(op==='read')value=tab.getRange(...rest).getValues();
          if(op==='write')tab.getRange(...rest.slice(0,4)).setValues(rest[4]);
          if(op==='append')tab.appendRow(rest[0]);
          if(op==='find')value=tab.rows.findIndex(r=>r[0]===rest[0])+1;
          if(op==='sheet')value=tab[rest[0]]();
          if(op==='prop')value=props.get(k);
          if(op==='set')props.set(k,rest[0]);
          if(op==='delete')props.delete(k);
          port1.postMessage({value});
        }catch(e){port1.postMessage({error:e.message});}
        Atomics.store(new Int32Array(signal),0,1);Atomics.notify(new Int32Array(signal),0);
      });
      const worker=new Worker(new URL(import.meta.url),{workerData:{port:port2,signal,mutex,source},transferList:[port2]});
      workers.push(worker);await new Promise((ok,fail)=>{worker.once('message',ok);worker.once('error',fail);});idle.push(worker);
    }));
    function dispatch(){
      while(queue.length && idle.length){
        const {body,done}=queue.shift(),w=idle.pop();
        w.once('message',result=>{idle.push(w);done(result);dispatch();});w.postMessage(body);
      }
    }
    global.fetch=async(url,opts)=>{
      assert.equal(url,process.env.GAS_URL);await pause(25);
      const result=await new Promise(done=>{queue.push({body:opts.body,done});dispatch();});await pause(25);
      return new Response(result);
    };
    const samples=users.slice(0,20),times=[];
    let failed=0,consistent=0;
    await Promise.all(samples.map(async(u,i)=>{
      const attemptId='00000000-0000-4000-8000-'+String(i).padStart(12,'0');
      const start=performance.now();
      const response=await f.api({action:'weeklySubmit',expectedUser:u.user,testId:'week-1',attemptId,answers:{}},u.cookie);
      times.push(performance.now()-start);
      if(response.status!==200){failed++;return;}
      const {result}=await response.json();
      const matching=f.tabs.WeeklyTests.rows.filter(row=>row[11]===attemptId);
      assert.equal(matching.length,1);assert.equal(result.score,0);assert.equal(matching[0][8],30);consistent++;
    }));
    times.sort((a,b)=>a-b);
    console.log(JSON.stringify({students:20,p50ms:Math.round(times[9]),p95ms:Math.round(times[18]),maxMs:Math.round(times[19]),failed,consistent}));
    assert.equal(failed,0);assert.equal(consistent,20);
    const response=await f.api({action:'getWeeklyLeaderboard',expectedUser:samples[0].user,testId:'week-1',mode:'first'},samples[0].cookie);
    assert.equal(response.status,200);
    const leaderboard=await response.json();assert.equal(leaderboard.count,20);
    assert.ok(leaderboard.participants.every(entry=>entry.rank===1 && entry.score===0));
    console.log('Leaderboard retrieval after simultaneous submissions verified.');
  }finally{await Promise.all(workers.map(w=>w.terminate()));f.close();}
}
