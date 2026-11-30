const USER_HEADERS = ['Username','PasswordHash'];
const PROGRESS_HEADERS = ['Username','CompletedLessons','TotalLessons','CompletionPercentage','QuizMarks','ProgressJSON','LastUpdated','CompletedQuizzes','TotalQuizzes','MaximumQuizMarks','Revision'];
const blankState = () => ({done:{},code:{},answers:{}});
const props = () => PropertiesService.getScriptProperties();
const book = () => SpreadsheetApp.openById(props().getProperty('SHEET_ID'));
function locked(fn, flush=true) {
  const lock=LockService.getScriptLock();
  lock.waitLock(8000);
  try { return fn(); } finally { try { if (flush) SpreadsheetApp.flush(); } finally { lock.releaseLock(); } }
}
// Apps Script has no named locks. Hold its script lock only to claim an
// expiring per-student lease. Ten minutes exceeds the six-minute execution
// limit, so a terminated invocation cannot delete a successor's lease.
function studentWrite(user,fn) {
  const p=props(), key='sync:'+user;
  locked(()=>{
    if(Number(p.getProperty(key))>Date.now()) reject(503);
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
      if(tab.getLastRow() && JSON.stringify(tab.getRange(1,1,1,headers.length).getValues()[0])!==JSON.stringify(headers)) throw Error('Unexpected headers: '+name);
      tab.getRange(1,1,1,headers.length).setValues([headers]).setFontWeight('bold');
      tab.setFrozenRows(1);
      tab.getRange('A2:A').setNumberFormat('@');
      if(name==='Progress'){
        tab.getRange('D2:D').setNumberFormat('0.0%');
        tab.getRange('G2:G').setNumberFormat('yyyy-mm-dd hh:mm:ss');
      }
    }
  });
}
function rowFor(tab,user) {
  const n=tab.getLastRow()-1;
  if(n<1) return 0;
  const hit=tab.getRange(2,1,n,1).createTextFinder(user).matchEntireCell(true).findNext();
  return hit?hit.getRow():0;
}
function readRow(tab,row,user,headers) {
  const n=headers.length;
  const cells=tab.getRange(row,1,1,n).getValues()[0];
  if(cells[0]!==user) reject(503);
  let json=cells[5];
  for(let i=2;headers.includes('JSON '+i);i++) json+=String(cells[headers.indexOf('JSON '+i)]||'').slice(1);
  return {totalSteps:Number(cells[2])+Number(cells[8]),state:JSON.parse(json),revision:cells[10],percentage:cells[3],lastUpdated:new Date(cells[6]).toISOString()};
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
function writeRow(tab,row,user,state,s,revision,headers,now,creating=false) {
  if(creating && row>tab.getMaxRows()) tab.insertRowsAfter(tab.getMaxRows(),100);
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
  pieces.slice(1).forEach((part,i)=>extras.push(['JSON '+(i+2),'~'+part]));
  headers=ensureColumns(tab,headers,extras,creating);
  for(const [name,value] of extras) values[headers.indexOf(name)]=value;
  // One row write replaces both summary and all chunks, including stale trailing chunks.
  const owned=i=>values[i]!==undefined || /^JSON [0-9]+$/.test(headers[i]);
  for(let i=0;i<headers.length;){
    if(!owned(i)){i++;continue;}
    const start=i, cells=[];
    while(i<headers.length && owned(i))cells.push(values[i++]??'');
    tab.getRange(row,start+1,1,cells.length).setValues([cells]);
  }
}
// Run in the Apps Script editor after updating the site. Resume safely after interruption.
function migrateCurriculum(){
  const tab=book().getSheetByName('Progress'),p=props(),cursor='curriculum129:nextRow';
  const first=Math.max(2,Number(p.getProperty(cursor))||2), last=tab.getLastRow();
  if(first>last){p.deleteProperty(cursor);return 'Migration complete';}
  const headers=tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  const batch=[];
  for(let row=first;row<=Math.min(last,first+24);row++){
    const user=tab.getRange(row,1).getValue();
    if(!user)continue;
    const saved=readRow(tab,row,user,headers);
    batch.push({row,user,saved});
  }
  const response=UrlFetchApp.fetch(p.getProperty('SITE_ORIGIN')+'/api/workbench',{
    method:'post',contentType:'application/json',headers:{'x-workbench-secret':p.getProperty('GAS_SECRET')},
    payload:JSON.stringify({action:'curriculumSummaries',states:batch.map(({saved})=>({done:saved.state.done,answers:saved.state.answers}))})
  });
  const summaries=JSON.parse(response.getContentText()).summaries;
  if(!Array.isArray(summaries)||summaries.length!==batch.length)throw Error('Check gateway version');
  batch.forEach(({row,user,saved},i)=>studentWrite(user,()=>{
    const s=summaries[i],extras=Object.entries(s.individual).map(([k,v])=>['Quiz '+k,v]);
    for(const [k,v] of Object.entries(s.byTopic))extras.push(['Topic '+k+' (%)',Math.round(v.done*1000/v.total)/10]);
    const h=ensureColumns(tab,tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0],extras);
    const current=tab.getRange(row,1,1,h.length).getValues()[0];
    if(current[0]!==user||current[10]!==saved.revision)throw Error('Student updated during migration. Run again.');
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
function reject(code) {throw Object.assign(new Error('request'),{code});}
function fingerprint(hash,secret) {
  return Utilities.computeHmacSha256Signature(hash,secret).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
}
// Fixed-size, durable counters in Script Properties. Collisions share a limit.
function throttle(user,ip) {
  const windowId=Math.floor(Date.now()/600000);
  const bucket=v=>(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,v)[0]+256)%256;
  const p=props(), updates={};
  for(const [id,limit] of [['u'+bucket(user),12],['i'+bucket(ip),160]]) {
    const [window,count]=(p.getProperty(id)||'0/0').split('/').map(Number);
    const next=window===windowId?count+1:1;
    if(next>limit) reject(429);
    updates[id]=windowId+'/'+next;
  }
  p.setProperties(updates);
}
function operation(b,secret) {
  if(typeof b.user!=='string'|| !/^[a-z][a-z0-9_]{2,31}$/.test(b.user)) reject(400);
  const ss=book(),users=ss.getSheetByName('Users'),tab=ss.getSheetByName('Progress');
  const headers=()=>tab.getRange(1,1,1,tab.getLastColumn()).getValues()[0];
  if(b.op==='create') return locked(()=>{
    if(rowFor(users,b.user)) reject(409);
    if(!/^scrypt\$32768\$8\$3\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(b.hash)) reject(400);
    const row=rowFor(tab,b.user)||tab.getLastRow()+1, state=blankState(), now=new Date();
    writeRow(tab,row,b.user,state,b.summary,0,headers(),now,true);
    SpreadsheetApp.flush();
    users.appendRow([b.user,b.hash]);
    return {totalSteps:b.summary.lessons+b.summary.quizzes,state,revision:0,percentage:0,lastUpdated:now.toISOString()};
  });
  const u=rowFor(users,b.user);
  function credential() {
    if(!u) return '';
    const [name,hash]=users.getRange(u,1,1,2).getValues()[0];
    if(name!==b.user) reject(503);
    return hash;
  }
  if(b.op==='attempt'){
    locked(()=>throttle(b.user,b.ip),false);
    return {hash:credential()};
  }
  function authorize(){
    const hash=credential();
    if(!hash || !(b.op==='read' && b.credential===hash || b.fingerprint===fingerprint(hash,secret))) reject(401);
  }
  const row=rowFor(tab,b.user);
  if(!row) reject(401);
  if(b.op==='read'){
    authorize();
    // Headers are append-only. Read the entire row in one operation. If a
    // concurrent header extension introduced chunks, retry with the new width.
    const h=headers();
    try {return readRow(tab,row,b.user,h);}
    catch(e){if(!(e instanceof SyntaxError)) throw e;return readRow(tab,row,b.user,headers());}
  }
  if(b.op==='getWeeklyLeaderboard'){
    authorize();
    if(!['first','best','latest'].includes(b.mode) || typeof b.testId!=='string')reject(400);
    const sheet=ss.getSheetByName('WeeklyTests');
    const count=sheet?sheet.getLastRow()-1:0;
    const rows=count?sheet.getRange(2,1,count,11).getValues():[];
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
    authorize();
    return locked(()=>{
      let sheet=ss.getSheetByName('WeeklyTests');
      if(!sheet && b.op==='weeklyLatest')return {result:null};
      if(!sheet){
        sheet=ss.insertSheet('WeeklyTests');
        sheet.appendRow(['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics']);
        sheet.setFrozenRows(1);
      }
      const count=sheet.getLastRow()-1;
      const rows=count?sheet.getRange(2,1,count,14).getValues():[];
      const own=rows.filter(r=>r[0]===b.user && r[1]===(b.testId||b.result.testId));
      const asResult=r=>({testId:r[1],testName:r[2],score:r[3],maximum:r[4],percentage:r[5],correct:r[6],incorrect:r[7],unanswered:r[8],submittedAt:new Date(r[9]).toISOString(),attemptNumber:r[10],attemptId:r[11],topics:JSON.parse(r[13])});
      if(b.op==='weeklyLatest')return {result:own.length?asResult(own[own.length-1]):null};
      const existing=rows.find(r=>r[11]===b.attemptId);
      if(existing){
        if(existing[0]!==b.user || existing[1]!==b.result.testId || existing[12]!==b.answerHash)reject(409);
        return {result:asResult(existing)};
      }
      const r=b.result,now=new Date(),attempt=own.length+1;
      const values=[b.user,r.testId,r.testName,r.score,r.maximum,r.percentage,r.correct,r.incorrect,r.unanswered,now,attempt,b.attemptId,b.answerHash,JSON.stringify(r.topics)];
      sheet.appendRow(values);SpreadsheetApp.flush();
      return {result:asResult(values)};
    });
  }
  if(b.op!=='save') reject(400);
  return studentWrite(b.user,()=>{
    authorize();
    const h=headers(),old=readRow(tab,row,b.user,h);
    const identical=JSON.stringify(old.state)===JSON.stringify(b.state);
    if(identical && old.percentage===b.summary.percentage && old.totalSteps===b.summary.lessons+b.summary.quizzes)
      return {revision:old.revision,percentage:old.percentage,lastUpdated:old.lastUpdated};
    if(b.revision!==old.revision) reject(409);
    const now=identical?new Date(old.lastUpdated):new Date(), revision=old.revision+(identical?0:1);
    writeRow(tab,row,b.user,b.state,b.summary,revision,h,now);
    SpreadsheetApp.flush();
    return {revision,percentage:b.summary.percentage,lastUpdated:now.toISOString()};
  });
}
function doPost(e) {
  let result;
  try {
    if(!e.postData || e.postData.contents.length>1000000) reject(400);
    const b=JSON.parse(e.postData.contents),secret=props().getProperty('GAS_SECRET');
    if(!secret||secret.length<40||secret!==b.secret) reject(403);
    result=operation(b,secret);
  }catch(err){result={error:err.code||503};}
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
// Run only from the bound editor. No web route dispatches this function.
function resetStudentPassword() {
  const ui=SpreadsheetApp.getUi();
  const answer=ui.prompt('Parolni yangilash','Foydalanuvchi nomini kiriting.',ui.ButtonSet.OK_CANCEL);
  if(answer.getSelectedButton()!==ui.Button.OK) return;
  const user=answer.getResponseText().trim().toLowerCase();
  if(!/^[a-z][a-z0-9_]{2,31}$/.test(user)) throw Error('Invalid username');
  const password=Utilities.getUuid().replace(/-/g,'');
  const origin=props().getProperty('SITE_ORIGIN');
  if(!/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw Error('Check SITE_ORIGIN');
  const response=UrlFetchApp.fetch(origin+'/api/workbench',{method:'post',contentType:'application/json',followRedirects:false,
    headers:{'x-workbench-secret':props().getProperty('GAS_SECRET')},payload:JSON.stringify({action:'adminHash',password})});
  const {hash}=JSON.parse(response.getContentText());
  if(!/^scrypt\$32768\$8\$3\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(hash)) throw Error('Invalid gateway response');
  studentWrite(user,()=>{
    const tab=book().getSheetByName('Users'),row=rowFor(tab,user);
    if(!row) throw Error('User not found');
    tab.getRange(row,2).setValue(hash);
    SpreadsheetApp.flush();
  });
  ui.alert('Yangi parolni o‘quvchiga shaxsan bering: '+password);
}

