import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {startPreview} from './preview.mjs';

const {chromium}=createRequire(import.meta.url)('playwright-core');
const preview=await startPreview();
const solutions=JSON.parse(await fs.readFile(new URL('./reference-solutions.json',import.meta.url)));
const failures=[];
try {
  for(const scale of [1,1.25,1.5,1.75,2]){
    const ctx=await chromium.launchPersistentContext('',{executablePath:process.env.CHROME_PATH,
      headless:true,viewport:null,args:['--force-device-scale-factor='+scale]});
    try {
      const page=await ctx.newPage(), settings=await ctx.newPage();
      await settings.goto('chrome://settings/appearance');
      await page.route('https://fonts.**',r=>r.abort());
      // Expose the production validator only inside this test page.
      await page.route(preview.origin+'/',async r=>{
        const response=await r.fetch(),html=await response.text();
        await r.fulfill({response,body:html.replace('account.start();','window.validateFixture = runTests; account.start();')});
      });
      await page.goto(preview.origin);
      for(const zoom of [.8,.9,1,1.1,1.25,1.5]){
        await settings.evaluate(z=>new Promise(resolve=>chrome.settingsPrivate.setDefaultZoom(z,resolve)),zoom);
        await page.waitForFunction(w=>Math.abs(devicePixelRatio-w)<.001,scale*zoom);
        const errors=await page.evaluate(solutions=>{
          const errors=[];
          for(const topic of TOPICS) for(const step of topic.steps){
            if(step.questions) continue;
            const result=validateFixture(step,solutions[topic.id+'/'+step.id]);
            if(result.some(r=>!r.ok))errors.push([step.id,result.filter(r=>!r.ok)]);
          }
          const step=TOPICS.find(t=>t.id==='borders').steps.find(s=>s.id==='border-color');
          for(const [css,ok] of [
            ['.box{border:6px solid royalblue}',true],
            ['.box{--w:3px;border-style:solid;border-color:royalblue;border-width:calc(2 * var(--w))}',true],
            ['.box{border:5px solid royalblue}',false],['.box{border:7px solid royalblue}',false],
            ['.box{border:6.1px solid royalblue}',false],['.box{border:5.9px solid royalblue}',false],
            ['.box{border:6px solid royalblue;border-left-width:6.25px}',false],
            ['.box{border:6px dashed royalblue}',false],['.box{border:6px solid red}',false],
            ['.box{border:6px none royalblue}',false]
          ]){
            if(validateFixture(step,css).every(r=>r.ok)!==ok) errors.push(css);
          }
          return errors;
        },solutions);
        if(errors.length) failures.push({scale,zoom,errors});
      }
      console.log('Completed six browser zoom levels at display scale',scale);
    } finally {await ctx.close();}
  }
  assert.deepEqual(failures,[]);
  console.log('3120 reference solutions and 300 width/style/color controls passed.');
} finally {preview.close();}

