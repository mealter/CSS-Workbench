// Activity analytics: client state machine, server validation/merging and report helpers (no network, no database).
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
import progress from '../server/progress.cjs';
import {validateReport,mergeSlot,attribute,tashkentDay,genuineCompletions,SLOT,LATE} from '../server/activity.mjs';
const require=createRequire(import.meta.url);
const {createActivityCore,ACTIVITY_CONSTANTS:K}=require('../public/activity.js');
const R=require('../public/activity-report.js');

const START=Date.UTC(2026,11,8,4,0,0); // 09:00 Tashkent, slot-aligned
function sim({view='lesson',course='css',covered}={}){
  let t=10000;
  const ctx={view,course};
  const core=createActivityCore({now:()=>t,wall0:START,context:()=>ctx,covered});
  const run=(ms,step=5000,each)=>{for(let left=ms;left>0;){const d=Math.min(step,left);t+=d;left-=d;each?.(t);core.advance(t);}};
  return {core,ctx,run,get t(){return t;},set t(v){t=v;}};
}
const IDX={a:1,c:2,r:3,q:4,o:5,i:6,w:7,h:8,s:9,v:10,p:11};
const total=(slots,k)=>slots.reduce((sum,s)=>sum+s[IDX[k]],0);
const sec=ms=>Math.round(ms/1000);

test('10 minutes of active coding is active and coding time, nothing else',()=>{
  const s=sim();let n=0;
  s.core.edit(s.t);
  s.run(600000,5000,()=>{if(++n%4===0)s.core.edit(s.t);});
  const {slots}=s.core.drain();
  assert.equal(sec(total(slots,'a')),600);assert.equal(sec(total(slots,'c')),600);
  assert.equal(total(slots,'i')+total(slots,'w'),0);assert.equal(sec(total(slots,'s')),600);
  assert.equal(slots.length,2,'two 5-minute slots');
  for(const x of slots){assert.equal(x[1],x[2]+x[3]+x[4]+x[5]);assert.ok(x[1]+x[6]+x[7]<=SLOT);}
});
test('reading with occasional scrolling is active reading, not coding',()=>{
  const s=sim();let n=0;
  s.run(600000,5000,()=>{if(++n%12===0)s.core.interact(s.t);});
  const {slots}=s.core.drain();
  assert.equal(sec(total(slots,'a')),600);assert.equal(total(slots,'c'),0);assert.equal(sec(total(slots,'r')),600);
});
test('no interaction: active for 120 s, then idle; idle pauses after 30 minutes (screen left on overnight)',()=>{
  const s=sim();
  s.run(300000);
  let x=s.core.drain().slots;
  assert.equal(sec(total(x,'a')),120);assert.equal(sec(total(x,'i')),180);
  s.run(10*3600000);
  x=s.core.drain().slots;
  assert.equal(sec(total(x,'i')),K.PAUSE_AFTER/1000-180);assert.equal(total(x,'a'),0);
  assert.equal(s.core.live(s.t),'paused');
  s.core.interact(s.t);assert.equal(s.core.live(s.t),'active');
});
test('a brief loss of focus (under 8 s) is not away; a sustained one is',()=>{
  const s=sim();
  s.run(60000,5000,()=>s.core.interact(s.t));
  s.core.presence(false,s.t);s.run(5000,1000);s.core.presence(true,s.t);
  s.run(30000,5000,()=>s.core.interact(s.t));
  let x=s.core.drain().slots;
  assert.equal(total(x,'w'),0);assert.equal(sec(total(x,'a')),95);
  s.core.presence(false,s.t);s.run(600000,60000);
  x=s.core.drain().slots;
  assert.equal(sec(total(x,'w')),600-K.AWAY_GRACE/1000);assert.equal(sec(total(x,'a')),K.AWAY_GRACE/1000);
  assert.equal(s.core.live(s.t),'away');
});
test('tab left hidden overnight: away stops at 30 minutes, then nothing is counted',()=>{
  const s=sim();
  s.core.presence(false,s.t);
  s.run(10*3600000,60000);
  const x=s.core.drain().slots;
  assert.equal(sec(total(x,'w')),(K.PAUSE_AFTER-K.AWAY_GRACE)/1000);
  assert.equal(s.core.live(s.t),'paused');
});
test('a hidden tab adds no away time while another tab of the same browser is in use',()=>{
  let other=true;
  const s=sim({covered:()=>other});
  s.core.presence(false,s.t);
  s.run(300000,5000);
  assert.equal(total(s.core.drain().slots,'w'),0,'covered: nothing counted');
  other=false;s.run(60000,5000);
  assert.equal(sec(total(s.core.drain().slots,'w')),60,'uncovered: away counted again');
});
test('rapid tab switching never double counts and stays within wall time',()=>{
  const s=sim();
  for(let i=0;i<100;i++){s.core.presence(i%2===1,s.t);s.run(3000,1000,()=>s.core.interact(s.t));}
  const x=s.core.drain().slots,sum=total(x,'a')+total(x,'i')+total(x,'w');
  assert.ok(Math.abs(sum-300000)<=2,'sum '+sum);
});
test('sleep and wake: the suspended gap is not counted',()=>{
  const s=sim();
  s.run(60000,5000,()=>s.core.interact(s.t));
  s.t+=2*3600000; // no timers ran while the computer slept
  s.core.interact(s.t);s.run(60000,5000,()=>s.core.interact(s.t));
  const x=s.core.drain().slots;
  assert.equal(sec(total(x,'a')),120);
});
test('quiz and weekly views count as quiz activity; course split follows the lesson',()=>{
  const s=sim({view:'quiz',course:'html'});
  s.run(60000,5000,()=>s.core.interact(s.t));
  s.ctx.view='weekly';s.ctx.course=null;s.run(60000,5000,()=>s.core.interact(s.t));
  const x=s.core.drain().slots;
  assert.equal(sec(total(x,'q')),120);assert.equal(sec(total(x,'h')),60);assert.equal(total(x,'s'),0);
});
test('slots are split at boundaries and follow the server alignment; counters and visits are kept',()=>{
  const s=sim();
  s.core.setAlign(-120000); // server slots start 2 minutes later on this page clock
  s.run(240000,5000,()=>s.core.interact(s.t));
  s.core.check(false,s.t);s.core.check(true,s.t);s.core.visit('borders/border-style',s.t);
  const {slots,visits}=s.core.drain();
  assert.deepEqual(slots.map(x=>(x[0]-START)/60000),[-3,2]);
  assert.equal(total(slots,'v'),2);assert.equal(total(slots,'p'),1);assert.equal(visits.length,1);
});

