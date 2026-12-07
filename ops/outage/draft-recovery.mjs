// Reproduces the 2026-12-07 production outage against the EXACT live release (fd46507: public/, gateway, Code.gs
// on simulated Sheets) in Chrome, and checks what happens to student work made during it. The outage is reproduced
// the way it happened: SESSION_SECRET and GAS_SECRET absent from the function environment (every API call 503).
// Synthetic students only; loopback server; nothing leaves this machine.
// Usage: node ops/outage/draft-recovery.mjs <git archive of fd46507>   (NODE_PATH -> playwright-core, CHROME_PATH)
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const release=path.resolve(process.argv[2]);
const {startPreview}=await import(pathToFileURL(path.join(release,'tests','preview.mjs')).href);
const {chromium}=createRequire(import.meta.url)('playwright-core');
const {origin,f,close}=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const KEY='borders/border-style',OUTAGE_MSG='Xizmat vaqtincha ishlamayapti. Keyinroq qayta urinib ko‘ring.';
const SAVED='Barcha o‘zgarishlar saqlandi',FAILED='Sinxronlashda xatolik yuz berdi';
const results={};const check=(name,fn)=>fn().then(()=>{results[name]='PASS';},e=>{results[name]='FAIL: '+e.message.split('\n')[0];});
const row=user=>f.tabs.Progress.rows.find(r=>r[0]===user);
const serverCode=user=>JSON.parse(row(user)[5]).code[KEY];
const saved=p=>p.waitForFunction(t=>document.querySelector('#sync').textContent===t&&document.querySelector('#pending').hidden,SAVED,{timeout:240000});
const drafts=p=>p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.draft.')).map(k=>JSON.parse(localStorage.getItem(k))));
const secrets={SESSION_SECRET:process.env.SESSION_SECRET,GAS_SECRET:process.env.GAS_SECRET};
const outage=()=>{delete process.env.SESSION_SECRET;delete process.env.GAS_SECRET;};
const recover=()=>Object.assign(process.env,secrets);
async function device(){const c=await browser.newContext();await c.route('https://fonts.**',r=>r.abort());return c;}
async function register(c,user){
  const p=await c.newPage();await p.goto(origin);await p.click('#switchAuth');
  await p.fill('#username',user);await p.fill('#password','school-pass');await p.fill('#confirmation','school-pass');
  await p.click('#submitAuth');await p.waitForSelector('#home');return p;
}
async function login(c,user,hash='#borders-1'){
  const p=await c.newPage();await p.goto(origin+'/'+hash);
  if(await p.locator('#auth').isVisible()){await p.fill('#username',user);await p.fill('#password','school-pass');await p.click('#submitAuth');}
  return p;
}
async function edit(p,text){await p.evaluate(()=>location.hash='borders-1');await p.waitForSelector('#ta');await p.fill('#ta',text);}
try{
  // Before the outage: students working normally.
  const A=await device(),B=await device(),W=await device(),D1=await device(),C=await device();
  const pa=await register(A,'outage_open');await edit(pa,'A before');await saved(pa);
  const pb=await register(B,'outage_closed');await edit(pb,'B before');await saved(pb);
  const pd=await register(D1,'outage_twodev');await edit(pd,'D before');await saved(pd);
  const pw=await register(W,'outage_weekly');await pw.locator('#weeklyHome button').click();await pw.waitForSelector('.weekly-question');
  await pw.locator('.weekly-option input').nth(0).check();const weeklyUrl=pw.url();
  const revB=row('outage_closed')[10];

  outage();
  await check('outage reproduced: every API call 503 with the reported message',async()=>{
    const r=await f.api({action:'login',username:'outage_open',password:'school-pass'});
    assert.equal(r.status,503);assert.equal((await r.json()).message,OUTAGE_MSG);
  });
  await check('registration during outage fails with the reported message and creates no account',async()=>{
    const users=f.tabs.Users.rows.length;const p=await C.newPage();await p.goto(origin);await p.click('#switchAuth');
    await p.fill('#username','outage_canary');await p.fill('#password','school-pass');await p.fill('#confirmation','school-pass');
    await p.click('#submitAuth');await p.waitForFunction(m=>document.querySelector('#authMsg').textContent===m,OUTAGE_MSG);
    assert.equal(f.tabs.Users.rows.length,users);assert.ok(!f.tabs.Users.rows.some(r=>r[0]==='outage_canary'));await p.close();
  });
  // Open tab keeps working through the outage.
  await pa.fill('#ta','A typed during outage');
  await pa.waitForFunction(t=>document.querySelector('#sync').textContent===t,FAILED,{timeout:60000});
  await check('open tab: edit kept on device, server untouched, "pending" notice shown',async()=>{
    assert.ok((await drafts(pa)).some(d=>d.state.code[KEY]==='A typed during outage'));
    assert.equal(serverCode('outage_open'),'A before');assert.equal(await pa.locator('#pending').isVisible(),true);
  });
  // Tab closed during the outage; student comes back while it is still down.
  await pb.fill('#ta','B typed during outage');await pb.waitForFunction(t=>document.querySelector('#sync').textContent===t,FAILED,{timeout:60000});
  await pb.close();
  await check('closed tab, reopened during outage: login screen shows the error, draft still on device',async()=>{
    const p=await B.newPage();await p.goto(origin+'/#borders-1');await p.waitForFunction(m=>document.querySelector('#authMsg').textContent===m,OUTAGE_MSG);
    assert.equal(await p.locator('#app').isHidden(),true);
    assert.ok((await drafts(p)).some(d=>d.state.code[KEY]==='B typed during outage'));await p.close();
  });
  await pd.fill('#ta','D device-1 typed during outage');await pd.waitForFunction(t=>document.querySelector('#sync').textContent===t,FAILED,{timeout:60000});await pd.close();
  // Weekly test submitted during the outage.
  pw.once('dialog',d=>d.accept());await pw.locator('[data-submit]').click();
  await pw.waitForFunction(()=>document.querySelector('.weekly-status')?.textContent.includes('Javoblaringiz saqlangan'));
  const weeklyDraft=await pw.evaluate(()=>Object.entries(localStorage).find(([k])=>k.includes('weekly'))?.[1]);
  await pw.close();

  recover();
  const t0=Date.now();
  await check('open tab syncs by itself after recovery (no reload)',async()=>{
    await saved(pa);assert.equal(serverCode('outage_open'),'A typed during outage');assert.equal((await drafts(pa)).length,0);
  });
  results.openTabResyncSeconds=Math.round((Date.now()-t0)/1000);
  await check('closed tab: next visit on the same browser uploads the outage draft',async()=>{
    const p=await login(B,'outage_closed');await p.waitForSelector('#ta');await saved(p);
    assert.equal(await p.inputValue('#ta'),'B typed during outage');assert.equal(serverCode('outage_closed'),'B typed during outage');
    assert.equal(row('outage_closed')[10],revB+1);assert.equal((await drafts(p)).length,0);
  });
  await check('student first saves elsewhere, then returns to the outage device: conflict is shown, not overwritten; keeping local uploads it',async()=>{
    const D2=await device();const p2=await login(D2,'outage_twodev');await p2.waitForSelector('#ta');await p2.fill('#ta','D device-2 after recovery');await saved(p2);
    const p1=await login(D1,'outage_twodev');await p1.waitForSelector('#resolve:not([hidden])');
    assert.equal(serverCode('outage_twodev'),'D device-2 after recovery');
    assert.ok((await drafts(p1)).some(d=>d.state.code[KEY]==='D device-1 typed during outage'));
    await p1.click('#keepLocal');await saved(p1);assert.equal(serverCode('outage_twodev'),'D device-1 typed during outage');
  });
  await check('weekly test submitted during outage: answers kept; resubmitted after recovery with the same attempt ID, recorded once',async()=>{
    assert.ok(weeklyDraft);const attemptId=JSON.parse(weeklyDraft).attemptId;
    const p=await W.newPage();await p.goto(weeklyUrl);await p.waitForSelector('.weekly-question');
    p.once('dialog',d=>d.accept());await p.locator('[data-submit]').click();await p.waitForSelector('text=Test yakunlandi');
    const hits=Object.values(f.tabs).flatMap(t=>t.rows).filter(r=>r.includes(attemptId));assert.equal(hits.length,1);
  });
  await check('registration works after recovery (canary path)',async()=>{
    const p=await register(C,'outage_canary');await edit(p,'canary');await saved(p);assert.equal(serverCode('outage_canary'),'canary');
  });
}finally{recover();await browser.close();close();}
console.log(JSON.stringify(results,null,1));
if(Object.values(results).some(v=>typeof v==='string'&&v.startsWith('FAIL')))process.exitCode=1;
