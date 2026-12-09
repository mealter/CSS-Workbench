import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const page=await browser.newPage({viewport:{width:1366,height:850}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const reviewDir=process.env.LEADERBOARD_REVIEW_DIR||'review/leaderboard';
await fs.mkdir(reviewDir,{recursive:true});
try{
  await page.route('https://fonts.**',r=>r.abort());await page.goto(preview.origin);
  await page.click('#switchAuth');await page.fill('#username','leaderstudent');await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');await page.click('#submitAuth');
  await page.waitForSelector('#weeklyHome');assert.equal(await page.locator('#weeklyHome a[href="#leaderboard"]').count(),1);
  await page.locator('.leader-home a[href="#leaderboard"]').click();await page.getByText('Hozircha test topshirgan o‘quvchilar yo‘q.').waitFor();
  const tab=preview.f.ctx.SpreadsheetApp.openById('fixture').insertSheet('WeeklyTests');
  tab.appendRow(['Username','TestID','TestName','Score','MaximumScore','Percentage','CorrectAnswers','IncorrectAnswers','UnansweredQuestions','SubmittedAt','AttemptNumber','AttemptID','AnswerHash','Topics']);
  const row=(user,score,attempt)=>[user,'week-1','1-hafta testi',score,30,score/30,score,30-score,0,new Date(),attempt,'x','x','{}'];
  for(const r of [row('ali',25,1),row('vali',25,1),row('leaderstudent',18,1),row('sara',12,1),row('leaderstudent',29,2)])tab.appendRow(r);
  await page.click('#leader-refresh');await page.waitForSelector('.leader-table tbody tr');
  assert.equal(await page.locator('.leader-table tbody tr').count(),4);assert.equal(await page.locator('.leader-mine').count(),1);
  assert.equal(await page.locator('.leader-mine td').nth(3).textContent(),'18/30');
  await page.screenshot({path:reviewDir+'/desktop.png',fullPage:true});
  await page.fill('#leader-search','vali');assert.equal(await page.locator('.leader-table tbody tr').count(),1);
  await page.fill('#leader-search','no-match');assert.equal(await page.locator('#leader-no-match').isVisible(),true);
  await page.selectOption('#leader-mode','best');await page.waitForFunction(()=>document.querySelector('.leader-mine td:nth-child(4)')?.textContent==='29/30');
  await page.selectOption('#leader-mode','latest');await page.waitForFunction(()=>document.querySelector('.leader-mine td:nth-child(4)')?.textContent==='29/30');
  await page.selectOption('#leader-mode','first');await page.waitForFunction(()=>document.querySelector('.leader-mine td:nth-child(4)')?.textContent==='18/30');
  tab.appendRow(row('kamol',30,1));await page.click('#leader-refresh');await page.waitForFunction(()=>document.querySelector('.leader-summary strong')?.textContent==='5');
  for(const theme of ['light','dark'])for(const width of [360,1366]){
    await page.setViewportSize({width,height:800});await page.emulateMedia({colorScheme:theme});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:reviewDir+'/'+theme+'-'+width+'.png',fullPage:true});
  }
  await page.route('**/api/workbench',r=>r.request().postDataJSON()?.action==='getWeeklyLeaderboard'?r.abort():r.continue());
  await page.click('#leader-refresh');await page.getByText('Ma’lumotlarni yuklashda xatolik yuz berdi.').waitFor();
  assert.deepEqual(errors,[]);console.log('Leaderboard navigation, search, ranking modes, refresh, empty/error states and responsive themes passed.');
}finally{await browser.close();preview.close();}