const uuid=()=>crypto.randomUUID();
const report=(over={})=>({action:'activityReport',expectedUser:'qa',tab:uuid(),state:'active',course:'css',lesson:null,sentAt:START+600000,
  batches:[{id:uuid(),slots:[[START,300000,100000,150000,0,50000,0,0,0,300000,3,2]],visits:[[START,'borders/border-style']]}],...over});
test('server validation rejects malformed, inconsistent and excessive reports',()=>{
  assert.ok(validateReport(report()));
  const bad=(r,why)=>assert.throws(()=>validateReport(r),e=>e.status===400,why);
  bad({...report(),extra:1},'unknown field');
  bad(report({state:'focused'}),'state');bad(report({tab:'x'}),'tab');bad(report({lesson:'nope/none'}),'lesson');
  const slot=v=>report({batches:[{id:uuid(),slots:[v],visits:[]}]});
  bad(slot([START,300001,300001,0,0,0,0,0,0,0,0,0]),'more than 300 s');
  bad(slot([START,200000,0,0,0,0,200000,0,0,0,0,0]),'sub-categories must add up');
  bad(slot([START,200000,200000,0,0,0,200000,0,0,0,0,0]),'active+idle over the slot');
  bad(slot([START,1000,1000,0,0,0,0,0,0,0,1,2]),'passes above attempts');
  bad(slot([START,-1,0,0,0,0,0,0,0,0,0,0]),'negative');
  bad(slot([START,1.5,1.5,0,0,0,0,0,0,0,0,0]),'fractional');
  bad(slot([START+3600000,1000,1000,0,0,0,0,0,0,0,0,0]),'slot after the send time');
  bad(report({batches:Array.from({length:13},()=>({id:uuid(),slots:[],visits:[]}))}),'too many batches');
  const id=uuid();bad(report({batches:[{id,slots:[],visits:[]},{id,slots:[],visits:[]}]}),'duplicate batch');
  bad(report({batches:[{id:uuid(),slots:[],visits:[[START,'unknown/step']]}]}),'unknown lesson');
});
test('merging caps every slot at 300 s across tabs and devices, independent of order',()=>{
  const A={active:300000,coding:300000,reading:0,quiz:0,other:0,idle:0,away:0,active_html:0,active_css:300000,checks:2,checks_ok:1};
  const B={active:120000,coding:0,reading:120000,quiz:0,other:0,idle:60000,away:120000,active_html:0,active_css:120000,checks:99,checks_ok:99};
  const ab=mergeSlot(mergeSlot(undefined,A),B),ba=mergeSlot(mergeSlot(undefined,B),A);
  assert.deepEqual(ab,ba);
  assert.equal(ab.active,300000);assert.equal(ab.idle+ab.away,0);assert.equal(ab.coding+ab.reading+ab.quiz+ab.other,300000);
  assert.equal(ab.checks,100);assert.ok(ab.checks_ok<=ab.checks);
});
test('attribution uses server time, snaps to slots, drops stale uploads and splits days at Tashkent midnight',()=>{
  const now=Date.UTC(2026,11,8,19,2,0);
  // The page clock runs 53 s ahead of the server: slots 18:55 and 19:00 UTC (19:00 = Tashkent midnight).
  const r=validateReport(report({sentAt:now+53000,batches:[{id:uuid(),visits:[],slots:[
    [now-420000+53000,1000,1000,0,0,0,0,0,0,0,0,0],[now-120000+53000,1000,1000,0,0,0,0,0,0,0,0,0]]}]}));
  const {slots}=attribute(r,now);
  assert.deepEqual([...slots.keys()].map(t=>new Date(t).toISOString()),['2026-12-08T18:55:00.000Z','2026-12-08T19:00:00.000Z']);
  assert.deepEqual([...slots.keys()].map(tashkentDay),['2026-12-08','2026-12-09']);
  const late=attribute(validateReport(report({sentAt:now,batches:[{id:uuid(),visits:[],slots:[[now-LATE-SLOT,1000,1000,0,0,0,0,0,0,0,0,0]]}]})),now);
  assert.equal(late.slots.size,0);assert.equal(late.dropped,1);
});
test('genuine completions: practical done, quizzes only with every answer correct',()=>{
  const keys=[...progress.steps.keys()],practical=keys.find(k=>!progress.steps.get(k).questions),[q1,q2]=keys.filter(k=>progress.steps.get(k).questions);
  const right=progress.steps.get(q1).questions.map(q=>q.answer),wrong=progress.steps.get(q2).questions.map(q=>(q.answer+1)%q.options.length);
  assert.deepEqual(genuineCompletions({done:{[practical]:true,[q1]:true,[q2]:true,'gone/away':true},answers:{[q1]:right,[q2]:wrong},code:{}}).sort(),[practical,q1].sort());
});
test('Uzbek durations, Tashkent presets with Monday weeks, unavailable history',()=>{
  assert.equal(R.duration(0),'0 daqiqa');assert.equal(R.duration(20000),'1 daqiqadan kam');
  assert.equal(R.duration(45*60000),'45 daqiqa');assert.equal(R.duration(84*60000),'1 soat 24 daqiqa');
  assert.equal(R.duration(750*60000),'12 soat 30 daqiqa');assert.equal(R.duration(120*60000),'2 soat');
  assert.equal(R.tashkentDay(Date.UTC(2026,11,8,18,59,59)),'2026-12-08');assert.equal(R.tashkentDay(Date.UTC(2026,11,8,19,0,0)),'2026-12-09');
  const p=R.presets('2026-12-09','2026-12-01T05:00:00Z'); // Wednesday
  assert.deepEqual(p.hafta.slice(1),['2026-12-07','2026-12-09']);assert.deepEqual(p.otgan.slice(1),['2026-11-30','2026-12-06']);
  assert.deepEqual(p.oy.slice(1),['2026-12-01','2026-12-09']);assert.deepEqual(p.jami.slice(1),['2026-12-01','2026-12-09']);
  assert.equal(R.instant('2026-12-09','09:00'),'2026-12-09T04:00:00.000Z');
  const s=R.summarize([{day:'2026-12-02',active:3600000,coding:600000,reading:3000000,quiz:0,other:0,idle:0,away:0,exercises:2}],'2026-11-29','2026-12-03','2026-12-01T05:00:00Z');
  assert.equal(s.unavailableDays,2);assert.equal(s.availableDays,3);assert.equal(s.activeDays,1);assert.equal(s.active,3600000);
  assert.equal(s.series[0].available,false);assert.equal(s.series[4].active,0);assert.equal(s.series[4].available,true);
  assert.equal(R.summarize([],'2026-12-01','2026-12-03',null).availableDays,0,'feature not started: all unavailable');
});
test('exports: CSV is Excel-friendly Uzbek text; XLSX is a valid stored ZIP with correct CRCs',()=>{
  const c=R.csv([['Sana','Izoh'],['2026-12-08','a;b "c"']]);
  assert.ok(c.startsWith('﻿Sana;Izoh\r\n'));assert.ok(c.includes('"a;b ""c"""'));
  const bytes=Buffer.from(R.xlsx('Hisobot',[['O‘quvchi','Faol (daq)'],['qa_student',42]]));
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  const end=bytes.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));assert.equal(bytes.readUInt16LE(end+10),6);
  let p=0,names=[];
  while(bytes.readUInt32LE(p)===0x04034b50){
    const crc=bytes.readUInt32LE(p+14),size=bytes.readUInt32LE(p+18),n=bytes.readUInt16LE(p+26);
    const name=bytes.subarray(p+30,p+30+n).toString(),data=bytes.subarray(p+30+n,p+30+n+size);
    if(zlib.crc32)assert.equal(zlib.crc32(data),crc,name);
    names.push(name);p+=30+n+size;
  }
  assert.ok(names.includes('xl/worksheets/sheet1.xml'));
  assert.match(bytes.toString(),/O‘quvchi[\s\S]*<v>42<\/v>/);
});
