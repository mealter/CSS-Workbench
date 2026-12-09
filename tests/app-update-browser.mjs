// Asset versioning and the update notice in real Chrome, against the local preview (synthetic accounts only).
// CHROME_PATH=... NODE_PATH=<playwright-core> [SCREENSHOT_DIR=...] node tests/app-update-browser.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const shots=process.env.SCREENSHOT_DIR;if(shots)await fs.mkdir(shots,{recursive:true});
const preview=await startPreview(),origin=preview.origin;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const deployed=JSON.parse(await fs.readFile(new URL('../public/version.json',import.meta.url),'utf8')).version;
const NEXT='ffffffffffffffff';
const note=s=>console.log(s);
try{
  const ctx=await browser.newContext({viewport:{width:1280,height:860}});const page=await ctx.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const assets=[];page.on('request',r=>{const u=new URL(r.url());if(u.origin===origin&&/\.(js|css)$/.test(u.pathname))assets.push(u.pathname+u.search);});
  await page.route('https://fonts.**',r=>r.abort());
  await page.goto(origin);await page.click('#switchAuth');
  await page.fill('#username','qa_update');await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');
  await page.click('#submitAuth');await page.waitForSelector('#home');

  // 1. Every script and stylesheet the page loads is content-stamped, and the page knows its own version.
  assert.ok(assets.length>=12);for(const a of assets)assert.match(a,/\?v=[0-9a-f]{10}$/,a);
  assert.equal(await page.evaluate(()=>wbAppUpdate.current),deployed);
  await page.evaluate(()=>wbAppUpdate.check());await page.waitForTimeout(300);
  assert.equal(await page.locator('#appUpdate').count(),0,'no notice while the deployed version matches');
  note('PASS versioning: '+assets.length+' scripts/stylesheets loaded with content stamps; page version = deployed version; no notice.');

  // 2. A new deploy: the notice appears, and nothing reloads by itself.
  let served=deployed;
  await page.route('**/version.json*',r=>r.fulfill({status:200,contentType:'application/json',headers:{'cache-control':'no-store'},body:JSON.stringify({version:served})}));
  served=NEXT;await page.evaluate(()=>{window.__same=1;});
  await page.evaluate(()=>wbAppUpdate.check());await page.waitForSelector('#appUpdate:not([hidden])');
  assert.match(await page.locator('#appUpdateText').textContent(),/yangi versiyasi tayyor/);
  await page.waitForTimeout(1500);assert.equal(await page.evaluate(()=>window.__same),1,'no automatic reload');
  if(shots)await page.screenshot({path:shots+'/update-notice.png'});
  // "Keyinroq" hides it for a while.
  await page.click('#appUpdateLater');assert.equal(await page.locator('#appUpdate').isHidden(),true);
  await page.evaluate(()=>wbAppUpdate.check());await page.waitForTimeout(300);assert.equal(await page.locator('#appUpdate').isHidden(),true,'snoozed');
  note('PASS detection: new version shows the Uzbek notice; no automatic reload; "Keyinroq" snoozes it.');

  // 3. Unsaved coursework offline: "Yangilash" refuses to reload; the draft stays in localStorage.
  await page.evaluate(()=>{location.hash='syntax-1';});await page.waitForSelector('#ta');
  await ctx.setOffline(true);
  const code='h1 { color: navy; } /* update-safe draft */';
  await page.fill('#ta',code);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>wbUpdateGuard.unsaved()),true);
  const draft=()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.includes('draft')||k.includes('qa_update')).map(([,v])=>v).join(' '));
  assert.match(await draft(),/update-safe draft/,'draft is in localStorage');
  await page.evaluate(()=>{const b=document.getElementById('appUpdate');b.hidden=false;});
  await page.click('#appUpdateNow');await page.waitForFunction(()=>/Internet aloqasi yo‘q/.test(document.getElementById('appUpdateText').textContent));
  await page.waitForTimeout(800);assert.equal(await page.evaluate(()=>window.__same),1,'no reload with unsaved work');
  assert.match(await draft(),/update-safe draft/,'draft untouched');
  if(shots)await page.screenshot({path:shots+'/update-blocked-offline.png'});
  note('PASS offline unsaved work: reload refused with an Uzbek explanation; the draft stays in localStorage.');

  // 4. Online again: "Yangilash" saves first, then reloads; the work is on the server and in the editor.
  await ctx.setOffline(false);await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  const storageBefore=await page.evaluate(()=>Object.keys(localStorage).sort());
  await Promise.all([page.waitForEvent('load'),page.click('#appUpdateNow')]);
  assert.equal(await page.evaluate(()=>window.__same),undefined,'reloaded');
  await page.waitForSelector('#ta');assert.equal(await page.inputValue('#ta'),code,'work restored after the update');
  const server=await page.evaluate(()=>fetch('/api/workbench',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'getProgress',expectedUser:'qa_update'})}).then(r=>r.json()));
  assert.equal(server.state.code['syntax/'+(await page.evaluate(()=>TOPICS[0].steps[0].id))],code,'saved on the server before the reload');
  const storageAfter=await page.evaluate(()=>Object.keys(localStorage).sort());
  for(const k of storageBefore.filter(k=>!k.includes('draft')))assert.ok(storageAfter.includes(k),'localStorage key kept: '+k);
  note('PASS online: saved to the server first, then reloaded; code restored; localStorage keys kept.');

  // 5. An unfinished weekly test blocks the reload (its answers stay on the device).
  await page.evaluate(()=>window.__same=1);
  await page.evaluate(()=>{location.hash='weekly/week-1';});await page.waitForTimeout(800);
  await page.evaluate(()=>wbAppUpdate.check());await page.waitForSelector('#appUpdate:not([hidden])');
  await page.click('#appUpdateNow');await page.waitForFunction(()=>/haftalik testni yakunlang/.test(document.getElementById('appUpdateText').textContent));
  await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>window.__same),1);
  note('PASS weekly test: reload refused until the test is finished.');

  // 6. Teacher page: typed password blocks; cleared form reloads. Leaderboard page: reloads directly.
  const admin=await ctx.newPage();await admin.route('**/version.json*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:NEXT})}));
  await admin.goto(origin+'/admin.html');await admin.fill('#teacherPass','typed');await admin.evaluate(()=>{window.__same=1;wbAppUpdate.check();});
  await admin.waitForSelector('#appUpdate:not([hidden])');await admin.click('#appUpdateNow');
  await admin.waitForFunction(()=>/hali saqlanmagan/.test(document.getElementById('appUpdateText').textContent));assert.equal(await admin.evaluate(()=>window.__same),1);
  await admin.fill('#teacherPass','');await Promise.all([admin.waitForEvent('load'),admin.click('#appUpdateNow')]);
  const lb=await ctx.newPage();await lb.route('**/version.json*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({version:NEXT})}));
  await lb.goto(origin+'/leaderboard.html');await lb.evaluate(()=>wbAppUpdate.check());await lb.waitForSelector('#appUpdate:not([hidden])');
  await Promise.all([lb.waitForEvent('load'),lb.click('#appUpdateNow')]);
  // Narrow screen: the notice fits.
  await lb.setViewportSize({width:360,height:740});await lb.evaluate(()=>wbAppUpdate.check());await lb.waitForSelector('#appUpdate:not([hidden])');
  assert.ok(await lb.evaluate(()=>{const r=document.getElementById('appUpdate').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));
  if(shots)await lb.screenshot({path:shots+'/update-notice-360.png'});
  assert.deepEqual(errors,[]);
  note('PASS teacher and leaderboard pages: CSP-safe notice; typed password blocks; reload otherwise; fits 360 px.');
  console.log('ALL PASS (asset versioning and update notice)');
}finally{await browser.close();preview.close();}
