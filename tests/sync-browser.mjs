import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const {origin,f,close}=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
const ctx=await browser.newContext();
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi' && document.querySelector('#pending').hidden);
try{
  await ctx.route('https://fonts.**',r=>r.abort());
  let p=await ctx.newPage();
  await p.goto(origin);await p.click('#switchAuth');await p.fill('#username','syncclass');
  await p.fill('#password','school-pass');await p.fill('#confirmation','school-pass');
  await p.click('#submitAuth');await p.waitForSelector('#home');
  const row=f.tabs.Progress.rows[1];
  // Old row with an unjustified quiz flag and an out-of-date displayed summary.
  const key='borders/border-style',quiz='borders/quiz-basics';
  row[5]=JSON.stringify({done:{[key]:true,[quiz]:true},answers:{[quiz]:[null]},code:{}});
  row[3]=0.45;
  const requests=[],analytics=[];
  // Activity analytics are a separate channel (like weeklyLatest); in Google mode they get 404 once and stop.
  p.on('request',r=>{if(r.url().endsWith('/api/workbench')){const action=r.postDataJSON().action;if(action==='activityReport')analytics.push(action);else if(action!=='weeklyLatest')requests.push(action);}});
  await p.reload();await p.waitForSelector('#home');await saved(p);
  assert.deepEqual(requests,['getSession','saveProgress']);assert.equal(row[3],1/(row[2]+row[8]));
  assert.equal(JSON.parse(row[5]).done[quiz],undefined);
  assert.ok(analytics.length<=1,'analytics stop after the Google-mode 404: '+analytics.length);
  // The first analytics upload leaves 30 s after page start; once sent in Google mode it gets 404 and the page stops.
  if(analytics.length)assert.equal(await p.evaluate(()=>window.workbenchActivityDebug().disabled),true,'analytics disabled in Google mode');
  assert.equal(await p.textContent('#percent'),'CSS: '+Number((100/(row[2]+row[8])).toFixed(1))+'% · HTML: 0%');
  const htmlPercent=f.tabs.Progress.rows[0].indexOf('HTML Completion (%)');
  row[htmlPercent]=88;requests.length=0;
  await p.reload();await p.waitForSelector('#home');await saved(p);
  assert.deepEqual(requests,['getSession','saveProgress']);assert.equal(row[htmlPercent],0);assert.equal(row[3],1/(row[2]+row[8]));
  await p.evaluate(()=>location.hash='borders-1');await p.waitForSelector('#ta');
  // Wait for the write in Sheets, then hold the HTTP acknowledgement.
  let release,arrived;
  const ack=new Promise(r=>release=r),waiting=new Promise(r=>arrived=r);
  let hold=true;
  await p.route('**/api/workbench',async r=>{
    if(hold && r.request().postDataJSON().action==='saveProgress'){
      hold=false;const res=await r.fetch();arrived();await ack;await r.fulfill({response:res});
    }else await r.continue();
  });
  await p.fill('#ta','draft one');await p.click('#manualSync');await waiting;
  assert.equal(await p.locator('#pending').isVisible(),true);
  await p.fill('#ta','draft two');release();await saved(p);
  assert.equal(JSON.parse(row[5]).code[key],'draft two');
  const confirmed=await p.locator('#lastSync').getAttribute('datetime');
  assert.ok(Date.parse(confirmed)>=row[6].getTime());
  const rev=row[10];await p.click('#manualSync');await saved(p);assert.equal(row[10],rev);
  assert.ok(await p.locator('#lastSync').getAttribute('datetime')>confirmed);
  await ctx.setOffline(true);await p.fill('#ta','survives a closed tab');await p.close();
  await ctx.setOffline(false);p=await ctx.newPage();await p.goto(origin+'/#borders-1');
  await p.waitForSelector('#ta');await saved(p);
  assert.equal(await p.inputValue('#ta'),'survives a closed tab');
  assert.equal(JSON.parse(row[5]).code[key],'survives a closed tab');
  assert.equal(row[10],rev+1);
  await p.fill('#ta','flush on leave');
  await p.evaluate(()=>dispatchEvent(new Event('pagehide')));
  await saved(p);assert.equal(JSON.parse(row[5]).code[key],'flush on leave');
  console.log('Stale summary repair, rounding, single-request restore, manual sync, pending status, in-flight edits, timestamp, offline tab closure and pagehide flush passed.');
}finally{await browser.close();close();}

