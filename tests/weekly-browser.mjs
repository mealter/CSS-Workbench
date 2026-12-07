import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import {startPreview} from './preview.mjs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const dir=process.env.WEEKLY_REVIEW_DIR||'review/weekly';await fs.mkdir(dir,{recursive:true});
try{
  await page.route('https://fonts.**',r=>r.abort());
  await page.goto(preview.origin);await page.click('#switchAuth');await page.fill('#username','weeklystudent');
  await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');await page.click('#submitAuth');
  await page.waitForSelector('#weeklyHome');await page.locator('#weeklyHome').scrollIntoViewIfNeeded();await page.screenshot({path:dir+'/home.png'});
  await page.locator('#weeklyHome button').click();await page.waitForSelector('.weekly-question');
  assert.equal(await page.locator('.weekly-nav button').count(),30);assert.equal(await page.locator('.weekly-option').count(),4);
  for(let i=0;i<30;i++){
    await page.locator('[data-question="'+i+'"]').click();
    assert.equal(await page.locator('.weekly-option').count(),4);
    assert.ok((await page.locator('.weekly-question h2').textContent()).length>10);
  }
  await page.locator('[data-question="0"]').click();
  await page.locator('.weekly-option input').nth(0).check();const chosen=await page.locator('.weekly-option input:checked').inputValue();
  await page.locator('[data-next]').click();await page.locator('[data-prev]').click();assert.equal(await page.locator('.weekly-option input:checked').inputValue(),chosen);
  await page.reload();await page.waitForSelector('.weekly-question');assert.equal(await page.locator('.weekly-option input:checked').inputValue(),chosen);
  await page.locator('.weekly-option input').nth(1).check();assert.notEqual(await page.locator('.weekly-option input:checked').inputValue(),chosen);
  for(const n of [14,18,21,23,24,27,28]){
    await page.locator('[data-question="'+(n-1)+'"]').click();
    assert.equal(await page.locator(n===24?'.weekly-mini':'.weekly-picture').count(),n===24?4:1);
    await page.screenshot({path:dir+'/question-'+n+'.png'});
  }
  for(const theme of ['light','dark'])for(const width of [360,1366]){
    await page.setViewportSize({width,height:800});await page.emulateMedia({colorScheme:theme});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.screenshot({path:dir+'/layout-'+theme+'-'+width+'.png'});
  }
  page.once('dialog',d=>d.dismiss());await page.locator('[data-submit]').click();assert.equal(await page.locator('.weekly-question').count(),1);
  let failSubmit=true;
  await page.route('**/api/workbench',async route=>{
    if(failSubmit && route.request().postDataJSON()?.action==='weeklySubmit')return route.abort();
    return route.continue();
  });
  page.once('dialog',d=>d.accept());await page.locator('[data-submit]').click();
  await page.getByText(/Javoblaringiz saqlangan/).waitFor();
  await page.reload();await page.waitForSelector('.weekly-question');
  assert.equal(await page.locator('input:checked').count(),0);
  failSubmit=false;await page.locator('[data-submit]').click();
  await page.getByText('Natija muvaffaqiyatli saqlandi').waitFor();assert.equal(preview.f.tabs.WeeklyTests.rows.length,2);
  assert.equal(await page.locator('#weeklyView a[href="#leaderboard"]').count(),1);
  await page.screenshot({path:dir+'/result.png'});await page.getByText('Bosh sahifaga qaytish').click();
  await page.waitForSelector('#weeklyHome');await page.getByText(/So‘nggi natija/).waitFor();
  await page.locator('#weeklyHome button').click();await page.waitForSelector('.weekly-question');assert.equal(await page.locator('input:checked').count(),0);
  assert.deepEqual(errors,[]);console.log('Weekly browser navigation, draft recovery, illustrations, themes, layout, submission and retake passed.');
}finally{await browser.close();preview.close();}
