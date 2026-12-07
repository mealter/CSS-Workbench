import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import progress from '../server/progress.cjs';
import {unpack} from '../server/postgres.mjs';

export const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export const checksum=v=>createHash('sha256').update(canonical(v)).digest('hex');
const normalized=v=>String(v).normalize('NFKC').trim().toLowerCase();
const validId=v=>typeof v==='string'&&/^(?:[a-z][a-z0-9_]{2,31}|[0-9]{1,32})$/.test(v);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const headers={
 Users:['Username','PasswordHash'],
 Progress:['Username','CompletedLessons','TotalLessons','CompletionPercentage','QuizMarks','ProgressJSON','LastUpdated','CompletedQuizzes','TotalQuizzes','MaximumQuizMarks','Revision'],
 WeeklyTests:['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics'],
 WeeklyCorrections:['Time','Actor','StudentID','AttemptID','Version','PreviousJSON','NewJSON'],
 AdminHistory:['Time','Actor','StudentID','Operation','PreviousJSON','NewJSON','Status']
};
// Progress rows last saved before the 2026-11-30 curriculum expansion still carry that curriculum's totals
// (30 lessons, 9 quizzes, 41 marks; percentage out of 39) because the live client only rewrites the summary on
// the student's next save. The summary columns are derived: the importer recomputes them from the work JSON.
// Accept exactly that shape (completed counts and marks must equal the recomputation), nothing looser.
export const LEGACY_CURRICULUM=Object.freeze({lessons:30,quizzes:9,max:41});
export function legacySummary(r,fraction,summary){
  const L=LEGACY_CURRICULUM;
  return Number(r[2])===L.lessons&&Number(r[8])===L.quizzes&&Number(r[9])===L.max
    &&[[1,summary.practice],[4,summary.marks],[7,summary.passed]].every(([i,n])=>r[i]!==''&&Number(r[i])===n)
    &&summary.practice<=L.lessons&&summary.passed<=L.quizzes&&summary.marks<=L.max
    &&Math.abs(fraction-(summary.practice+summary.passed)/(L.lessons+L.quizzes))<1e-9;
}
export function project(snapshot){
 let location='manifest';
 const check=(v,reason)=>{if(!v)throw Error(location+': '+reason);};
 const parse=v=>{try{return JSON.parse(v);}catch{throw Error(location+': invalid JSON');}};
 const date=v=>{check(typeof v==='string'&&Number.isFinite(Date.parse(v)),'invalid timestamp');return new Date(v).toISOString();};
 const id=(v,display)=>{
   if(typeof v==='string'||typeof v==='boolean')return normalized(v);
   if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)return /^\d+$/.test(display)?display:String(v);
   check(false,'ambiguous permanent ID');
 };
 const db={students:[],progress:[],attempts:[],corrections:[],admin_history:[],diagnostics:[],rate_limits:[],teacher:[]};
 check(snapshot.format===1&&snapshot.source&&record(snapshot.properties)&&record(snapshot.sheets),'invalid source');
 const props=snapshot.properties,students=new Map(),attempts=new Map(),versions=new Map(),progressIds=new Set(),logins=new Set(),numbers=new Map();
 function visit(tab,fn){
   location=tab;const sheet=snapshot.sheets[tab];
   if(!sheet){check(!['Users','Progress'].includes(tab),'missing sheet');return;}
   const [h,...data]=sheet.values;
   check(headers[tab].every((k,i)=>h[i]===k)&&new Set(h).size===h.length,'unexpected headers');
   check(sheet.displayIds?.length===data.length+1,'missing displayed IDs');
   data.forEach((row,i)=>{location=tab+' row '+(i+2);check(Array.isArray(row)&&row.length===h.length,'invalid row width');fn(row,h,sheet.displayIds[i+1]);});
 }
 for(const tab of Object.keys(snapshot.sheets))check(Object.hasOwn(headers,tab),'unmapped sheet, review before migration');
 visit('Users',([raw,verifier],_,display)=>{
   const key=id(raw,display),metadata=parse(props['admin:account:'+key]||'{}'),login=metadata.name||key;
   check(record(metadata)&&validId(key)&&validId(login)&&unpack(verifier),'invalid identity, metadata or credential envelope');
   check(!students.has(key)&&!logins.has(login),'duplicate identity');
   if(metadata.registered)date(metadata.registered);if(metadata.lastLogin)date(metadata.lastLogin);
   check(!metadata.nonce||/^[a-f0-9]{32}$/.test(metadata.nonce),'invalid revocation nonce');
   check(login===key||props['admin:alias:'+login]===key,'inconsistent alias');
   const student={id:key,login,verifier,metadata,credential_version:0};
   students.set(key,student);logins.add(login);db.students.push(student);
 });
 for(const s of students.values())check(s.login===s.id||!students.has(s.login),'alias shadows permanent ID');
 function edits(obj,allowNull){
   check(record(obj),'invalid teacher overlay');
   for(const [key,v] of Object.entries(obj)){
     const step=progress.steps.get(key);
     check(step&&(allowNull&&v===null||(step.questions?Array.isArray(v)&&v.length===step.questions.length&&v.every((a,i)=>a===null||Number.isInteger(a)&&a>=0&&a<step.questions[i].options.length):typeof v==='boolean')),'invalid teacher edit');
   }
 }
 visit('Progress',(r,h,display)=>{
   const student=id(r[0],display);
   check(students.has(student)&&!progressIds.has(student),'orphan or duplicate progress');progressIds.add(student);
   const chunks=h.map((k,i)=>[/^JSON (\d+)$/.exec(k),r[i]]).filter(([m])=>m).sort(([a],[b])=>a[1]-b[1]);
   let body=r[5],ended=false;check(typeof body==='string','missing progress JSON');
   chunks.forEach(([match,value],i)=>{check(+match[1]===i+2,'missing chunk header');if(value===''){ended=true;return;}check(!ended&&typeof value==='string'&&value.startsWith('~'),'broken chunk');body+=value.slice(1);});
   const {teacher,...original}=parse(body);
   const rawCopy=structuredClone(original);progress.validate(rawCopy);check(same(rawCopy,original),'inconsistent genuine quiz completion');
   if(teacher!==undefined)check(record(teacher)&&Object.keys(teacher).every(k=>['overrides','undo','quizDone'].includes(k))&&record(teacher.quizDone),'unmapped teacher state');
   const overrides=teacher?.overrides??{},undo=teacher?.undo??null;edits(overrides,false);if(undo!==null)edits(undo,true);
   const effective=progress.applyOverrides(original,overrides),summary=progress.validate(effective);
   for(const [k,v] of Object.entries(overrides))if(Array.isArray(v))check(!!teacher.quizDone?.[k]===!!effective.done[k],'inconsistent corrected quiz');
   const fraction=typeof r[3]==='string'&&r[3].endsWith('%')?parseFloat(r[3])/100:Number(r[3]);
   const checks=[[1,summary.practice],[2,summary.lessons],[4,summary.marks],[7,summary.passed],[8,summary.quizzes],[9,summary.max]];
   const current=checks.every(([i,n])=>r[i]!==''&&Number(r[i])===n)&&Math.abs(fraction-summary.percentage)<1e-9;
   const legacy=!current&&legacySummary(r,fraction,summary);
   check(current||legacy,'summary differs from current curriculum');
   const derived={'HTML Completed Lessons':summary.html.practice,'HTML Total Lessons':summary.html.lessons,'HTML Completion (%)':Math.round(summary.html.percentage*1000)/10,'HTML Quiz Marks':summary.html.marks,'HTML Completed Quizzes':summary.html.passed,'HTML Total Quizzes':summary.html.quizzes,'HTML Maximum Quiz Marks':summary.html.max};
   for(const [prefix,course] of [['',summary],['HTML ',summary.html]]){
     for(const [key,v] of Object.entries(course.individual))derived[prefix+'Quiz '+key]=v;
     for(const [key,v] of Object.entries(course.byTopic))derived[prefix+'Topic '+key+' (%)']=Math.round(v.done*1000/v.total)/10;
   }
   // A legacy-curriculum row predates the later derived columns, so those cells may be blank; filled cells must still match.
   for(const [key,value] of Object.entries(derived))if(h.includes(key)&&!(legacy&&r[h.indexOf(key)]===''))check(Number(r[h.indexOf(key)])===value,'inconsistent derived column');
   check(Number.isSafeInteger(r[10])&&r[10]>=0,'invalid revision');
   db.progress.push({student,original,overrides,undo,summary,revision:r[10],updated:date(r[6])});
 });
 check(progressIds.size===students.size,'missing progress');
 visit('WeeklyTests',(r,_,display)=>{
   const student=id(r[0],display),[testId,testName,score,maximum,percentage,correct,incorrect,unanswered,at,number,attempt,answer_hash,topics]=r.slice(1);
   check(students.has(student)&&typeof attempt==='string'&&attempt&&!attempts.has(attempt),'orphan or duplicate attempt');
   check([score,maximum,correct,incorrect,unanswered,number].every(v=>Number.isSafeInteger(v)&&v>=0)&&maximum>0&&correct+incorrect+unanswered===maximum&&score===correct&&Math.abs(percentage-score/maximum)<1e-9,'invalid weekly score');
   const group=JSON.stringify([student,testId]);check(number===(numbers.get(group)||0)+1,'attempt sequence mismatch');numbers.set(group,number);
   const result={testId,testName,score,maximum,percentage,correct,incorrect,unanswered,topics:parse(topics)};
   check(record(result.topics)&&typeof answer_hash==='string'&&answer_hash.length>0,'invalid attempt metadata');
   const a={id:attempt,student,test:testId,number,submitted:date(at),answer_hash,result};
   attempts.set(attempt,a);db.attempts.push(a);
 });
 visit('WeeklyCorrections',([at,actor,owner,attempt,version,prior,after])=>{
   const a=attempts.get(attempt),old=versions.get(attempt),previous=parse(prior),updated=parse(after);
   check(a&&String(owner)===a.student&&version===(old?.version||0)+1,'broken correction chain');
   check(record(updated)&&Object.keys(updated).every(k=>['correct','incorrect'].includes(k)),'invalid correction fields');
   check(same(previous,old?.updated||{correct:a.result.correct,incorrect:a.result.incorrect})&&[updated.correct,updated.incorrect].every(n=>Number.isSafeInteger(n)&&n>=0)&&updated.correct+updated.incorrect<=a.result.maximum,'invalid correction');
   const row={attempt,student:a.student,version,actor,at:date(at),previous,updated};versions.set(attempt,row);db.corrections.push(row);
 });
 visit('AdminHistory',([at,actor,owner,operation,prior,after,status])=>{
   const student=owner===''?null:String(owner);check(student===null||students.has(student),'orphan audit entry');
   check(status==='applied','unresolved audit entry');db.admin_history.push({student,actor,at:date(at),operation,previous:parse(prior),updated:parse(after),status});
 });
 location='Script Properties';
 const session=parse(props['auth:teacher']||'null');
 check(!session||/^[0-9a-f]{64}$/.test(session.tag)&&Number.isSafeInteger(session.until),'invalid teacher session');
 const verifier=props['admin:verifier']||null;check(!verifier||unpack(verifier)&&!unpack(verifier).until,'invalid teacher verifier');
 db.teacher.push({singleton:true,verifier,version:props['admin:version']||'0',named:props['admin:named']==='1',session_tag:session?.tag??null,expires:session?.until??null,actor:session?.actor??null});
 for(const e of parse(props['auth:events']||'[]').reverse())db.diagnostics.push({at:date(e.at),reason:e.reason,ref:e.ref});
 for(const [key,value] of Object.entries(props)){
   const rate=/^auth:rate:([ui][0-9a-f]{2})$/.exec(key);
   if(rate){const d=parse(value);check(Number.isSafeInteger(d.window)&&record(d.counts),'invalid limiter');for(const [suffix,used] of Object.entries(d.counts)){check(/^[0-9a-f]{24}$/.test(suffix)&&Number.isSafeInteger(used)&&used>=0,'invalid limiter entry');db.rate_limits.push({bucket:rate[1]+suffix,window_id:d.window,used});}}
   else if(/^[ui](0|[1-9]\d{0,2})$/.test(key)&&Number(key.slice(1))<=255){
     const m=/^([1-9]\d*)\/([1-9]\d*)$/.exec(value);
     check(Number.isSafeInteger(snapshot.capturedAt)&&snapshot.capturedAt<=Date.now()&&m&&Number(m[1])<Math.floor(snapshot.capturedAt/600000)&&Number(m[2])<=(key[0]==='u'?12:160),'invalid or unexpired legacy rate bucket');
     // Expired bucket is preserved byte-for-byte in the owner-only source archive.
   }
   else if(key==='SITE_https://css-workbench-staging-a5859462c5.netlify.app')check(key==='SITE_'+value,'invalid historical staging origin');
   else if(key.startsWith('admin:account:'))check(students.has(key.slice('admin:account:'.length)),'orphan account metadata');
   else if(key.startsWith('admin:alias:'))check(students.get(value)?.login===key.slice('admin:alias:'.length),'orphan alias');
   else check(['auth:teacher','admin:verifier','admin:version','admin:named','auth:events'].includes(key)||key.startsWith('curriculum-'),'unmapped property');
 }
 return db;
}
