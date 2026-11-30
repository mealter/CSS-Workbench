import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';

const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try {
  const page=await browser.newPage({hasTouch:true});
  await page.route('https://fonts.**',r=>r.abort());
  await page.goto(preview.origin);
  await page.click('#switchAuth');await page.fill('#username','badgetest');
  await page.fill('#password','school-pass');await page.fill('#confirmation','school-pass');
  await page.click('#submitAuth');await page.waitForSelector('#home');
  await page.evaluate(()=>{
    const badge=document.createElement('div');
    badge.textContent='Powered by Netlify';
    badge.id='test-badge';
    badge.style.cssText='position:fixed;bottom:8px;right:8px;width:176px;height:48px;z-index:2147483647;background:black;color:white';
    document.body.append(badge);
  });
  for(const [width,height] of [[320,640],[360,780],[768,1024],[1280,720],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>location.hash='borders-1');await page.waitForSelector('#lesson');
    if(width<760)await page.tap('button[data-tab="code"]');
    async function checkTarget(selector) {
      const target=page.locator(selector);
      assert.ok(await target.evaluate(e=>{
        const r=e.getBoundingClientRect(),b=document.querySelector('#test-badge').getBoundingClientRect();
        return r.height>=44 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth &&
          (r.right<=b.left || r.bottom<=b.top) &&
          document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e;
      }),selector+' at '+width);
      await target.tap();
    }
    await checkTarget('#toolbarCheck');await checkTarget('#checkBtn');
    assert.equal(await page.locator('#status').getAttribute('data-s'),'fail');
    await page.evaluate(()=>location.hash='borders-5');await page.waitForSelector('#quiz');
    await checkTarget('#qBtn');assert.equal(await page.locator('#qStatus').getAttribute('data-s'),'fail');
  }
  console.log('Toolbar, lesson footer and quiz footer passed hit testing and tap checks at six viewport sizes.');
} finally {await browser.close();preview.close();}

