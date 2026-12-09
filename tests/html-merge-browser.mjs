import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const a=await browser.newContext(),b=await browser.newContext();
const saved=p=>p.waitForFunction(()=>document.querySelector('#sync').textContent==='Barcha o‘zgarishlar saqlandi');
const open=async(context,register)=>{
  const p=await context.newPage();await p.route('https://fonts.**',r=>r.abort());await p.goto(preview.origin);
  if(register)await p.click('#switchAuth');await p.fill('#username','mergeclass');await p.fill('#password','school-pass');
  if(register)await p.fill('#confirmation','school-pass');await p.click('#submitAuth');await p.waitForSelector('#home');return p;
};
const at=async(p,hash,title)=>{await p.evaluate(h=>location.hash=h,hash);await p.waitForFunction(t=>document.querySelector('.lesson-title')?.textContent===t,title);};
const css=['borders-1','Chegarani yoqing'],html=['html-intro-1','Birinchi salom'];
try{
  let p=await open(a,true);const q=await open(b,false);
  await at(p,...css);await at(q,...html);await a.setOffline(true);
  await p.fill('#ta','/* CSS offline */');await q.fill('#ta','<p>HTML onlayn</p>');await saved(q);
  await a.setOffline(false);await saved(p);
  let state=JSON.parse(preview.f.tabs.Progress.rows[1][5]);
  assert.equal(state.code['borders/border-style'],'/* CSS offline */');assert.equal(state.code['html-intro/greeting'],'<p>HTML onlayn</p>');
  await q.reload();await q.waitForSelector('#ta');await at(q,...css);
  await a.setOffline(true);await p.fill('#ta','/* CSS local */');await at(p,...html);await p.fill('#ta','<p>HTML local</p>');
  await q.fill('#ta','/* CSS cloud */');await saved(q);await a.setOffline(false);
  // Clash on the CSS lesson: the saved copy stays active, the HTML change from this device merges, saving continues.
  await p.waitForSelector('#recovered:not([hidden])');assert.equal(await p.locator('#resolve').isHidden(),true);await saved(p);
  state=JSON.parse(preview.f.tabs.Progress.rows[1][5]);
  assert.equal(state.code['borders/border-style'],'/* CSS cloud */');assert.equal(state.code['html-intro/greeting'],'<p>HTML local</p>');
  await q.reload();await q.waitForSelector('#ta');await a.setOffline(true);await p.fill('#ta','<p>Yopilgan qoralama</p>');await p.close();
  await q.fill('#ta','/* CSS later */');await saved(q);await a.setOffline(false);
  await a.addInitScript(()=>{try{for(const key of Object.keys(localStorage))if(key.includes('.draft.')){
    const draft=JSON.parse(localStorage.getItem(key));delete draft.base;localStorage.setItem(key,JSON.stringify(draft));
  }}catch{}});
  p=await a.newPage();await p.route('https://fonts.**',r=>r.abort());await p.goto(preview.origin);await p.waitForSelector('#home');
  // A draft without a common ancestor clashes on both lessons; the student restores only the HTML one.
  await p.waitForSelector('#recovered:not([hidden])');await saved(p);
  await p.click('#recoveredList button[data-key="html-intro/greeting"]');await saved(p);
  state=JSON.parse(preview.f.tabs.Progress.rows[1][5]);
  assert.equal(state.code['borders/border-style'],'/* CSS later */');assert.equal(state.code['html-intro/greeting'],'<p>Yopilgan qoralama</p>');
  console.log('Cross-course offline, conflict selection and closed-tab drafts merged without overwriting unrelated work.');
}finally{await browser.close();preview.close();}
