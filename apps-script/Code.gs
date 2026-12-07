const USER_HEADERS = ['Username','PasswordHash'];
const PROGRESS_HEADERS = ['Username','CompletedLessons','TotalLessons','CompletionPercentage','QuizMarks','ProgressJSON','LastUpdated','CompletedQuizzes','TotalQuizzes','MaximumQuizMarks','Revision'];
const blankState = () => ({done:{},code:{},answers:{}});
const props = () => PropertiesService.getScriptProperties();
function book(){
  const p=props(),id=p.getProperty('SHEET_ID');
  if(p.getProperty('WORKBENCH_STAGING_ID') && (!id || p.getProperty('STAGING_SHEET_ID')!==id))reject(503,'backend_config');
  return SpreadsheetApp.openById(id);
}
let stagingTiming;
function locked(fn, flush=true) {
  const lock=LockService.getScriptLock();
  const started=stagingTiming?Date.now():0;
  try{lock.waitLock(8000);}finally{if(stagingTiming)stagingTiming.lockMs+=Date.now()-started;}
  try { return fn(); } finally { try { if (flush) SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
}
// Apps Script has no named locks. Hold its script lock only to claim an
// expiring per-student lease. Ten minutes exceeds the six-minute execution
// limit, so a terminated invocation cannot delete a successor's lease.
function studentWrite(user,fn) {
  const p=props(), key='sync:'+user;
  locked(()=>{
    if(Number(p.getProperty(key))>Date.now()) reject(503,'account_busy');
    p.setProperty(key,String(Date.now()+600000));
  },false);
  try {return fn();} finally {p.deleteProperty(key);}
}
function setup() {
  locked(() => {
    const ss=book();
    for(const [name,headers] of [['Users',USER_HEADERS],['Progress',PROGRESS_HEADERS]]) {
      let tab=ss.getSheetByName(name);
      if(!tab) {
        const first=ss.getSheets()[0];
        tab=name==='Users' && ss.getSheets().length===1 && first.getLastRow()===0 ? first.setName(name) : ss.insertSheet(name);
      }
      const hasRecords=tab.getLastRow()>1;
      if(tab.getLastRow() && JSON.stringify(tab.getRange(1,1,1,headers.length).getValues()[0])!==JSON.stringify(headers)) throw Error('Unexpected headers: '+name);
      tab.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold');
      tab.setFrozenRows(1);
      if(!hasRecords)tab.getRange('A2:A').setNumberFormat('@');
      if(name==='Progress'){
        tab.getRange('D2:D').setNumberFormat('0.0%');
        tab.getRange('G2:G').setNumberFormat('yyyy-mm-dd hh:mm:ss');
      }
    }
  });
}
function accountName(value){return String(value).normalize('NFKC').trim().toLowerCase();}
function sheetName(value,display){
  if(typeof value==='string'||typeof value==='boolean')return accountName(value);
  const visible=accountName(display);
  if(typeof value==='number' && !/^[0-9]+$/.test(visible) && Number.isSafeInteger(value) && value>=0)return String(value);
  return visible;
}
function accountIds(tab){
  const n=tab.getLastRow()-1;
  if(n<1)return [];
  const range=tab.getRange(2,1,n,1),rows=range.getValues();
  const display=rows.some(([v])=>typeof v!=='string' && typeof v!=='boolean')?range.getDisplayValues():[];
  return rows.map(([v],i)=>sheetName(v,display[i]?.[0]));
}
function rowIdentity(cell,value){
  return sheetName(value,typeof value==='string'||typeof value==='boolean'?undefined:cell.getDisplayValue());
}
function rowFor(tab,user) {
  const ids=accountIds(tab),i=ids.indexOf(user);
  if(i!==ids.lastIndexOf(user))reject(503,'ambiguous_id');
  return i<0?0:i+2;
}
function readRow(tab,row,user,headers) {
  if(PROGRESS_HEADERS.some((name,i)=>headers[i]!==name))reject(503,'sheet_setup');
  const n=headers.length;
  const cells=tab.getRange(row,1,1,n).getValues()[0];
  if(rowIdentity(tab.getRange(row,1),cells[0])!==accountName(user))reject(503,'record_changed');
  let json=cells[5];
  for(let i=2;headers.includes('JSON '+i);i++) json+=String(cells[headers.indexOf('JSON '+i)]||'').slice(1);
  const htmlLessons=headers.indexOf('HTML Total Lessons'),htmlQuizzes=headers.indexOf('HTML Total Quizzes');
  const htmlTotal=htmlLessons<0||htmlQuizzes<0?null:Number(cells[htmlLessons])+Number(cells[htmlQuizzes]);
  const pct=headers.indexOf('HTML Completion (%)'),marks=headers.indexOf('HTML Quiz Marks');
  const htmlPercentage=pct<0?null:Number(cells[pct]),htmlMarks=marks<0?null:Number(cells[marks]);
  const state=JSON.parse(json),updated=new Date(cells[6]),revision=Number(cells[10]);
  if(!state || ['done','answers','code'].some(k=>!state[k] || typeof state[k]!=='object' || Array.isArray(state[k])) ||
    !Number.isFinite(updated.getTime()) || !Number.isSafeInteger(revision) || revision<0)reject(503,'invalid_progress');
  const storedPercent=String(cells[3]).trim();
  const percentage=storedPercent.endsWith('%')?Number(storedPercent.slice(0,-1))/100:Number(storedPercent);
  return {htmlTotal,htmlPercentage,htmlMarks,totalSteps:Number(cells[2])+Number(cells[8]),state,revision,percentage,lastUpdated:updated.toISOString()};
}
function ensureColumns(tab,headers,extras,creating=false){
  function extend(current) {
    const oldWidth=current.length;
    for(const [name] of extras) if(!current.includes(name))current.push(name);
    if(current.length>oldWidth){
      const max=tab.getMaxColumns();
      if(current.length>max)tab.insertColumnsAfter(max,current.length-max);
      tab.getRange(1,oldWidth+1,1,current.length-oldWidth).setValues([current.slice(oldWidth)]).setFontWeight('bold');
    }
    return current;
  }
  if(extras.some(([name])=>!headers.includes(name))){
    headers=creating?extend(headers):locked(()=>extend(tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0]));
  }
  return headers;
}
function htmlSummaryExtras(summary){
  if(!summary)return [];
  const entries=[['HTML Completed Lessons',summary.practice],['HTML Total Lessons',summary.lessons],
    ['HTML Completion (%)',Math.round(summary.percentage*1000)/10],['HTML Quiz Marks',summary.marks],
    ['HTML Completed Quizzes',summary.passed],['HTML Total Quizzes',summary.quizzes],['HTML Maximum Quiz Marks',summary.max]];
  for(const [key,value] of Object.entries(summary.individual))entries.push(['HTML Quiz '+key,value]);
  for(const [key,value] of Object.entries(summary.byTopic))entries.push(['HTML Topic '+key+' (%)',Math.round(value.done*1000/value.total)/10]);
  return entries;
}
function writeRow(tab,row,user,state,s,revision,headers,now,creating=false) {
  if(creating && row>tab.getMaxRows()) tab.insertRowsAfter(tab.getMaxRows(),100);
  if(creating)tab.getRange(row,1).setNumberFormat('@');
  const json=JSON.stringify(state);
  const pieces=[];
  for(let i=0;i<json.length;) {
    let end=Math.min(i+40000,json.length);
    if(end<json.length && /[\uD800-\uDBFF]/.test(json[end-1])) end--;
    pieces.push(json.slice(i,end)); i=end;
  }

  const values=[user,s.practice,s.lessons,s.percentage,s.marks,pieces[0],now,s.passed,s.quizzes,s.max,revision];
  const extras=Object.entries(s.individual).map(([k,v])=>['Quiz '+k,v]);
  for(const [key,counts] of Object.entries(s.byTopic||{}))
    extras.push(['Topic '+key+' (%)',Math.round(counts.done*1000/counts.total)/10]);
  extras.push(...htmlSummaryExtras(s.html));
  pieces.slice(1).forEach((part,i)=>extras.push(['JSON '+(i+2),'~'+part]));
  headers=ensureColumns(tab,headers,extras,creating);
  for(const [name,value] of extras) values[headers.indexOf(name)]=value;
  // One row write replaces both summary and all chunks, including stale trailing chunks.
  const owned=i=>(i!==0 || creating) && (values[i]!==undefined || /^JSON [0-9]+$/.test(headers[i]));
  for(let i=0;i<headers.length;){
    if(!owned(i)){i++;continue;}
    const start=i, cells=[];
    while(i<headers.length && owned(i))cells.push(values[i++]??'');
    tab.getRange(row,start+1,1,cells.length).setValues([cells]);
  }
}
// Run in the Apps Script editor after updating the site. Resume safely after interruption.
function migrateCurriculum(){
  const tab=book().getSheetByName('Progress'),p=props(),cursor='curriculum-html77:nextRow';
  const first=Math.max(2,Number(p.getProperty(cursor))||2), last=tab.getLastRow();
  if(first>last){p.deleteProperty(cursor);return 'Migration complete';}
  const headers=tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  const batch=[];
  for(let row=first;row<=Math.min(last,first+24);row++){
    const cell=tab.getRange(row,1),user=rowIdentity(cell,cell.getValue());
    if(!user)continue;
    const saved=readRow(tab,row,user,headers);
    batch.push({row,user,saved});
  }
  const response=UrlFetchApp.fetch(p.getProperty('SITE_ORIGIN')+'/api/workbench',{
    method:'post',contentType:'application/json',headers:{'x-workbench-secret':p.getProperty('GAS_SECRET')},
    payload:JSON.stringify({action:'curriculumSummaries',states:batch.map(({saved})=>{const {state}=publicState(saved.state);return {done:state.done,answers:state.answers};})})
  });
  const summaries=JSON.parse(response.getContentText()).summaries;
  if(!Array.isArray(summaries)||summaries.length!==batch.length)throw Error('Check gateway version');
  batch.forEach(({row,user,saved},i)=>studentWrite(user,()=>{
    const s=summaries[i],extras=Object.entries(s.individual).map(([k,v])=>['Quiz '+k,v]);
    for(const [k,v] of Object.entries(s.byTopic))extras.push(['Topic '+k+' (%)',Math.round(v.done*1000/v.total)/10]);
    extras.push(...htmlSummaryExtras(s.html));
    const h=ensureColumns(tab,tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0],extras);
    const current=tab.getRange(row,1,1,h.length).getValues()[0];
    if(rowIdentity(tab.getRange(row,1),current[0])!==user||Number(current[10])!==saved.revision)throw Error('Student updated during migration. Run again.');
    const fields=[['CompletedLessons',s.practice],['TotalLessons',s.lessons],['CompletionPercentage',s.percentage],
      ['QuizMarks',s.marks],['CompletedQuizzes',s.passed],['TotalQuizzes',s.quizzes],['MaximumQuizMarks',s.max],...extras];
    const edits=fields.map(([k,v])=>[h.indexOf(k),v]).filter(([col,v])=>current[col]!==v).sort((a,b)=>a[0]-b[0]);
    // Write adjacent derived cells together. Never rewrite student JSON, timestamps or revisions.
    for(let j=0;j<edits.length;){
      const first=edits[j][0],values=[];
      while(j<edits.length && edits[j][0]===first+values.length)values.push(edits[j++][1]);
      tab.getRange(row,first+1,1,values.length).setValues([values]);
    }
    if(edits.length)SpreadsheetApp.flush();
  }));
  const next=first+25;
  if(next<=last)p.setProperty(cursor,String(next));else p.deleteProperty(cursor);
  const message=next<=last?'Run migrateCurriculum again, next row '+next:'Migration complete';
  console.log(message);return message;
}
function reject(code,reason) {throw Object.assign(new Error('request'),{code,reason});}
function fingerprint(hash,secret) {
  return Utilities.computeHmacSha256Signature(hash,secret).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
}
// Shards bound storage; distinct identifiers inside a shard have separate counts.
function rateChange(user,ip,secret,releaseWindow) {
  const p=props(),windowId=Math.floor(Date.now()/600000);
  if(releaseWindow!==undefined && releaseWindow!==windowId)return;
  const updates={};
  for(const [kind,id,limit] of [['u',user,12],['i',ip,160]]){
    const digest=fingerprint(String(id),secret),key='auth:rate:'+kind+digest.slice(0,2);
    let data=JSON.parse(p.getProperty(key)||'null');
    if(!data || data.window!==windowId)data={window:windowId,counts:{}};
    const ref=digest.slice(2,26),old=data.counts[ref]||0;
    if(releaseWindow===undefined){
      if(old>=limit || (!old && Object.keys(data.counts).length>=100))reject(429,'rate_limit');
      data.counts[ref]=old+1;
    }else if(old>1)data.counts[ref]=old-1;
    else delete data.counts[ref];
    updates[key]=JSON.stringify(data);
  }
  p.setProperties(updates);
  return windowId;
}
const verifierPattern=/^scrypt\$32768\$8\$3\$([0-9a-f]{32})\$([0-9a-f]{128})$/;
function unpackCredential(value){
  const text=typeof value==='string'?value.trim():'';
  const temp=/^temp:(\d{13}):(.+)$/.exec(text),hash=temp?temp[2]:text;
  const match=verifierPattern.exec(hash);
  if(!match || (temp && Number(temp[1])===0))return null;
  return {hash,salt:match[1],until:temp?Number(temp[1]):0};
}
function auditEvent(reason,ref){
  // Caller holds the script lock. Cap history and keep only pseudonymous references.
  const p=props(),events=JSON.parse(p.getProperty('auth:events')||'[]');
  events.unshift({at:new Date().toISOString(),reason,ref});
  p.setProperty('auth:events',JSON.stringify(events.slice(0,40)));
}
function accountRef(user,secret){return fingerprint('account:'+user,secret).slice(0,16);}
function clearStudentLimit(user,secret){
  const digest=fingerprint(user,secret),key='auth:rate:u'+digest.slice(0,2),p=props();
  const data=JSON.parse(p.getProperty(key)||'null');
  if(data){delete data.counts[digest.slice(2,26)];p.setProperty(key,JSON.stringify(data));}
}
function checkTeacher(b){
  const saved=JSON.parse(props().getProperty('auth:teacher')||'null');
  if(!saved || !Number.isSafeInteger(saved.until) || saved.until<=Date.now() ||
     typeof saved.tag!=='string' || !/^[0-9a-f]{64}$/.test(saved.tag) || saved.tag!==b.teacherTag)reject(401,'teacher_session');
  return saved.until;
}
function meta(user){return JSON.parse(props().getProperty('admin:account:'+user)||'{}');}
function updateMeta(user,fields){props().setProperty('admin:account:'+user,JSON.stringify({...meta(user),...fields}));}
function sessionProof(user,cred,secret){
  const nonce=meta(user).nonce;
  return fingerprint(nonce?cred.hash+':'+nonce:cred.hash,secret);
}
function resolveLogin(name){return props().getProperty('admin:alias:'+name)||name;}
function publicState(raw){
  const {teacher,...original}=raw,overrides=teacher?.overrides||{};
  const state=JSON.parse(JSON.stringify(original));
  for(const [key,value] of Object.entries(overrides)){
    if(Array.isArray(value)){
      state.answers[key]=value;
      if(teacher.quizDone[key])state.done[key]=true;else delete state.done[key];
    }else if(value)state.done[key]=true;else delete state.done[key];
  }
  return {original,state,overrides,undo:teacher?.undo||null};
}
function beginAdminLog(b,operation,previous,next){
  const ss=book();
  let tab=ss.getSheetByName('AdminHistory');
  if(!tab){tab=ss.insertSheet('AdminHistory');tab.appendRow(['Time','Actor','StudentID','Operation','PreviousJSON','NewJSON','Status']);}
  const actor=JSON.parse(props().getProperty('auth:teacher')).actor||'o‘qituvchi';
  tab.getRange(tab.getLastRow()+1,3).setNumberFormat('@');
  const row=tab.getLastRow()+1;
  tab.appendRow([new Date(),actor,b.user||'',operation,JSON.stringify(previous),JSON.stringify(next),'pending']);
  SpreadsheetApp.flush();
  return ()=>tab.getRange(row,7).setValue('applied');
}
function weeklyRows(ss){
  const sheet=ss.getSheetByName('WeeklyTests'),count=sheet?sheet.getLastRow()-1:0;
  const rows=count?sheet.getRange(2,1,count,14).getValues():[];
  normalizeWeeklyIds(sheet,rows);
  const history=ss.getSheetByName('WeeklyCorrections'),n=history?history.getLastRow()-1:0;
  const changes=new Map();
  if(n)for(const [at,actor,user,id,version,prior,after] of history.getRange(2,1,n,7).getValues())
    changes.set(id,{user:String(user),version,result:JSON.parse(after)});
  for(const row of rows){
    const change=changes.get(row[11]);
    if(change && change.user===String(row[0])){
      row[14]=change.version;
      const {correct,incorrect}=change.result;
      row[3]=row[6]=correct;row[7]=incorrect;row[8]=row[4]-correct-incorrect;row[5]=correct/row[4];
    }
  }
  return rows;
}
function dashboardOp(b,users,tab,secret){
  const ss=book(),headers=()=>tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  if(b.op==='teacherList'){
    const ids=accountIds(users),pids=accountIds(tab),h=headers(),n=pids.length;
    const column=i=>n && i>=0?tab.getRange(2,i+1,n,1).getValues().map(r=>r[0]):[];
    const css=column(3),html=column(h.indexOf('HTML Completion (%)')),dates=column(6);
    const positions=new Map(pids.map((id,i)=>[id,i]));
    const properties=props().getProperties();
    const credentials=ids.length?users.getRange(2,2,ids.length,1).getValues():[];
    const accounts=ids.map((id,index)=>{
      const i=positions.get(id),m=JSON.parse(properties['admin:account:'+id]||'{}');
      const cred=unpackCredential(credentials[index][0]);
      const issue=!validAccountId(id)||!cred||ids.indexOf(id)!==ids.lastIndexOf(id)||pids.indexOf(id)!==pids.lastIndexOf(id)||i===undefined;
      return {id,name:m.name||id,registered:m.registered,lastLogin:m.lastLogin,updated:dates[i]||null,
        status:issue?'issue':cred.until?(cred.until<=Date.now()?'expired':'temporary'):'normal',
        css:Number(css[i])||0,html:(Number(html[i])||0)/100};
    });
    return {accounts};
  }
  if(!validAccountId(b.user))reject(400);
  const account=rowFor(users,b.user),row=rowFor(tab,b.user);
  if(!account||!row)reject(404,'account_missing');
  if(b.op==='teacherDetail'||b.op==='teacherSnapshot'){
    const saved=readRow(tab,row,b.user,headers()),m=meta(b.user);
    if(b.op==='teacherSnapshot')return {revision:saved.revision,...publicState(saved.state)};
    const history=ss.getSheetByName('AdminHistory'),n=history?history.getLastRow()-1:0;
    const audit=n?history.getRange(2,1,n,7).getValues().filter(r=>String(r[2])===b.user).reverse().slice(0,50):[];
    const weekly=weeklyRows(ss).filter(r=>r[0]===b.user).map(r=>({id:r[11],title:r[2],score:r[3],maximum:r[4],incorrect:r[7],version:r[14]||0,at:r[9]}));
    return {...saved,...publicState(saved.state),name:m.name||b.user,registered:m.registered,lastLogin:m.lastLogin,weekly,audit};
  }
  if(b.op==='teacherCommit')return studentWrite(b.user,()=>{
    checkTeacher(b);
    const h=headers(),saved=readRow(tab,row,b.user,h);
    if(saved.revision!==b.revision)reject(409,'record_changed');
    const raw=saved.state,before={};
    if(!raw.teacher)raw.teacher={overrides:{},quizDone:{}};
    const t=raw.teacher;
    for(const [key,value] of Object.entries(b.edits)){
      before[key]=t.overrides[key]??null;
      if(value===null){delete t.overrides[key];delete t.quizDone[key];}
      else {t.overrides[key]=value;if(Array.isArray(value))t.quizDone[key]=!!b.quizDone[key];}
    }
    t.undo=b.undo?null:before;
    const finishLog=locked(()=>{checkTeacher(b);return beginAdminLog(b,b.undo?'undo':'progress',before,b.edits);});
    writeRow(tab,row,b.user,raw,b.summary,saved.revision+1,h,new Date());
    SpreadsheetApp.flush();
    finishLog();SpreadsheetApp.flush();
    return {revision:saved.revision+1};
  });
  return studentWrite(b.user,()=>locked(()=>{
    checkTeacher(b);
    const m=meta(b.user);
    if(b.op==='teacherRename'){
      if(!validAccountId(b.name))reject(400);
      const owner=resolveLogin(b.name);
      if(owner!==b.user && (owner!==b.name||rowFor(users,b.name)||rowFor(tab,b.name)))reject(409,'name_taken');
      const finishLog=beginAdminLog(b,'rename',m.name||b.user,b.name);
      if(m.name)props().deleteProperty('admin:alias:'+m.name);
      if(b.name!==b.user)props().setProperty('admin:alias:'+b.name,b.user);
      updateMeta(b.user,{name:b.name});finishLog();
    }else if(b.op==='teacherRevoke'){
      const finishLog=beginAdminLog(b,'revoke',null,'revoked');
      updateMeta(b.user,{nonce:b.nonce});finishLog();
    }else if(b.op==='teacherWeekly'){
      const item=weeklyRows(ss).find(r=>r[0]===b.user&&r[11]===b.attemptId);
      if(!item||b.correct+b.incorrect>item[4])reject(400);
      if((item[14]||0)!==b.version)reject(409,'record_changed');
      let history=ss.getSheetByName('WeeklyCorrections');
      if(!history){history=ss.insertSheet('WeeklyCorrections');history.appendRow(['Time','Actor','StudentID','AttemptID','Version','PreviousJSON','NewJSON']);}
      const actor=JSON.parse(props().getProperty('auth:teacher')).actor;
      const before={correct:item[6],incorrect:item[7]},after={correct:b.correct,incorrect:b.incorrect};
      const finishLog=beginAdminLog(b,'weekly',{attempt:b.attemptId,...before},after);
      history.getRange(history.getLastRow()+1,3).setNumberFormat('@');
      history.appendRow([new Date(),actor,b.user,b.attemptId,b.version+1,JSON.stringify(before),JSON.stringify(after)]);
      finishLog();
    }else reject(400);
    return {};
  }));
}
function teacherOperation(b,secret,users,progressTab){
  if(b.op==='teacherStart')return locked(()=>({dashboardVersion:1,verifier:props().getProperty('admin:verifier'),version:props().getProperty('admin:version')||'0',window:rateChange('teacher:'+b.ip,'teacher:'+b.ip,secret)}),false);
  if(b.op==='teacherOpen')return locked(()=>{
    if(typeof b.teacherTag!=='string'||!/^[0-9a-f]{64}$/.test(b.teacherTag))reject(400);
    if((b.version||'0')!==(props().getProperty('admin:version')||'0'))reject(409,'record_changed');
    if(props().getProperty('admin:named') && !b.named)reject(503,'upgrading');
    if(b.named)props().setProperty('admin:named','1');
    const until=Date.now()+900000;
    rateChange('teacher:'+b.ip,'teacher:'+b.ip,secret,b.window);
    props().setProperty('auth:teacher',JSON.stringify({tag:b.teacherTag,until,actor:b.actor||'o‘qituvchi'}));
    return {until};
  },false);
  if(b.op==='teacherDenied')return locked(()=>{
    auditEvent('teacher_denied','');
    return {};
  },false);
  const until=checkTeacher(b);
  if(b.op==='teacherCredential')return {verifier:props().getProperty('admin:verifier'),version:props().getProperty('admin:version')||'0'};
  if(b.op==='teacherRotate')return locked(()=>{
    checkTeacher(b);
    if(b.version!==(props().getProperty('admin:version')||'0')||!verifierPattern.test(b.hash))reject(409,'record_changed');
    const finishLog=beginAdminLog(b,'teacher_password',null,null);
    props().setProperties({'admin:verifier':b.hash,'admin:version':String(Number(b.version)+1)});
    props().deleteProperty('auth:teacher');finishLog();return {};
  });
  if(['teacherList','teacherDetail','teacherSnapshot','teacherRename','teacherRevoke','teacherCommit','teacherWeekly'].includes(b.op))return dashboardOp(b,users,progressTab,secret);
  if(b.op==='teacherStatus')return {until};
  if(b.op==='teacherLogout')return locked(()=>{checkTeacher(b);props().deleteProperty('auth:teacher');return {};},false);
  if(b.op==='teacherEvents')return {events:JSON.parse(props().getProperty('auth:events')||'[]')};
  if(b.op==='teacherSearch'){
    if(typeof b.query!=='string'||!b.query.length||b.query.length>32||!Number.isSafeInteger(b.offset)||b.offset<0)reject(400);
    const ids=accountIds(users),progressIds=accountIds(progressTab);
    const matches=Array.from(new Set(ids.filter(id=>id && id.includes(b.query)))).sort();
    const accounts=matches.slice(b.offset,b.offset+20).map(user=>{
      const pos=ids.indexOf(user),progressPos=progressIds.indexOf(user);
      const cred=unpackCredential(users.getRange(pos+2,2).getValue());
      const issues=[];
      if(!validAccountId(user))issues.push('invalid_id');
      if(ids.lastIndexOf(user)!==pos || progressIds.lastIndexOf(user)!==progressPos)issues.push('ambiguous_id');
      if(progressPos<0)issues.push('missing_progress');
      if(!cred)issues.push('invalid_credential');
      if(cred && cred.until)issues.push(cred.until<=Date.now()?'temp_expired':'temp_active');
      return {user:validAccountId(user)?user:null,ref:accountRef(user,secret),issues};
    });
    return {accounts,total:matches.length};
  }
  if(b.op==='teacherReset'){
    if(!validAccountId(b.user)||!verifierPattern.test(b.hash))reject(400);
    return studentWrite(b.user,()=>locked(()=>{
      checkTeacher(b);
      const row=rowFor(users,b.user);
      if(!row)reject(404,'account_missing');
      if(!rowFor(progressTab,b.user))reject(503,'missing_progress');
      const until=b.permanent?0:Date.now()+86400000;
      const finishLog=beginAdminLog(b,'reset',null,b.permanent?'permanent':'temporary');
      users.getRange(row,2).setValue(b.permanent?b.hash:'temp:'+until+':'+b.hash);
      clearStudentLimit(b.user,secret);
      updateMeta(b.user,{status:b.permanent?'normal':'temporary',expiry:until});finishLog();
      auditEvent('teacher_reset',accountRef(b.user,secret));
      return {until};
    }));
  }
  reject(400);
}
function validAccountId(user){
  return typeof user==='string' && /^(?:[a-z][a-z0-9_]{2,31}|[0-9]{1,32})$/.test(user);
}
function operation(b,secret) {
  const ss=book(),users=ss.getSheetByName('Users'),tab=ss.getSheetByName('Progress');
  if(!users||!tab)reject(503,'sheet_setup');
  if(['create','authStart','authFinish','changePassword'].includes(b.op)||b.op.startsWith('teacher')&&!['teacherStart','teacherOpen','teacherStatus','teacherLogout','teacherDenied'].includes(b.op)){
    const names=users.getRange(1,1,1,2).getValues()[0];
    if(names[0]!==USER_HEADERS[0] || names[1]!==USER_HEADERS[1] || tab.getRange(1,1).getValue()!=='Username')reject(503,'sheet_setup');
    if(b.op==='create' && JSON.stringify(tab.getRange(1,1,1,PROGRESS_HEADERS.length).getValues()[0])!==JSON.stringify(PROGRESS_HEADERS))
      reject(503,'sheet_setup');
  }
  if(b.op.startsWith('teacher'))return teacherOperation(b,secret,users,tab);
  if(!validAccountId(b.user))reject(400);
  const headers=()=>tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  if(b.op==='create') return locked(()=>{
    if(!/^[a-z][a-z0-9_]{2,31}$/.test(b.user))reject(400);
    if(resolveLogin(b.user)!==b.user || rowFor(users,b.user)) reject(409,'name_taken');
    if(!verifierPattern.test(b.hash)) reject(400);
    if(rowFor(tab,b.user))reject(503,'orphan_progress');
    const weekly=ss.getSheetByName('WeeklyTests');
    if(weekly && accountIds(weekly).includes(b.user))reject(503,'orphan_progress');
    const row=tab.getLastRow()+1,state=blankState(),now=new Date();
    writeRow(tab,row,b.user,state,b.summary,0,headers(),now,true);
    SpreadsheetApp.flush();
    const userRow=users.getLastRow()+1;
    if(userRow>users.getMaxRows())users.insertRowsAfter(users.getMaxRows(),100);
    users.getRange(userRow,1,1,2).setNumberFormat('@').setValues([[b.user,b.hash]]);
    updateMeta(b.user,{registered:now.toISOString()});
    if(b.window!==undefined)rateChange(b.user,b.ip,secret,b.window);
    return {htmlPercentage:0,htmlMarks:0,htmlTotal:b.summary.html?b.summary.html.lessons+b.summary.html.quizzes:null,totalSteps:b.summary.lessons+b.summary.quizzes,state,revision:0,percentage:0,lastUpdated:now.toISOString()};
  });
  const loginName=b.user;
  const resolving=['authStart','authFinish'].includes(b.op)&&!b.registering&&!b.internal;
  if(resolving)b.user=resolveLogin(loginName);
  function credential(){
    if(resolving && (meta(b.user).name||b.user)!==loginName)return {exists:false,cred:null};
    const u=rowFor(users,b.user);
    if(!u)return {exists:false,cred:null};
    const [id,value]=users.getRange(u,1,1,2).getValues()[0];
    if(rowIdentity(users.getRange(u,1),id)!==b.user)reject(503,'record_changed');
    return {exists:true,cred:unpackCredential(value)};
  }
  if(b.op==='authStart'){
    const window=locked(()=>rateChange(b.user,b.ip,secret),false);
    if(b.registering)return {window};
    const {cred}=credential();
    return {salt:cred?cred.salt:fingerprint('salt:'+b.user,secret).slice(0,32),window};
  }
  function authorize(allowTemporary=false){
    const {cred}=credential();
    if(!cred || b.fingerprint!==sessionProof(b.user,cred,secret))reject(401,'student_session');
    if(cred.until && cred.until<=Date.now())reject(401,'temp_expired');
    if(cred.until && !allowTemporary)reject(403,'change_required');
    return cred;
  }
  if(b.op==='changePassword')return studentWrite(b.user,()=>locked(()=>{
    const cred=authorize(true);
    if(b.proof!==fingerprint(cred.hash,secret)){
      auditEvent('wrong_current',accountRef(b.user,secret));reject(400,'wrong_current');
    }
    if(!verifierPattern.test(b.hash))reject(400);
    const u=rowFor(users,b.user);
    users.getRange(u,2).setValue(b.hash);
    rateChange(b.user,b.ip,secret,b.window);
    auditEvent('password_changed',accountRef(b.user,secret));
    updateMeta(b.user,{status:'normal'});return {sessionTag:sessionProof(b.user,{hash:b.hash},secret)};
  }));
  let cred;
  if(b.op==='authFinish'){
    const entry=credential();
    if(!entry.cred || b.fingerprint!==fingerprint(entry.cred.hash,secret)){
      const reason=!entry.exists?'unknown_account':!entry.cred?'invalid_credential':'wrong_password';
      locked(()=>auditEvent(reason,accountRef(b.user,secret)),false);
      reject(401,'bad_credentials');
    }
    cred=entry.cred;
    if(cred.until && cred.until<=Date.now())reject(401,'temp_expired');
    locked(()=>{rateChange(b.user,b.ip,secret,b.window);updateMeta(b.user,{lastLogin:new Date().toISOString()});},false);
  }else if(['sessionInfo','sessionRead','read'].includes(b.op))cred=authorize(b.op!=='read');
  const identity=b.op==='authFinish'?{userId:b.user,sessionTag:sessionProof(b.user,cred,secret)}:{};
  if(cred && cred.until)return {mustChangePassword:true,...identity};
  if(b.op==='sessionInfo')return {};
  const row=rowFor(tab,b.user);
  if(!row)reject(503,'missing_progress');
  if(['read','sessionRead','authFinish'].includes(b.op)){
    // Headers are append-only. Read the entire row in one operation. If a
    // concurrent header extension introduced chunks, retry with the new width.
    const h=headers();
    const snapshot=h=>{const saved=readRow(tab,row,b.user,h),view=publicState(saved.state);return {...saved,state:view.state,...(Object.keys(view.overrides).length?{overrides:view.overrides}:{}),...(meta(b.user).name?{displayName:meta(b.user).name}:{}),...identity};};
    try {return snapshot(h);}
    catch(e){
      if(!(e instanceof SyntaxError))throw e;
      try{return snapshot(headers());}
      catch(second){if(second instanceof SyntaxError)reject(503,'invalid_progress');throw second;}
    }
  }
  if(b.op==='getWeeklyLeaderboard'){
    authorize();
    if(!['first','best','latest'].includes(b.mode) || typeof b.testId!=='string')reject(400);
    const rows=weeklyRows(ss);
    const selected=new Map();
    for(const row of rows){
      if(row[1]!==b.testId || !row[0] || !Number.isFinite(Number(row[3])) || Number(row[4])<=0)continue;
      const candidate={username:String(row[0]),score:Number(row[3]),maximum:Number(row[4]),correct:Number(row[6]),attempt:Number(row[10])};
      const old=selected.get(candidate.username);
      if(!old || b.mode==='first' && candidate.attempt<old.attempt ||
        b.mode==='latest' && candidate.attempt>old.attempt ||
        b.mode==='best' && (candidate.score>old.score || candidate.score===old.score && candidate.attempt<old.attempt))
        selected.set(candidate.username,candidate);
    }
    const entries=Array.from(selected.values()).sort((a,b)=>b.score-a.score || a.username.localeCompare(b.username));
    let previous=null,rank=0,total=0;
    const participants=entries.map((item,i)=>{
      if(item.score!==previous)rank=i+1;
      previous=item.score;total+=item.score;
      return {rank,username:item.username,correct:item.correct,score:item.score,maximum:item.maximum,percentage:item.score/item.maximum};
    });
    return {participants,count:participants.length,average:participants.length?total/participants.length:0,highest:participants.length?participants[0].score:0};
  }
  if(b.op==='weeklyLatest'||b.op==='weeklySubmit'){
    return locked(()=>{
      authorize();
      let sheet=ss.getSheetByName('WeeklyTests');
      if(!sheet && b.op==='weeklyLatest')return {result:null};
      if(!sheet){
        sheet=ss.insertSheet('WeeklyTests');
        sheet.appendRow(['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics']);
        sheet.setFrozenRows(1);
      }
      const rows=weeklyRows(ss);
      const own=rows.filter(r=>accountName(r[0])===b.user && r[1]===(b.testId||b.result.testId));
      const asResult=r=>({...((r[14]||0)>0?{teacherCorrected:true}:{}),testId:r[1],testName:r[2],score:r[3],maximum:r[4],percentage:r[5],correct:r[6],incorrect:r[7],unanswered:r[8],submittedAt:new Date(r[9]).toISOString(),attemptNumber:r[10],attemptId:r[11],topics:JSON.parse(r[13])});
      if(b.op==='weeklyLatest')return {result:own.length?asResult(own[own.length-1]):null};
      const existing=rows.find(r=>r[11]===b.attemptId);
      if(existing){
        if(accountName(existing[0])!==b.user || existing[1]!==b.result.testId || existing[12]!==b.answerHash)reject(409);
        return {result:asResult(existing)};
      }
      const r=b.result,now=new Date(),attempt=own.length+1;
      const displayId=own.length?own[own.length-1][0]:b.user;
      const values=[displayId,r.testId,r.testName,r.score,r.maximum,r.percentage,r.correct,r.incorrect,r.unanswered,now,attempt,b.attemptId,b.answerHash,JSON.stringify(r.topics)];
      const next=sheet.getLastRow()+1;
      if(next>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),100);
      sheet.getRange(next,1).setNumberFormat('@');
      sheet.appendRow(values);SpreadsheetApp.flush();
      return {result:asResult(values)};
    });
  }
  if(b.op!=='save') reject(400);
  return studentWrite(b.user,()=>{
    authorize();
    const h=headers(),old=readRow(tab,row,b.user,h);
    if(old.state.teacher){
      const view=publicState(old.state);
      for(const [key,value] of Object.entries(view.overrides)){
        if(!!b.state.done[key]!==!!view.state.done[key] || Array.isArray(value)&&JSON.stringify(b.state.answers[key])!==JSON.stringify(value))reject(409,'record_changed');
        if(view.original.done[key])b.state.done[key]=true;else delete b.state.done[key];
        if(Array.isArray(value)){
          if(view.original.answers[key])b.state.answers[key]=view.original.answers[key];else delete b.state.answers[key];
        }
      }
      b.state.teacher=old.state.teacher;
    }
    const identical=JSON.stringify(old.state)===JSON.stringify(b.state);
    if(identical && old.percentage===b.summary.percentage && old.totalSteps===b.summary.lessons+b.summary.quizzes &&
      (!b.summary.html || old.htmlTotal===b.summary.html.lessons+b.summary.html.quizzes && old.htmlPercentage===Math.round(b.summary.html.percentage*1000)/10 && old.htmlMarks===b.summary.html.marks))
      return {revision:old.revision,percentage:old.percentage,lastUpdated:old.lastUpdated};
    if(b.revision!==old.revision) reject(409);
    const now=identical?new Date(old.lastUpdated):new Date(), revision=old.revision+(identical?0:1);
    writeRow(tab,row,b.user,b.state,b.summary,revision,h,now);
    SpreadsheetApp.flush();
    return {revision,percentage:b.summary.percentage,lastUpdated:now.toISOString()};
  });
}
function normalizeWeeklyIds(sheet,rows){
  if(rows.some(row=>typeof row[0]!=='string')){
    const displayed=sheet.getRange(2,1,rows.length,1).getDisplayValues();
    rows.forEach((row,i)=>{if(typeof row[0]!=='string')row[0]=sheetName(row[0],displayed[i][0]);});
  }
}
function doPost(e) {
  let result;
  stagingTiming=null;
  const started=Date.now();
  try {
    if(!e.postData || e.postData.contents.length>1000000) reject(400);
    const b=JSON.parse(e.postData.contents),secret=props().getProperty('GAS_SECRET');
    if(!secret||secret.length<40||secret!==b.secret) reject(403,'backend_config');
    const staging=props().getProperty('WORKBENCH_STAGING_ID');
    if((staging||b.staging) && (!staging || staging!==b.staging || !props().getProperty('STAGING_SHEET_ID') ||
       props().getProperty('STAGING_SHEET_ID')!==props().getProperty('SHEET_ID')))reject(503,'backend_config');
    if(props().getProperty('MIGRATION_FROZEN')==='1')reject(503,'upgrading');
    if(staging)stagingTiming={lockMs:0};
    const versioned=typeof b.op==='string' && b.op.startsWith('wb2:');
    if(versioned)b.op=b.op.slice(4);
    if(b.op==='attempt'||b.op.includes(':')||(!versioned && b.op==='save' && !b.summary?.html))reject(503,'upgrading');
    if(versioned && b.op==='stagingInfo'){
      if(!staging)reject(403);
      result={staging};
    }else result=operation(b,secret);
    if(versioned)result.protocol=2;
  }catch(err){result={protocol:2,error:err.code||503,reason:err.reason||'storage_unavailable'};}
  if(stagingTiming)console.log(JSON.stringify({event:'staging_request',ms:Date.now()-started,lockMs:stagingTiming.lockMs,status:result.error||200}));
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
