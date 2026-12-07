import {Worker,isMainThread,parentPort,workerData,MessageChannel,receiveMessageOnPort} from 'node:worker_threads';
import vm from 'node:vm';
import fs from 'node:fs';
import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {fixture} from './local-backend.mjs';
import progress from '../server/progress.cjs';
import topics from '../public/curriculum.js';
import htmlTopics from '../public/html-topics.js';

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
    getRange:(r,c,h=1,w=1)=>({
      getDisplayValues:()=>call('read',name,r,c,h,w).map(row=>row.map(String)),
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
    const source=fs.readFileSync(scriptPath,'utf8');
    await Promise.all(Array.from({length:30},async()=>{
      const {port1,port2}=new MessageChannel(),signal=new SharedArrayBuffer(4);
      port1.on('message',async([op,args])=>{
        await pause(['read','write','find','flush','sheet'].includes(op)?8:2);
        try{
          const [k,...rest]=args,tab=f.tabs[k];let value;
          if(op==='read')value=tab.getRange(...rest).getValues();
          if(op==='write')tab.getRange(...rest.slice(0,4)).setValues(rest[4]);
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
    const steps=topics.flatMap(t=>t.sections.flatMap(s=>s.steps.map(step=>[t.id+'/'+step.id,step])));
    for(const n of [20,30,50]){
      const times=[];let failed=0,consistent=0;
      await Promise.all(users.slice(0,n).map(async(u,i)=>{
        const state=progress.empty();
        for(const [key,step] of steps.slice(0,5+i%20)){
          state.done[key]=true;
          if(step.questions)state.answers[key]=step.questions.map(q=>q.answer);
          else state.code[key]='/* '+n+' students, draft '+i+' */';
        }
        const summary=progress.validate(state),start=performance.now();
        const response=await f.api({action:'saveProgress',expectedUser:u.user,revision:u.revision,state},u.cookie);
        times.push(performance.now()-start);
        if(response.status!==200){failed++;return;}
        const receipt=await response.json(),row=f.tabs.Progress.rows.find(r=>r[0]===u.user);
        assert.equal(receipt.revision,++u.revision);assert.equal(row[10],u.revision);
        assert.deepEqual(JSON.parse(row[5]),state);assert.equal(row[3],summary.percentage);
        assert.equal(row[4],summary.marks);
        if(!baseline){assert.equal(receipt.percentage,row[3]);assert.equal(receipt.lastUpdated,row[6].toISOString());}
        consistent++;
      }));
      times.sort((a,b)=>a-b);
      const pct=p=>Math.round(times[Math.ceil(n*p)-1]);
      console.log(JSON.stringify({baseline,students:n,p50ms:pct(.5),p95ms:pct(.95),maxMs:pct(1),failed,consistent}));
      if(!baseline)assert.equal(failed,0);
      assert.equal(consistent,n-failed);
    }
    if(!baseline){
      const htmlLesson=htmlTopics[0].sections[0].steps[0],htmlQuiz=htmlTopics[0].sections[0].steps.find(s=>s.questions);
      const durations=[];let failures=0;
      await Promise.all(users.slice(0,20).map(async(u,i)=>{
        const state=progress.empty(),lesson='html-intro/'+htmlLesson.id,quiz='html-intro/'+htmlQuiz.id;
        state.done[steps[0][0]]=true;state.done[lesson]=true;state.done[quiz]=true;
        state.code[lesson]='<p>Salom, dunyo!</p>';state.answers[quiz]=htmlQuiz.questions.map(q=>q.answer);
        const summary=progress.validate(state),start=performance.now();
        const response=await f.api({action:'saveProgress',expectedUser:u.user,revision:u.revision,state},u.cookie);
        durations.push(performance.now()-start);
        if(response.status!==200){failures++;return;}
        u.revision++;const row=f.tabs.Progress.rows.find(r=>r[0]===u.user),headers=f.tabs.Progress.rows[0];
        assert.deepEqual(JSON.parse(row[5]),state);assert.equal(row[3],summary.percentage);
        assert.equal(row[headers.indexOf('HTML Completion (%)')],Math.round(summary.html.percentage*1000)/10);
        assert.equal(row[headers.indexOf('HTML Quiz Marks')],5);
      }));
      durations.sort((a,b)=>a-b);
      console.log(JSON.stringify({course:'mixed',students:20,failed:failures,p50ms:Math.round(durations[9]),p95ms:Math.round(durations[18]),maxMs:Math.round(durations[19])}));
      assert.equal(failures,0);
    }
    const u=users[0],state=progress.empty();
    const submit=code=>f.api({action:'saveProgress',expectedUser:u.user,revision:u.revision,state:{...state,code:{[steps[0][0]]:code}}},u.cookie);
    const race=await Promise.all([submit('v1'),submit('v2')]);
    assert.equal(race.filter(r=>r.ok).length,1);
    assert.ok(race.some(r=>[409,503].includes(r.status)));
    assert.equal((await submit('stale retry')).status,409);
    if(!baseline)await Promise.all(users.slice(1,3).map(async(u,i)=>{
      const large=progress.empty();large.code[steps[0][0]]='x'.repeat(90000+i*45000);
      const write=await f.api({action:'saveProgress',expectedUser:u.user,revision:u.revision,state:large},u.cookie);
      assert.equal(write.status,200);
      const read=await f.api({action:'getProgress',expectedUser:u.user},u.cookie);
      assert.deepEqual((await read.json()).state,large);
    }));
    console.log('Same-account race preserved the winning revision.');
  }finally{await Promise.all(workers.map(w=>w.terminate()));f.close();}
}

